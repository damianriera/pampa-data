import { Actor, log } from 'apify';
import { chromium } from 'playwright';

import { InputError, normalizeInput } from './input.js';
import { KeyNamer } from './naming.js';
import { isTransient, shoot } from './shoot.js';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = input.invalid.map((value) => ({ url: value, error: 'Not a valid public web address' }));
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not web addresses: ${input.invalid.slice(0, 5).join(', ')}`);

const store = await Actor.openKeyValueStore();
const save = async (key, buffer, contentType) => {
    await store.setValue(key, buffer, { contentType });
    return store.getPublicUrl(key);
};
const namer = new KeyNamer(input.keyPrefix);

// Apify gives one CPU core per 4 GB, and a modern page needs 2 to 5 CPU-seconds to render. One page per 2 GB keeps
// pages from starving each other (and timing out); memory per page stays well under the limit.
const memoryMb = Number(process.env.ACTOR_MEMORY_MBYTES) || 2048;
const concurrency = input.maxConcurrency ?? Math.max(1, Math.min(8, Math.floor(memoryMb / 2048)));

const launch = () => chromium.launch({
    headless: true,
    args: [
        '--disable-dev-shm-usage', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
        // One renderer per page instead of one per cross-site iframe (ad slots): far less memory, same picture.
        '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process',
        '--disable-extensions', '--disable-background-networking', '--no-first-run',
        '--autoplay-policy=user-gesture-required', '--js-flags=--max-old-space-size=512',
    ],
});
let browser = await launch();
let relaunching = null;
async function getBrowser() {
    if (browser.isConnected()) return browser;
    relaunching ??= launch().then((b) => {
        browser = b;
        relaunching = null;
        return b;
    });
    return relaunching;
}

const jobs = input.urls.flatMap((url) => input.devices.map((device) => ({ url, device })));
let saved = 0;
let done = 0;
let stop = false;

async function handle({ url, device }) {
    let b = await getBrowser();
    // A hard cap on top of the page timeout, so one stuck page cannot hold a worker forever.
    // The stuck page's browser context is closed so it stops using CPU and memory.
    let context;
    let timer;
    const guard = new Promise((resolve) => {
        timer = setTimeout(() => {
            context?.close().catch(() => {});
            resolve({ failure: { url, device, error: 'Page did not finish in time' } });
        }, input.timeoutSecs * 1000 + 20000);
    });
    const attempt = () => shoot(b, url, device, input, { save, namer, onContext: (c) => { context = c; } });
    let { row, failure } = await Promise.race([attempt(), guard]);
    // Network hiccups and renderer crashes are usually one-offs: try once more on a fresh browser if needed.
    if (failure && isTransient(failure.error) && !stop) {
        log.info(`${url} [${device}]: ${failure.error}, retrying once...`);
        b = await getBrowser();
        ({ row, failure } = await Promise.race([attempt(), guard]));
    }
    clearTimeout(timer);
    if (failure) {
        log.warning(`${url} [${device}]: ${failure.error}`);
        failures.push(failure);
        return;
    }
    if (stop) return;
    const res = await Actor.pushData(row);
    if (res?.eventChargeLimitReached) {
        if ((res.chargedCount ?? 1) > 0) saved++;
        if (!stop) log.warning('Reached the maximum cost you set for this run. Stopping early; the screenshots taken so far are kept.');
        stop = true;
        return;
    }
    saved++;
    log.info(`${url} [${device}]: ${row.width ?? ''}${row.width ? 'x' : ''}${row.height ?? ''} ${row.format}, ${Math.round(row.bytes / 1024)} KB in ${(row.loadTimeMs / 1000).toFixed(1)} s`);
}

const what = input.format === 'pdf' ? 'PDF' : `${input.fullPage ? 'full-page ' : ''}${input.format.toUpperCase()} screenshot`;
log.info(`Taking ${jobs.length} ${what}(s) of ${input.urls.length} URL(s) on ${input.devices.join(', ')}, ${concurrency} at a time...`);
const queue = [...jobs];
await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length && !stop) {
        await handle(queue.shift());
        done++;
        if (done % 25 === 0) log.info(`Processed ${done}/${jobs.length}, ${saved} saved.`);
    }
}));

await browser.close().catch(() => {});
if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${saved} file(s) saved; ${failures.length} skipped (not charged, see the FAILED record).`);
if (saved === 0) {
    await Actor.fail('No screenshot could be taken. See the FAILED record for the reason per URL.');
}
await Actor.exit();
