import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { downloadRanks, getLatestList, ranksFromLines } from '../src/tranco.js';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('ranksFromLines keeps only wanted domains from a CRLF list', async () => {
    const lines = fixture('tranco_head.csv').split('\n');
    const found = await ranksFromLines(lines, new Set(['google.com', 'github.com', 'bbc.co.uk', 'nope.example']));
    assert.equal(found.get('google.com'), 1);
    assert.equal(found.get('github.com'), 33);
    assert.equal(found.get('bbc.co.uk'), 244);
    assert.equal(found.has('nope.example'), false);
});

test('downloadRanks streams a response body', async () => {
    const fetchImpl = async () => new Response(fixture('tranco_head.csv'));
    const found = await downloadRanks('https://x/list', new Set(['mercadolibre.com.ar']), fetchImpl);
    assert.equal(found.get('mercadolibre.com.ar'), 968);
});

test('getLatestList reads list metadata', async () => {
    const fetchImpl = async () => jsonResponse({ list_id: 'ABC12', available: true, created_on: '2026-11-09T22:00:01', download: 'https://tranco-list.eu/download/ABC12/1000000' });
    assert.deepEqual(await getLatestList(fetchImpl), { listId: 'ABC12', createdOn: '2026-11-09', downloadUrl: 'https://tranco-list.eu/download/ABC12/1000000' });
});
