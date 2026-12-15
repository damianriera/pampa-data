import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectChart } from '../src/collect.js';
import { createClient } from '../src/http.js';
import { normalizeInput } from '../src/input.js';

test('live: Argentina top paid 10 with details', { skip: !process.env.LIVE, timeout: 180000 }, async () => {
    const r = await collectChart({ country: 'ar', chart: 'top-paid' }, normalizeInput({ maxRank: 10 }), {
        feedClient: createClient(), lookupClient: createClient({ intervalMs: 3000 }), previous: null, scrapedAt: new Date().toISOString(),
    });
    assert.equal(r.rows.length, 10);
    assert.equal(r.rows[0].rank, 1);
    assert.ok(r.rows.filter((x) => x.price > 0).length >= 8);
    assert.ok(r.rows.every((x) => /apps\.apple\.com\/ar\//.test(x.url)));
});
