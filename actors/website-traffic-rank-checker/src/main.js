import { Actor, log } from 'apify';

import { SHARD_BITS, monthLabel, shardKey } from './crux.js';
import { lookupInShard, openIndexReader } from './index-store.js';
import { InputError, normalizeInput } from './input.js';
import { buildItem, hasData } from './result.js';
import { downloadRanks, getLatestList } from './tranco.js';

const SHARD_CONCURRENCY = 16;
const PUSH_BATCH = 500;

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = input.invalid.map((value) => ({ input: value, error: 'Not a valid public domain or URL' }));
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not valid domains: ${input.invalid.slice(0, 5).join(', ')}`);

const reader = openIndexReader();
const meta = await reader.getMeta();
const unknown = input.countries.filter((cc) => !meta.countries.includes(cc));
if (unknown.length) log.warning(`No Chrome UX Report list for: ${unknown.join(', ')} (they will show as below the top list).`);
log.info(`Looking up ${input.targets.length} domain(s) in the Chrome UX Report top 1M, ${monthLabel(meta.firstMonth)} to ${monthLabel(meta.lastMonth)} `
    + `(${meta.domains.toLocaleString('en-US')} domains, ${meta.countries.length} countries)...`);

// Group the domains by shard so every shard is read once.
const bits = meta.shardBits ?? SHARD_BITS;
const byShard = new Map();
for (const t of input.targets) {
    const key = shardKey(t.domain, bits);
    if (!byShard.has(key)) byShard.set(key, new Set());
    byShard.get(key).add(t.domain);
}

const records = new Map();
const shardErrors = new Map();
const queue = [...byShard.keys()];
let shardsDone = 0;
await Promise.all(Array.from({ length: SHARD_CONCURRENCY }, async () => {
    while (queue.length) {
        const key = queue.shift();
        try {
            const bytes = await reader.getShard(key);
            if (bytes) for (const [d, rec] of lookupInShard(bytes, byShard.get(key))) records.set(d, rec);
        } catch (err) {
            log.warning(`Reading index part ${key} failed: ${err.message}`);
            shardErrors.set(key, err.message);
        }
        if (++shardsDone % 500 === 0) log.info(`Read ${shardsDone}/${byShard.size} index parts.`);
    }
}));

let tranco = null;
if (input.includeTrancoRank) {
    try {
        const list = await getLatestList();
        tranco = { createdOn: list.createdOn, ranks: await downloadRanks(list.downloadUrl, new Set(input.targets.map((t) => t.domain))) };
        log.info(`Tranco list ${list.listId} (${list.createdOn}): ${tranco.ranks.size} domain(s) are in the top 1M.`);
    } catch (err) {
        log.warning(`Tranco rank skipped: ${err.message}`);
    }
}

const notFound = [];
const items = [];
for (const t of input.targets) {
    const key = shardKey(t.domain, bits);
    if (shardErrors.has(key)) {
        failures.push({ input: t.input, domain: t.domain, error: `Index read failed: ${shardErrors.get(key)}` });
        continue;
    }
    const item = buildItem(t, records.get(t.domain) ?? null, meta, input, tranco);
    if (hasData(item)) items.push(item);
    else notFound.push({ input: t.input, domain: t.domain, rank: 'Below top 1M', reason: 'Not in the Chrome UX Report top 1M (global or any country) in these months, nor in the Tranco top 1M' });
}

let saved = 0;
for (let i = 0; i < items.length; i += PUSH_BATCH) {
    const batch = items.slice(i, i + PUSH_BATCH);
    const result = await Actor.pushData(batch);
    saved += batch.length;
    if (result?.eventChargeLimitReached) {
        log.warning('Reached the maximum cost you set for this run. Stopping early; the data collected so far is saved.');
        break;
    }
}

if (notFound.length) await Actor.setValue('NOT_FOUND', notFound);
if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${saved} domain(s) saved; ${notFound.length} below the top 1M everywhere and ${failures.length} failed (not charged). `
    + `Data: Chrome UX Report ${monthLabel(meta.lastMonth)} (CC BY 4.0) and Tranco.`);
await Actor.exit();
