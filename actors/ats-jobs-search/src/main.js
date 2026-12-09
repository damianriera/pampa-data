import { Actor, log } from 'apify';

import { InputError, normalizeInput } from './input.js';
import { runRefresh } from './refresh-run.js';
import { runSearch } from './search-run.js';

await Actor.init();

const raw = (await Actor.getInput()) ?? {};
if (raw.mode === 'refreshIndex') {
    // Builds the shared index. Only meant for the scheduled run on the pampa-data account.
    await runRefresh(raw);
} else {
    let input;
    try {
        input = normalizeInput(raw);
    } catch (err) {
        if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
        throw err;
    }
    await runSearch(input, log);
}
await Actor.exit();
