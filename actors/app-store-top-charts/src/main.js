import { Actor, log } from 'apify';

import { collectChart } from './collect.js';
import { createClient } from './http.js';
import { STATE_STORE, stateRecordKey, toSnapshot } from './history.js';
import { InputError, normalizeInput } from './input.js';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

// The chart feed has no published limit; we stay polite. Apple asks for about 20 Lookup API calls a minute.
const feedClient = createClient({ intervalMs: 500 });
const lookupClient = createClient({ intervalMs: 3000, backoffMs: 5000, timeoutMs: 30000 });
const state = input.compareWithPreviousRun ? await Actor.openKeyValueStore(STATE_STORE) : null;

const tasks = input.countries.flatMap((country) => input.charts.map((chart) => ({ country, chart })));
log.info(`${tasks.length} chart(s) to read: ${input.charts.join(', ')} in ${input.countries.length} country(ies), top ${input.maxRank}.`);

const scrapedAt = new Date().toISOString();
const summary = [];
const failures = [];
const droppedOut = [];
let saved = 0;
let chargeLimitReached = false;

for (const task of tasks) {
    if (chargeLimitReached) break;
    const label = `${task.country} ${task.chart}`;
    const key = stateRecordKey(input.stateKey, task.country, task.chart);
    let result;
    try {
        const previous = state ? await state.getValue(key) : null;
        result = await collectChart(task, input, { feedClient, lookupClient, previous, scrapedAt });
    } catch (err) {
        log.warning(`${label}: ${err.message}`);
        failures.push({ ...task, error: err.status === 404 || err.status === 500 ? `${err.message} (is "${task.country}" an App Store country?)` : err.message });
        continue;
    }
    if (!result.entries.length) {
        failures.push({ ...task, error: 'Apple returned an empty chart for this country.' });
        continue;
    }

    let pushed = 0;
    if (result.rows.length) {
        const res = await Actor.pushData(result.rows);
        pushed = result.rows.length;
        if (res?.eventChargeLimitReached) {
            chargeLimitReached = true;
            log.warning('Reached the maximum cost you set for this run. Stopping early; the rows collected so far are saved.');
        }
    }
    saved += pushed;
    if (state) await state.setValue(key, toSnapshot(result.entries, scrapedAt));
    for (const d of result.droppedOut) droppedOut.push({ ...task, ...d });
    if (result.missingDetails.length) failures.push({ ...task, error: 'App details not returned by the Lookup API (chart data kept)', appIds: result.missingDetails });

    summary.push({
        ...task,
        chartTitle: result.feed.title,
        chartUpdatedAt: result.feed.updatedAt,
        ranksRead: result.entries.length,
        rowsSaved: pushed,
        droppedOut: result.droppedOut.length,
        ...(input.apps.length ? { trackedAppsNotRanked: result.notRanked } : {}),
    });
    log.info(`${label}: ${result.entries.length} ranks read, ${pushed} row(s) saved${state ? `, ${result.droppedOut.length} app(s) dropped out since the last run` : ''}.`);
}

await Actor.setValue('SUMMARY', summary);
if (state) await Actor.setValue('DROPPED_OUT', droppedOut);
if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${saved} chart row(s) saved from ${feedClient.requests} chart and ${lookupClient.requests} lookup call(s); ${failures.length} failure note(s) (not charged).`);
await Actor.exit();
