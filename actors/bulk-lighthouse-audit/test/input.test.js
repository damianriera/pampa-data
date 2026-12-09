import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, toUrl } from '../src/input.js';

test('defaults: mobile, all four categories, simulated throttling, HTML report, 5 issues', () => {
    const i = normalizeInput({ urls: ['example.com', 'https://example.com/', { url: 'https://www.bbc.com' }, 'not a url'] });
    assert.deepEqual(i.urls, ['https://example.com/', 'https://www.bbc.com/']);
    assert.deepEqual(i.invalid, ['not a url']);
    assert.deepEqual(i.devices, ['mobile']);
    assert.deepEqual(i.categories, ['performance', 'accessibility', 'best-practices', 'seo']);
    assert.equal(i.throttling, 'simulate');
    assert.equal(i.saveHtmlReport, true);
    assert.equal(i.saveJsonReport, false);
    assert.equal(i.topIssues, 5);
    assert.equal(i.timeoutSecs, 90);
    assert.equal(i.maxConcurrency, null);
});

test('devices, categories and throttling are validated', () => {
    const i = normalizeInput({ urls: ['a.com'], devices: ['Desktop', 'mobile'], categories: ['seo', 'performance', 'best_practices'], throttling: 'none' });
    assert.deepEqual(i.devices, ['desktop', 'mobile']);
    assert.deepEqual(i.categories, ['performance', 'best-practices', 'seo']);
    assert.equal(i.throttling, 'none');
    assert.throws(() => normalizeInput({ urls: ['a.com'], devices: ['tablet'] }), InputError);
    assert.throws(() => normalizeInput({ urls: ['a.com'], categories: ['pwa'] }), InputError);
    assert.throws(() => normalizeInput({ urls: ['a.com'], timeoutSecs: 10 }), InputError);
    assert.throws(() => normalizeInput({ urls: ['a.com'], googleApiKey: 'nope' }), InputError);
    assert.equal(normalizeInput({ urls: ['a.com'], googleApiKey: ' AIzaSyA1234567890abcdefghijklmnopqrstu ' }).googleApiKey, 'AIzaSyA1234567890abcdefghijklmnopqrstu');
});

test('empty or private inputs are rejected', () => {
    assert.throws(() => normalizeInput({}), /at least one/);
    assert.throws(() => normalizeInput({ urls: ['localhost:3000', '10.0.0.1'] }), /None of the values/);
    assert.equal(toUrl('ftp://example.com'), null);
    assert.equal(toUrl('intranet.local'), null);
});
