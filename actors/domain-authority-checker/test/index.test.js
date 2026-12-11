import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { HttpError, lookupInShard, openIndexReader, parseLine, shardKey } from '../src/index-store.js';

const FIXTURES = fileURLToPath(new URL('./fixtures/', import.meta.url));
const shard = readFileSync(new URL('./fixtures/shard-09843', import.meta.url));

test('shardKey uses the first 14 bits of md5(domain)', () => {
    assert.equal(shardKey('github.com'), 'shard-09843');
    assert.match(shardKey('example.org'), /^shard-\d{5}$/);
    assert.equal(shardKey('github.com', 12), 'shard-02460');
});

test('parseLine reads a real index line', () => {
    assert.deepEqual(parseLine('github.com\t29\t2.12482e+07\t18\t0.001544\t5580\t824678'), {
        domain: 'github.com', hcPos: 29, hcVal: 21248200, prPos: 18, prVal: 0.001544, hosts: 5580, refDomains: 824678,
    });
    assert.equal(parseLine('broken'), null);
});

test('lookupInShard finds wanted domains in a gzipped or plain shard', () => {
    const found = lookupInShard(shard, new Set(['github.com', 'missing-domain.example']));
    assert.equal(found.size, 1);
    assert.equal(found.get('github.com').refDomains, 824678);
    assert.equal(lookupInShard(gunzipSync(shard), new Set(['github.com'])).get('github.com').hcPos, 29);
    // The first line has no newline before it, and a suffix of a domain must not match.
    assert.equal(lookupInShard(shard, new Set(['ftyxrwo.sbs'])).get('ftyxrwo.sbs').domain, 'ftyxrwo.sbs');
    assert.equal(lookupInShard(shard, new Set(['ithub.com', 'github'])).size, 0);
});

test('local reader reads META and shards from a folder', async () => {
    const reader = openIndexReader({ dir: FIXTURES });
    const meta = await reader.getMeta();
    assert.equal(meta.release, 'cc-main-2026-sep-oct-nov');
    assert.equal(meta.totalDomainsInGraph, 145593231);
    assert.ok(lookupInShard(await reader.getShard('shard-09843'), new Set(['github.com'])).has('github.com'));
});

test('remote reader retries 5xx, returns null on 404 and fails fast on 403', async () => {
    let calls = 0;
    const flaky = async () => (++calls === 1 ? new Response('busy', { status: 503 }) : new Response(shard));
    const reader = openIndexReader({ dir: '', storeId: 'X', fetchImpl: flaky, sleepImpl: async () => {} });
    assert.equal((await reader.getShard('shard-09843')).length, shard.length);
    assert.equal(calls, 2);

    const notFound = openIndexReader({ dir: '', storeId: 'X', fetchImpl: async () => new Response('', { status: 404 }) });
    assert.equal(await notFound.getShard('shard-00000'), null);

    const forbidden = openIndexReader({ dir: '', storeId: 'X', fetchImpl: async () => new Response('', { status: 403 }) });
    await assert.rejects(forbidden.getShard('shard-00000'), HttpError);
});
