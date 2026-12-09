import { Actor, log } from 'apify';

import { checkBudgets, compareWithPrevious, HISTORY_STORE, historyKey, snapshot } from './checks.js';
import { CruxKeyError, fetchCrux } from './crux.js';
import { bodyText, fetchUrl } from './discover/fetch.js';
import { collectSitemapUrls } from './discover/sitemap.js';
import { InputError, MAX_URLS, normalizeInput } from './input.js';
import { reportKey } from './keys.js';
import { launchChrome, runLighthouse } from './lighthouse.js';
import { failureReason, summarize } from './summarize.js';

await Actor.init();

// Lighthouse sometimes rejects a promise inside its own target manager after a heavy page closes iframes
// ("Session with given id not found"). That must not kill the whole run; the audit itself reports its own errors.
process.on('unhandledRejection', (err) => {
    log.debug(`Ignored error from Lighthouse internals: ${err?.message ?? err}`);
});

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = input.invalid.map((value) => ({ url: value, error: 'Not a valid public web address' }));
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not web addresses: ${input.invalid.slice(0, 5).join(', ')}`);

// Pages from sitemaps: each website or sitemap adds up to maxPagesPerSite pages, after the explicit URLs.
if (input.sitemaps.length) {
    const robotsCache = new Map();
    const getRobots = (origin) => {
        if (!robotsCache.has(origin)) {
            robotsCache.set(origin, fetchUrl(`${origin}/robots.txt`, { accept: 'text/plain,*/*;q=0.5', maxBytes: 512 * 1024, timeoutMs: 15000 })
                .then((res) => (res.statusCode === 200 ? { text: bodyText(res) } : { text: '' }))
                .catch(() => null));
        }
        return robotsCache.get(origin);
    };
    for (const site of input.sitemaps) {
        const room = MAX_URLS - input.urls.length;
        if (room <= 0) {
            log.warning(`Reached ${MAX_URLS} URLs; the remaining sitemaps are skipped.`);
            break;
        }
        const { urls, errors } = await collectSitemapUrls([site], {
            limit: Math.min(input.maxPagesPerSite, room),
            filter: input.urlFilter,
            getRobots,
            log: (m) => log.debug(m),
        });
        let added = 0;
        for (const u of urls) {
            if (!input.urls.includes(u)) {
                input.urls.push(u);
                added++;
            }
        }
        failures.push(...errors.map((e) => ({ url: e.url, error: e.error })));
        log.info(`${site}: ${added} page(s) from the sitemap${errors.length ? `, ${errors.length} sitemap error(s)` : ''}.`);
    }
    if (input.urls.length === 0) {
        await Actor.setValue('FAILED', failures);
        await Actor.fail('No pages found in the sitemaps. See the FAILED record; you can also paste the page URLs directly.');
    }
}

const store = await Actor.openKeyValueStore();
const history = input.compareWithPreviousRun ? await Actor.openKeyValueStore(HISTORY_STORE) : null;
let regressions = 0;
let budgetFailed = 0;
// Lighthouse wants a quiet machine: audits running side by side slow each other down and inflate Total Blocking Time.
// Default is one audit at a time per 4 GB (one CPU core on Apify).
const memoryMb = Number(process.env.ACTOR_MEMORY_MBYTES) || 4096;
const concurrency = input.maxConcurrency ?? Math.max(1, Math.min(4, Math.floor(memoryMb / 4096)));

const jobs = input.urls.flatMap((url, i) => input.devices.map((device) => ({ url, device, index: i })));
let saved = 0;
let done = 0;
let stop = false;
let cruxEnabled = Boolean(input.googleApiKey);

const isTransient = (msg) => /PROTOCOL_TIMEOUT|TARGET_CRASHED|crash|Target closed|WebSocket|ECONNREFUSED|socket hang up/i.test(msg);
// Hard cap per audit on top of Lighthouse's own page load timeout: analysing a heavy page takes another 30 to 120
// CPU-seconds on one Apify core.
const guardSecs = input.timeoutSecs + 180;

async function auditOnce(worker, job) {
    let timer;
    const guard = new Promise((resolve) => {
        timer = setTimeout(() => resolve({ error: `Audit did not finish in ${guardSecs} s`, stuck: true }), guardSecs * 1000);
    });
    const run = runLighthouse(worker.chrome.port, job.url, job.device, input)
        .then((r) => ({ ...r }))
        .catch((err) => ({ error: String(err?.friendlyMessage ?? err?.message ?? err).slice(0, 300) }));
    const result = await Promise.race([run, guard]);
    clearTimeout(timer);
    if (result.error && (result.stuck || isTransient(result.error))) {
        // A stuck or crashed Chrome: start a fresh one for the next audit.
        await Promise.resolve(worker.chrome.kill()).catch(() => {});
        worker.chrome = await launchChrome();
    }
    return result;
}

async function handle(worker, job) {
    const { url, device } = job;
    const started = Date.now();
    let result = await auditOnce(worker, job);
    if (result.error && isTransient(result.error) && !stop) {
        log.info(`${url} [${device}]: ${result.error}, retrying once...`);
        result = await auditOnce(worker, job);
    }
    const error = result.error ?? failureReason(result.lhr, input.categories);
    if (error) {
        log.warning(`${url} [${device}]: ${error}`);
        failures.push({ url, device, error });
        return;
    }
    if (stop) return;

    const row = summarize(result.lhr, { url, device, categories: input.categories, topIssues: input.topIssues });
    if (cruxEnabled) {
        try {
            row.fieldData = await fetchCrux(row.finalUrl, device, input.googleApiKey);
        } catch (err) {
            if (err instanceof CruxKeyError) {
                log.warning(`${err.message} Field data is turned off for the rest of the run.`);
                cruxEnabled = false;
            } else {
                log.warning(`${url}: field data not available (${err.message})`);
            }
            row.fieldData = null;
        }
    }
    if (input.saveHtmlReport) {
        const key = reportKey(job.index, url, device, 'html');
        await store.setValue(key, result.html, { contentType: 'text/html; charset=utf-8' });
        row.reportUrl = store.getPublicUrl(key);
    }
    if (input.saveJsonReport) {
        const key = reportKey(job.index, url, device, 'json');
        await store.setValue(key, result.lhr);
        row.jsonReportUrl = store.getPublicUrl(key);
    }
    if (Object.keys(input.budgets).length) {
        Object.assign(row, checkBudgets(row, input.budgets));
        if (!row.budgetPassed) budgetFailed++;
    }
    if (history) {
        const key = historyKey(url, device);
        const previous = await history.getValue(key).catch(() => null);
        const cmp = compareWithPrevious(row, previous, input.regressionThreshold);
        Object.assign(row, cmp);
        if (cmp.regressed) regressions++;
        await history.setValue(key, snapshot(row));
    }
    row.auditTimeMs = Date.now() - started;

    const res = await Actor.pushData(row);
    if (res?.eventChargeLimitReached) {
        if ((res.chargedCount ?? 1) > 0) saved++;
        if (!stop) log.warning('Reached the maximum cost you set for this run. Stopping early; the audits done so far are kept.');
        stop = true;
        return;
    }
    saved++;
    const scores = ['performanceScore', 'accessibilityScore', 'bestPracticesScore', 'seoScore']
        .filter((k) => row[k] != null).map((k) => `${k.replace('Score', '')} ${row[k]}`).join(', ');
    log.info(`${url} [${device}]: ${scores}${row.largestContentfulPaintMs != null ? `, LCP ${(row.largestContentfulPaintMs / 1000).toFixed(1)} s` : ''} (${(row.auditTimeMs / 1000).toFixed(0)} s)`);
}

log.info(`Running ${jobs.length} Lighthouse audit(s) of ${input.urls.length} URL(s) on ${input.devices.join(' and ')}, ${concurrency} at a time...`);
const queue = [...jobs];
const workers = [];
await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    const worker = { chrome: await launchChrome() };
    workers.push(worker);
    while (queue.length && !stop) {
        await handle(worker, queue.shift());
        done++;
        if (done % 10 === 0) log.info(`Processed ${done}/${jobs.length}, ${saved} saved.`);
    }
}));
for (const w of workers) await Promise.resolve(w.chrome.kill()).catch(() => {});

if (failures.length) await Actor.setValue('FAILED', failures);
if (Object.keys(input.budgets).length || history) {
    await Actor.setValue('SUMMARY', {
        audits: saved,
        failed: failures.length,
        ...(Object.keys(input.budgets).length ? { budgets: input.budgets, overBudget: budgetFailed } : {}),
        ...(history ? { regressed: regressions, historyStore: HISTORY_STORE } : {}),
    });
    if (budgetFailed) log.warning(`${budgetFailed} audit(s) are over budget (budgetPassed = false).`);
    if (regressions) log.warning(`${regressions} audit(s) got worse since the previous run (regressed = true).`);
}
log.info(`Done: ${saved} audit(s) saved; ${failures.length} skipped (not charged, see the FAILED record).`);
if (saved === 0) {
    await Actor.fail('No audit could be completed. See the FAILED record for the reason per URL.');
}
await Actor.exit();
