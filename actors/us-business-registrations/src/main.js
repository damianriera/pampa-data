import { Actor, log } from 'apify';

import { collectState } from './collect.js';
import { createClient } from './http.js';
import { InputError, normalizeInput } from './input.js';
import { STATES } from './states.js';
import { SEEN_STORE, mergeSeen, seenKey } from './seen.js';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

// Socrata allows about 1,000 requests an hour per IP without an app token; we stay far below that.
const client = createClient({ appToken: input.appToken, intervalMs: input.appToken ? 100 : 400 });
const seenStore = input.onlyNew ? await Actor.openKeyValueStore(SEEN_STORE) : null;

const filters = [
    input.registeredFrom ? `registered ${input.registeredFrom} to ${input.registeredTo}` : `registered up to ${input.registeredTo}`,
    input.nameKeywords.length ? `name contains ${input.nameKeywords.join(' or ')}` : null,
    input.entityCategories.length ? `type ${input.entityCategories.join(', ')}` : null,
    input.cities.length ? `${input.cities.length} city(ies)` : null,
    input.zipCodes.length ? `${input.zipCodes.length} ZIP code(s)` : null,
    input.activeOnly ? 'active only' : null,
    input.includeForeign ? null : 'no foreign entities',
    input.onlyNew ? `only new since the last run (${input.stateKey})` : null,
].filter(Boolean);
log.info(`States: ${input.states.join(', ')}. Filters: ${filters.join('; ')}. Up to ${input.maxResultsPerState} companies per state.`);

const scrapedAt = new Date().toISOString();
const summary = [];
const failures = [];
let total = 0;
let chargeLimitReached = false;

for (const code of input.states) {
    if (chargeLimitReached) break;
    const state = STATES[code];
    const key = seenKey(input.stateKey, code);
    const previous = seenStore ? await seenStore.getValue(key) : null;
    const seen = previous ? new Set(Object.keys(previous.ids ?? {})) : null;
    let result;
    try {
        result = await collectState(state, input, {
            client,
            seen,
            scrapedAt,
            emit: async (items) => {
                const res = await Actor.pushData(items);
                if (res?.eventChargeLimitReached) {
                    chargeLimitReached = true;
                    log.warning('Reached the maximum cost you set for this run. Stopping early; the companies collected so far are saved.');
                    return true;
                }
                return false;
            },
        });
    } catch (err) {
        log.warning(`${code}: ${err.message}`);
        failures.push({ state: code, error: err.message });
        continue;
    }
    total += result.saved;
    if (seenStore && !result.stopped) await seenStore.setValue(key, mergeSeen(previous, result.ids, scrapedAt));
    summary.push({
        state: code,
        source: state.source,
        sourceDatasetUrl: `https://${state.host}/d/${state.dataset}`,
        notes: state.notes,
        rowsScanned: result.scanned,
        companiesSaved: result.saved,
        allMatchesSaved: result.exhausted,
    });
    if (result.stopped) log.info(`${code}: stopped at the maximum cost of the run after ${result.scanned} register row(s).`);
    else log.info(`${code}: ${result.saved} company(ies) saved from ${result.scanned} register row(s)${result.exhausted ? ' (all matches)' : ''}.`);
}

// With a maximum cost, the platform keeps only the items that fit in it; count what the dataset really holds.
if (chargeLimitReached) total = (await (await Actor.openDataset()).getInfo())?.itemCount ?? total;
await Actor.setValue('SUMMARY', summary);
if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${total} company(ies) saved from ${client.requests} API call(s); ${failures.length} state(s) failed (not charged).`);
if (failures.length === input.states.length) await Actor.fail(`All states failed: ${failures.map((f) => `${f.state} ${f.error}`).join('; ')}`);
await Actor.exit();
