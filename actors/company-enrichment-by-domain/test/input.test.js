import assert from 'node:assert/strict';
import { test } from 'node:test';

import { InputError, MAX_DOMAINS, normalizeInput, toTarget } from '../src/input.js';

test('toTarget turns domains, URLs and email addresses into the registrable domain', () => {
    assert.deepEqual(toTarget('Stripe.com'), { url: 'https://stripe.com/', domain: 'stripe.com', hostname: 'stripe.com' });
    assert.deepEqual(toTarget('https://www.example.co.uk/'), { url: 'https://www.example.co.uk/', domain: 'example.co.uk', hostname: 'www.example.co.uk' });
    assert.equal(toTarget('info@otto.de').domain, 'otto.de');
    assert.equal(toTarget('@lemonade.com').domain, 'lemonade.com');
    assert.equal(toTarget('shop.mercadolibre.com.ar').domain, 'mercadolibre.com.ar');
    // A full URL keeps its path (a brand on a sub-path of a group website).
    assert.equal(toTarget('https://group.com/brands/acme').url, 'https://group.com/brands/acme');
});

test('toTarget rejects values that are not public websites', () => {
    for (const bad of ['', 'not a domain', 'localhost', '127.0.0.1', 'ftp://example.com', 'intranet.local', 'foo.notarealtld', 42]) {
        assert.equal(toTarget(bad), null, String(bad));
    }
});

test('normalizeInput dedupes, keeps invalid values aside and applies defaults', () => {
    const input = normalizeInput({ domains: ['stripe.com', 'https://stripe.com', 'www.stripe.com/', 'nope', { url: 'otto.de' }] });
    assert.deepEqual(input.targets.map((t) => t.domain), ['stripe.com', 'otto.de']);
    assert.deepEqual(input.invalid, ['nope']);
    assert.equal(input.maxPagesPerSite, 3);
    assert.equal(input.includeWikidata, true);
    assert.equal(input.includeTechStack, true);
    assert.equal(input.maxConcurrency, 5);
});

test('normalizeInput validates', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ domains: 'stripe.com' }), InputError);
    assert.throws(() => normalizeInput({ domains: ['a.com'], maxPagesPerSite: 0 }), InputError);
    assert.throws(() => normalizeInput({ domains: ['a.com'], maxConcurrency: 31 }), InputError);
    const many = Array.from({ length: MAX_DOMAINS + 1 }, (_, i) => `site${i}.com`);
    assert.throws(() => normalizeInput({ domains: many }), /At most/);
});
