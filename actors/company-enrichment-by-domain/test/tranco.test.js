import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ranksFromLines, tierOf } from '../src/tranco.js';
import { fixture } from './helpers.js';

test('ranksFromLines keeps only the wanted domains from a saved Tranco list', async () => {
    const lines = fixture('tranco_list_head.csv').toString('utf8').split('\n');
    const ranks = await ranksFromLines(lines, new Set(['google.com', 'cloudflare.com', 'not-in-list.example']));
    assert.equal(ranks.get('google.com'), 1);
    assert.equal(ranks.get('cloudflare.com'), 2);
    assert.equal(ranks.has('not-in-list.example'), false);
    assert.equal(tierOf(230), 'Top 1K');
    assert.equal(tierOf(null), 'Not in top 1M');
});
