import assert from 'node:assert/strict';
import { test } from 'node:test';

import { concurrencyForMemory, InputError, normalizeInput, toUrl } from '../src/input.js';

test('toUrl accepts domains and URLs, rejects junk and private hosts', () => {
    assert.equal(toUrl('Example.com').href, 'https://example.com/');
    assert.equal(toUrl('http://shop.example.com/x#y').href, 'http://shop.example.com/x');
    for (const bad of ['', 'not a site', 'localhost', 'ftp://x.com', '10.0.0.1', 'printer.local', null]) assert.equal(toUrl(bad), null, String(bad));
});

test('normalizeInput dedupes, collects invalid values and applies defaults', () => {
    const input = normalizeInput({ websites: ['stripe.com', 'https://stripe.com/', 'nope'], urls: [{ url: 'otto.de' }] });
    assert.deepEqual(input.targets.map((t) => t.url), ['https://stripe.com/', 'https://otto.de/']);
    assert.deepEqual(input.invalid, ['nope']);
    assert.equal(input.maxPagesPerSite, 5);
    assert.equal(input.includeEmails, true);
    assert.equal(input.includePhones, true);
    assert.equal(input.sameDomainEmailsOnly, false);
    assert.equal(input.respectRobotsTxt, true);
    assert.equal(input.maxConcurrency, 5);
});

test('normalizeInput rejects bad options', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ websites: 'stripe.com' }), InputError);
    assert.throws(() => normalizeInput({ websites: ['a.com'], maxPagesPerSite: 0 }), InputError);
    assert.throws(() => normalizeInput({ websites: ['a.com'], maxPagesPerSite: 11 }), InputError);
    assert.throws(() => normalizeInput({ websites: ['a.com'], maxConcurrency: 50 }), InputError);
});

test('concurrencyForMemory caps parallel websites to what fits in memory', () => {
    assert.equal(concurrencyForMemory(30, 256), 12);
    assert.equal(concurrencyForMemory(5, 256), 5);
    assert.equal(concurrencyForMemory(30, 512), 30);
    assert.equal(concurrencyForMemory(30, 128), 1);
    assert.equal(concurrencyForMemory(30, undefined), 30);
});
