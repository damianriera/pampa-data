import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectState } from '../src/collect.js';
import { createClient } from '../src/http.js';
import { normalizeInput } from '../src/input.js';
import { STATES, STATE_CODES } from '../src/states.js';

for (const code of STATE_CODES) {
    test(`live: ${code} newest registrations of the last 30 days`, { skip: !process.env.LIVE, timeout: 120000 }, async () => {
        const items = [];
        const input = normalizeInput({ states: [code], registeredFrom: '30 days', maxResultsPerState: 25 });
        const res = await collectState(STATES[code], input, { client: createClient(), scrapedAt: 'live', emit: async (x) => { items.push(...x); return false; } });
        assert.equal(items.length, 25, `${code}: ${res.scanned} rows scanned`);
        assert.ok(items.every((i) => i.formationDate >= input.registeredFrom && i.formationDate <= input.registeredTo));
        assert.ok(items.every((i) => i.name && i.city));
    });
}

test('live: name search across states', { skip: !process.env.LIVE, timeout: 120000 }, async () => {
    const input = normalizeInput({ nameKeywords: ['bakery'], registeredFrom: '1 year', maxResultsPerState: 10 });
    for (const code of ['NY', 'CO']) {
        const items = [];
        await collectState(STATES[code], input, { client: createClient(), scrapedAt: 'live', emit: async (x) => { items.push(...x); return false; } });
        assert.equal(items.length, 10);
        assert.ok(items.every((i) => i.name.toUpperCase().includes('BAKERY')));
    }
});
