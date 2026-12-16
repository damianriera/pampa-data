import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { shardKey } from '../src/crux.js';
import { lookupInShard, openIndexReader } from '../src/index-store.js';

const dir = fileURLToPath(new URL('./fixtures/', import.meta.url));

test('local reader finds real domains in saved shards', async () => {
    const reader = openIndexReader({ dir });
    const meta = await reader.getMeta();
    assert.equal(meta.firstMonth, '202206');
    assert.equal(meta.months.length, 54);
    assert.ok(meta.countries.includes('ar'));

    const rec = lookupInShard(await reader.getShard(shardKey('apify.com')), new Set(['apify.com', 'missing.example'])).get('apify.com');
    assert.equal(rec.history.length, 54);
    assert.equal(rec.history.at(0), '7');
    assert.equal(rec.history.at(-1), '5');
    assert.equal(rec.countries.cz, 50000);
    assert.ok(rec.originCount >= 1);
    assert.equal(rec.origins[0].origin, 'https://apify.com');

    const ml = lookupInShard(await reader.getShard(shardKey('mercadolibre.com.ar')), new Set(['mercadolibre.com.ar'])).get('mercadolibre.com.ar');
    assert.equal(ml.countries.ar, 1000);
    assert.equal(ml.origins[0].origin, 'https://www.mercadolibre.com.ar');
    assert.equal(ml.origins[0].bucket, 1000);
});

test('missing domains and missing shards return nothing', async () => {
    const reader = openIndexReader({ dir });
    assert.equal(await reader.getShard('shard-0001'), null);
    assert.equal(lookupInShard(await reader.getShard(shardKey('someuser.github.io')), new Set(['someuser.github.io'])).size, 0);
    // A domain that is a suffix of another one must not match it.
    assert.equal(lookupInShard(Buffer.from('xgithub.com\t1\t\t0\t\n'), new Set(['github.com'])).size, 0);
});

test('remote reader retries on 5xx and returns null on 404', async () => {
    let calls = 0;
    const fetchImpl = async (url) => {
        calls++;
        if (url.endsWith('/META')) return calls < 2 ? new Response('busy', { status: 503 }) : new Response('{"lastMonth":"202611"}');
        return new Response('', { status: 404 });
    };
    const reader = openIndexReader({ dir: '', storeId: 'abc', fetchImpl, sleepImpl: async () => {} });
    assert.equal((await reader.getMeta()).lastMonth, '202611');
    assert.equal(await reader.getShard('shard-0000'), null);
});
