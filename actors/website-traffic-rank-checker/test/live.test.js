import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shardKey } from '../src/crux.js';
import { lookupInShard, openIndexReader } from '../src/index-store.js';
import { downloadRanks, getLatestList } from '../src/tranco.js';

test('live: public index on Apify has META and finds github.com', { skip: !process.env.LIVE }, async () => {
    const reader = openIndexReader({ dir: '' });
    const meta = await reader.getMeta();
    assert.match(meta.lastMonth, /^20\d{4}$/);
    assert.ok(meta.months.length >= 50);
    assert.ok(meta.countries.length > 200);
    const rec = lookupInShard(await reader.getShard(shardKey('github.com', meta.shardBits)), new Set(['github.com'])).get('github.com');
    assert.equal(rec.history.length, meta.months.length);
    assert.equal(rec.history.at(-1), '1');
    assert.equal(rec.countries.us, 1000);
});

test('live: the CrUX mirror has the index month', { skip: !process.env.LIVE }, async () => {
    const meta = await openIndexReader({ dir: '' }).getMeta();
    const res = await fetch(`https://raw.githubusercontent.com/zakird/crux-top-lists/main/data/global/${meta.lastMonth}.csv.gz`, { method: 'HEAD' });
    assert.equal(res.status, 200);
});

test('live: Tranco list has github.com', { skip: !process.env.LIVE }, async () => {
    const list = await getLatestList();
    const ranks = await downloadRanks(list.downloadUrl, new Set(['github.com']));
    assert.ok(ranks.get('github.com') < 1000);
});
