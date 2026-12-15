import assert from 'node:assert/strict';
import { test } from 'node:test';

import { InputError, normalizeInput, toOrigin } from '../src/input.js';

test('toOrigin keeps only the https origin', () => {
    assert.equal(toOrigin('Allbirds.com/collections/men'), 'https://allbirds.com');
    assert.equal(toOrigin('http://www.colourpop.com'), 'https://www.colourpop.com');
    assert.equal(toOrigin('localhost'), null);
    assert.equal(toOrigin('ftp://x.com'), null);
    assert.equal(toOrigin('1.2.3.4'), null);
});

test('normalizeInput dedupes www and bare domains and applies defaults', () => {
    const input = normalizeInput({ stores: ['allbirds.com', 'www.allbirds.com', 'not a site', { url: 'gymshark.com' }] });
    assert.deepEqual(input.targets.map((t) => t.origin), ['https://allbirds.com', 'https://gymshark.com']);
    assert.deepEqual(input.invalid, ['not a site']);
    assert.equal(input.maxProductsPerStore, 1000);
    assert.equal(input.newestProductsCount, 5);
    assert.equal(input.respectRobotsTxt, true);
});

test('normalizeInput rejects bad values', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ stores: 'x.com' }), InputError);
    assert.throws(() => normalizeInput({ stores: ['x.com'], maxProductsPerStore: 30000 }), InputError);
    assert.throws(() => normalizeInput({ stores: ['x.com'], maxConcurrency: 0 }), InputError);
});
