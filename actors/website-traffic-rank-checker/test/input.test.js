import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, toDomain } from '../src/input.js';

test('toDomain cleans URLs and subdomains', () => {
    assert.equal(toDomain('https://www.Example.co.uk/path?x=1').domain, 'example.co.uk');
    assert.equal(toDomain('blog.example.com').domain, 'example.com');
    assert.equal(toDomain('someuser.github.io').domain, 'someuser.github.io');
    assert.equal(toDomain('hatenablog.jp').domain, 'hatenablog.jp');
    assert.equal(toDomain('https://github.io').domain, 'github.io');
    assert.equal(toDomain('not a domain'), null);
    assert.equal(toDomain('10.0.0.1'), null);
    assert.equal(toDomain('localhost'), null);
});

test('normalizeInput dedupes, keeps invalid values aside and applies defaults', () => {
    const r = normalizeInput({ domains: ['github.com', 'https://github.com/apify', { url: 'bbc.co.uk' }, 'nope nope'] });
    assert.deepEqual(r.targets.map((t) => t.domain), ['github.com', 'bbc.co.uk']);
    assert.deepEqual(r.invalid, ['nope nope']);
    assert.equal(r.historyMonths, 12);
    assert.deepEqual(r.countries, []);
    assert.equal(r.allCountries, false);
    assert.equal(r.includeTrancoRank, true);
    assert.equal(r.includeOrigins, true);
});

test('countries are lower-cased, deduped and uk becomes gb', () => {
    assert.deepEqual(normalizeInput({ domains: ['a.com'], countries: ['US', 'uk', 'gb', ' ar '] }).countries, ['us', 'gb', 'ar']);
    assert.throws(() => normalizeInput({ domains: ['a.com'], countries: ['usa'] }), InputError);
});

test('bad input throws InputError', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ domains: 'github.com' }), InputError);
    assert.throws(() => normalizeInput({ domains: ['a.com'], historyMonths: 0 }), InputError);
    assert.throws(() => normalizeInput({ domains: ['a.com'], historyMonths: 61 }), InputError);
});
