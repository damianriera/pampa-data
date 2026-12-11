import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, toDomain } from '../src/input.js';

test('toDomain reduces URLs and subdomains to the registrable domain', () => {
    assert.equal(toDomain('https://blog.HubSpot.com/marketing?x=1').domain, 'hubspot.com');
    assert.equal(toDomain('www.bbc.co.uk').domain, 'bbc.co.uk');
    assert.equal(toDomain('mercadolibre.com.ar').domain, 'mercadolibre.com.ar');
    assert.equal(toDomain('192.168.1.1'), null);
    assert.equal(toDomain('not a domain'), null);
    assert.equal(toDomain(''), null);
});

test('normalizeInput dedupes, keeps invalid values aside and reads { url } objects', () => {
    const r = normalizeInput({ domains: ['github.com', 'https://docs.github.com', 'nope'], urls: [{ url: 'https://apify.com/store' }] });
    assert.deepEqual(r.targets.map((t) => t.domain), ['github.com', 'apify.com']);
    assert.deepEqual(r.invalid, ['nope']);
    assert.equal(r.includeTrancoRank, true);
    assert.equal(normalizeInput({ domains: ['a.com'], includeTrancoRank: false }).includeTrancoRank, false);
});

test('normalizeInput rejects empty and malformed input', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ domains: 'github.com' }), InputError);
});
