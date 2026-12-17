import { Actor, log } from 'apify';

import { enrichCompany, NoDataError } from './enrich.js';
import { InputError, normalizeInput } from './input.js';
import { downloadRanks, getLatestList } from './tranco.js';
import { WikidataClient } from './wikidata.js';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = input.invalid.map((value) => ({ input: value, error: 'Not a valid company domain or website' }));
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not domains: ${input.invalid.slice(0, 5).join(', ')}`);

const domains = [...new Set(input.targets.map((t) => t.domain))];

// Open data first, in parallel: Wikidata facts for every domain and the Tranco top 1M ranks.
const [wikidata, popularity] = await Promise.all([
    input.includeWikidata
        ? new WikidataClient().lookup(domains).catch((err) => {
            log.warning(`Wikidata lookup failed, continuing without company facts: ${err.message}`);
            return new Map();
        })
        : null,
    input.includePopularity
        ? (async () => {
            const list = await getLatestList();
            return { list, ranks: await downloadRanks(list.downloadUrl, new Set(domains)) };
        })().catch((err) => {
            log.warning(`Tranco list unavailable, continuing without popularity ranks: ${err.message}`);
            return null;
        })
        : null,
]);
if (wikidata) log.info(`Wikidata knows ${wikidata.size} of ${domains.length} domain(s) as a company's official website.`);
if (popularity) log.info(`Tranco list ${popularity.list.listId} (${popularity.list.createdOn}): ${popularity.ranks.size} of ${domains.length} domain(s) are in the top 1M.`);

log.info(`Enriching ${input.targets.length} compan${input.targets.length === 1 ? 'y' : 'ies'} from their websites (up to ${input.maxPagesPerSite} page(s) each)...`);

let chargeLimitReached = false;
let saved = 0;
let done = 0;

async function processTarget(target) {
    let item;
    try {
        item = await enrichCompany(target, input, { ranks: popularity?.ranks ?? null, trancoList: popularity?.list ?? null, wikidata });
    } catch (err) {
        if (!(err instanceof NoDataError)) log.exception(err, `${target.url}: unexpected error`);
        else log.warning(`${target.url}: ${err.message}`);
        failures.push({ input: target.input, url: target.url, statusCode: err.statusCode ?? null, error: err.message });
        return;
    } finally {
        done++;
        if (done % 25 === 0) log.info(`Checked ${done}/${input.targets.length} companies.`);
    }
    if (chargeLimitReached) return;
    const res = await Actor.pushData(item);
    saved++;
    if (res?.eventChargeLimitReached) {
        chargeLimitReached = true;
        log.warning('Reached the maximum cost you set for this run. Stopping early; the companies enriched so far are saved.');
    }
}

const queue = [...input.targets];
await Promise.all(Array.from({ length: Math.min(input.maxConcurrency, queue.length) }, async () => {
    while (queue.length && !chargeLimitReached) await processTarget(queue.shift());
}));

if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${saved} compan${saved === 1 ? 'y' : 'ies'} saved, ${failures.length} failed (not charged). Open data: Wikidata (CC0), Tranco (tranco-list.eu).`);
await Actor.exit();
