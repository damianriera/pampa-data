import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, toUrl, cleanPrefix } from '../src/input.js';

test('toUrl adds https and rejects non-public values', () => {
    assert.equal(toUrl('example.com/pricing').href, 'https://example.com/pricing');
    assert.equal(toUrl(' http://a.example.org ').href, 'http://a.example.org/');
    for (const bad of ['', 'localhost', 'http://127.0.0.1', 'ftp://x.com', 'foo', 'http://box.local', 'http://[::1]/', null]) {
        assert.equal(toUrl(bad), null, String(bad));
    }
});

test('defaults', () => {
    const i = normalizeInput({ urls: ['example.com', 'https://example.com/', 'nope'] });
    assert.deepEqual(i.urls, ['https://example.com/']);
    assert.deepEqual(i.invalid, ['nope']);
    assert.deepEqual(i.devices, ['desktop']);
    assert.equal(i.format, 'png');
    assert.equal(i.fullPage, false);
    assert.equal(i.hideCookieBanners, true);
    assert.equal(i.waitUntil, 'load');
    assert.equal(i.delayMs, 500);
    assert.equal(i.maxConcurrency, null);
    assert.equal(i.blockAds, true);
    assert.equal(i.blockVideos, true);
});

test('startUrls objects, devices list, jpg alias and selectors', () => {
    const i = normalizeInput({
        startUrls: [{ url: 'https://apify.com' }],
        devices: ['Desktop', 'phone', 'phone'],
        format: 'jpg',
        hideSelectors: ['.ad', ' ', '#chat'],
    });
    assert.deepEqual(i.urls, ['https://apify.com/']);
    assert.deepEqual(i.devices, ['desktop', 'phone']);
    assert.equal(i.format, 'jpeg');
    assert.deepEqual(i.hideSelectors, ['.ad', '#chat']);
});

test('invalid input', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ urls: ['nope'] }), /None of the values/);
    assert.throws(() => normalizeInput({ urls: ['a.com'], devices: ['watch'] }), /Unknown device/);
    assert.throws(() => normalizeInput({ urls: ['a.com'], format: 'gif' }), /"format"/);
    assert.throws(() => normalizeInput({ urls: ['a.com'], quality: 0 }), /"quality"/);
    assert.throws(() => normalizeInput({ urls: ['a.com'], format: 'pdf', elementSelector: 'h1' }), /PDF/);
    assert.throws(() => normalizeInput({ urls: 'a.com' }), /must be a list/);
    assert.throws(() => cleanPrefix('a/b'), /keyPrefix/);
});
