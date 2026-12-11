import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookupInShard, openIndexReader, shardKey } from '../src/index-store.js';
import { downloadRanks, getLatestList } from '../src/tranco.js';

test('live: public index on Apify has META and finds github.com', { skip: !process.env.LIVE }, async () => {
    const reader = openIndexReader({ dir: '' });
    const meta = await reader.getMeta();
    assert.match(meta.release, /^cc-main-\d{4}-/);
    assert.ok(meta.totalDomainsInGraph > 100_000_000);
    const rec = lookupInShard(await reader.getShard(shardKey('github.com')), new Set(['github.com'])).get('github.com');
    assert.ok(rec.hcPos < 1000);
    assert.ok(rec.refDomains > 100_000);
});

test('live: Tranco list has github.com', { skip: !process.env.LIVE }, async () => {
    const list = await getLatestList();
    const ranks = await downloadRanks(list.downloadUrl, new Set(['github.com']));
    assert.ok(ranks.get('github.com') < 1000);
});
