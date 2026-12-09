import { Actor, log } from 'apify';

import { fetchApp, planCountry } from './collect.js';
import { InputError, normalizeInput } from './input.js';
import { NotFoundError, createClient } from './play.js';

const CONCURRENCY = 4;

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const client = createClient();
const scrapedAt = new Date().toISOString();
const summary = [];
const failures = [];
let saved = 0;
let chargeLimitReached = false;

for (const country of input.countries) {
    if (chargeLimitReached) break;
    const plan = await planCountry(input, country, client);
    failures.push(...plan.failures);
    for (const l of plan.lists) log.info(`${l.type} ${l.query} (${country}): ${l.appsOnPage} app(s) on the page, ${l.newApps} new.`);
    log.info(`${country}: fetching details of ${plan.jobs.length} app(s).`);

    let countrySaved = 0;
    let notFound = 0;
    let next = 0;
    const worker = async () => {
        while (!chargeLimitReached && next < plan.jobs.length) {
            const job = plan.jobs[next++];
            let row;
            try {
                row = await fetchApp(job, client, input, scrapedAt);
            } catch (err) {
                if (err instanceof NotFoundError) notFound++;
                else log.warning(`${job.appId} (${country}): ${err.message}`);
                failures.push({ type: 'app', appId: job.appId, country, error: err.message });
                continue;
            }
            if (chargeLimitReached) break;
            const res = await Actor.pushData(row);
            countrySaved++;
            if (res?.eventChargeLimitReached) {
                chargeLimitReached = true;
                log.warning('Reached the maximum cost you set for this run. Stopping early; the apps collected so far are saved.');
            }
            if (countrySaved % 50 === 0) log.info(`${country}: ${countrySaved}/${plan.jobs.length} app(s) saved.`);
        }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    saved += countrySaved;
    summary.push({ country, lists: plan.lists, appsPlanned: plan.jobs.length, saved: countrySaved, notFound });
    log.info(`${country}: ${countrySaved} app(s) saved, ${notFound} not found.`);
}

await Actor.setValue('SUMMARY', summary);
if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${saved} app row(s) saved from ${client.requests} page request(s); ${failures.length} failure(s) or apps not found (not charged).`);
await Actor.exit();
