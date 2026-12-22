import { Actor, log } from 'apify';

import { FetchError } from './fetch.js';
import { concurrencyForMemory, InputError, normalizeInput } from './input.js';
import { NothingFoundError, processWebsite } from './site.js';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const memoryMbytes = Actor.getEnv().memoryMbytes;
const concurrency = concurrencyForMemory(input.maxConcurrency, memoryMbytes);
if (concurrency < input.maxConcurrency) {
    log.warning(`Checking ${concurrency} websites at a time instead of ${input.maxConcurrency}: more would not fit in ${memoryMbytes} MB of memory. Give the run more memory to go faster.`);
}

const failures = input.invalid.map((value) => ({ input: value, error: 'Not a valid public website address' }));
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not websites: ${input.invalid.slice(0, 5).join(', ')}`);

log.info(`Finding contact details and social profiles of ${input.targets.length} website(s), up to ${input.maxPagesPerSite} page(s) each...`);

let chargeLimitReached = false;
let saved = 0;
let done = 0;

async function processTarget(target) {
    let item;
    try {
        item = await processWebsite(target, input);
    } catch (err) {
        if (!(err instanceof FetchError || err instanceof NothingFoundError)) log.exception(err, `${target.url}: unexpected error`);
        else log.warning(`${target.url}: ${err.message}`);
        failures.push({ input: target.input, url: target.url, statusCode: err.statusCode ?? null, error: err.message });
        return;
    } finally {
        done++;
        if (done % 25 === 0) log.info(`Checked ${done}/${input.targets.length} websites.`);
    }
    if (chargeLimitReached) return;
    const res = await Actor.pushData(item);
    saved++;
    if (res?.eventChargeLimitReached) {
        chargeLimitReached = true;
        log.warning('Reached the maximum cost you set for this run. Stopping early; the websites checked so far are saved.');
    }
}

const queue = [...input.targets];
await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length && !chargeLimitReached) await processTarget(queue.shift());
}));

if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${saved} website(s) saved, ${failures.length} failed or had no contact data (not charged).`);
await Actor.exit();
