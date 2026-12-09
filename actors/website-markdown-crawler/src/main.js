import { Actor, log } from 'apify';

import { crawl, newState, restoreState, serializeState } from './crawl.js';
import { InputError, normalizeInput } from './input.js';
import { FullTextBuilder, buildLlmsTxt } from './llms.js';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = (await Actor.getValue('FAILED')) ?? [];
for (const value of input.invalid) failures.push({ url: value, error: 'Not a valid public web address' });
if (input.invalid.length) log.warning(`Skipping ${input.invalid.length} value(s) that are not web addresses: ${input.invalid.slice(0, 5).join(', ')}`);

// Resume after a platform migration: the queue and the pages already done are kept in the key-value store.
const savedState = await Actor.getValue('CRAWL_STATE');
const state = savedState ? restoreState(savedState) : newState();
if (savedState) log.info(`Resuming: ${state.saved} page(s) already saved, ${state.queue.length} in the queue.`);
const inFlight = new Map();
let finished = false;

let chargeLimitReached = false;
let pushed = state.saved; // Pages already saved before a migration count too.

// Pages are pushed in small batches: one dataset write and one charge per batch keeps a big crawl fast.
let buffer = [];
let lastFlush = Date.now();
async function flush() {
    if (!buffer.length) return;
    const batch = buffer;
    buffer = [];
    lastFlush = Date.now();
    const res = await Actor.pushData(batch);
    const before = pushed;
    pushed += batch.length;
    if (Math.floor(pushed / 25) > Math.floor(before / 25)) log.info(`Saved ${pushed} page(s); ${state.queue.length} more in the queue.`);
    if (res?.eventChargeLimitReached && !chargeLimitReached) {
        chargeLimitReached = true;
        log.warning('Reached the maximum cost you set for this run. Stopping; the pages saved so far are in the dataset.');
    }
}

const persist = async () => {
    if (finished) return;
    await flush();
    await Actor.setValue('CRAWL_STATE', serializeState(state, [...inFlight.values()]));
    await Actor.setValue('FAILED', failures);
};
Actor.on('persistState', persist);
Actor.on('migrating', persist);

log.info(`Mode "${input.crawlMode}", up to ${input.maxPages} page(s)${input.crawlMode === 'crawl' ? `, depth ${input.maxDepth}` : ''}: ${input.startUrls.slice(0, 3).join(', ')}${input.startUrls.length > 3 ? ', ...' : ''}`);

const result = await crawl(input, {
    state,
    inFlight,
    log,
    onFailure: (record) => {
        failures.push(record);
        if (!/^Not an HTML page/.test(record.error)) log.warning(`${record.url}: ${record.error}`);
    },
    onPage: async (item) => {
        buffer.push(item);
        if (buffer.length >= 10 || Date.now() - lastFlush > 5000) await flush();
        return chargeLimitReached ? { stop: true } : null;
    },
});
await flush();

// llms.txt and llms-full.txt are rebuilt from the dataset, so they also cover pages saved before a migration.
if (input.saveCombinedFiles && pushed > 0) {
    const dataset = await Actor.openDataset();
    const index = [];
    const full = new FullTextBuilder();
    for (let offset = 0; ; offset += 200) {
        const { items } = await dataset.getData({ offset, limit: 200 });
        for (const it of items) {
            index.push({ url: it.url, title: it.markdown.match(/^# (.+)$/m)?.[1] ?? it.title, description: it.description });
            full.add(it);
        }
        if (items.length < 200) break;
    }
    await Actor.setValue('llms.txt', buildLlmsTxt(index), { contentType: 'text/plain; charset=utf-8' });
    await Actor.setValue('llms-full.txt', full.toString(), { contentType: 'text/plain; charset=utf-8' });
    if (full.truncated) log.warning(`llms-full.txt holds the first ${full.pagesIncluded} pages (40 MB limit); every page is in the dataset.`);
}

finished = true;
await Actor.setValue('FAILED', failures.length ? failures : null);
await Actor.setValue('CRAWL_STATE', null);
const notCharged = failures.length ? `, ${failures.length} skipped or failed (not charged, see the FAILED record)` : '';
log.info(`Done: ${pushed} page(s) saved${notCharged}.${result.queued && !chargeLimitReached ? ` ${result.queued} more page(s) were found; raise "maxPages" to get them.` : ''}`);
await Actor.exit();
