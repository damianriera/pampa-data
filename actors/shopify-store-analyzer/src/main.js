import { Actor, log } from 'apify';

import { FetchError } from './fetch.js';
import { InputError, normalizeInput } from './input.js';
import { EXTRA_PRODUCTS_EVENT, NoStoreDataError, NotShopifyError, analyzeStore, extraProductBlocks } from './store.js';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = input.invalid.map((value) => ({ input: value, error: 'Not a valid public website address' }));
const notShopify = [];
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not websites: ${input.invalid.slice(0, 5).join(', ')}`);

log.info(`Analyzing ${input.targets.length} store(s), reading up to ${input.maxProductsPerStore} products each...`);

let chargeLimitReached = false;
let saved = 0;
let done = 0;

async function processTarget(target) {
    let item;
    try {
        item = await analyzeStore(target, input);
    } catch (err) {
        if (err instanceof NotShopifyError) {
            log.info(`${target.origin}: ${err.message}`);
            notShopify.push({ input: target.input, url: target.origin, isShopify: false });
        } else {
            if (err instanceof FetchError || err instanceof NoStoreDataError) log.warning(`${target.origin}: ${err.message}`);
            else log.exception(err, `${target.origin}: unexpected error`);
            failures.push({ input: target.input, url: target.origin, statusCode: err.statusCode ?? null, error: err.message });
        }
        return;
    } finally {
        done++;
        if (done % 25 === 0) log.info(`Checked ${done}/${input.targets.length} stores.`);
    }
    if (chargeLimitReached) return;
    const res = await Actor.pushData(item);
    saved++;
    if (res?.eventChargeLimitReached) {
        chargeLimitReached = true;
        log.warning('Reached the maximum cost you set for this run. Stopping early; the stores analyzed so far are saved.');
        return;
    }
    // Reading a very big catalogue costs more platform time, so each 1,000 products above the first 1,000 is a small extra charge.
    const blocks = extraProductBlocks(item.productsScanned);
    if (blocks > 0) {
        const extra = await Actor.charge({ eventName: EXTRA_PRODUCTS_EVENT, count: blocks });
        if (extra?.eventChargeLimitReached && !chargeLimitReached) {
            chargeLimitReached = true;
            log.warning('Reached the maximum cost you set for this run. Stopping early; the stores analyzed so far are saved.');
        }
    }
}

const queue = [...input.targets];
await Promise.all(Array.from({ length: Math.min(input.maxConcurrency, queue.length) }, async () => {
    while (queue.length && !chargeLimitReached) await processTarget(queue.shift());
}));

if (failures.length) await Actor.setValue('FAILED', failures);
if (notShopify.length) await Actor.setValue('NOT_SHOPIFY', notShopify);
log.info(`Done: ${saved} Shopify store(s) saved; ${notShopify.length} not Shopify and ${failures.length} failed (not charged).`);
await Actor.exit();
