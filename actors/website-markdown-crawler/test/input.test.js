import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput } from '../src/input.js';

test('defaults and URL cleanup', () => {
    const input = normalizeInput({ startUrls: [{ url: 'docs.example.com/guide' }, 'https://docs.example.com/guide', 'nope'] });
    assert.deepEqual(input.startUrls, ['https://docs.example.com/guide']);
    assert.deepEqual(input.invalid, ['nope']);
    assert.equal(input.crawlMode, 'crawl');
    assert.equal(input.maxPages, 100);
    assert.equal(input.maxDepth, 5);
    assert.equal(input.extractionMode, 'auto');
    assert.equal(input.stayWithinStartPath, true);
    assert.equal(input.saveText, true);
    assert.equal(input.saveHtml, false);
    assert.equal(input.saveCombinedFiles, true);
});

test('patterns, modes and limits are validated', () => {
    const input = normalizeInput({ startUrls: ['ex.com'], includeUrlPatterns: ['**/docs/**'], crawlMode: 'sitemap' });
    assert.ok(input.includeUrlPatterns[0].test('https://ex.com/docs/a'));
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ startUrls: ['localhost:3000'] }), InputError);
    assert.throws(() => normalizeInput({ startUrls: ['ex.com'], crawlMode: 'browser' }), /crawlMode/);
    assert.throws(() => normalizeInput({ startUrls: ['ex.com'], maxPages: 0 }), /maxPages/);
    assert.throws(() => normalizeInput({ startUrls: ['ex.com'], extractionMode: 'x' }), /extractionMode/);
});
