import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globToRegExp, looksLikeFile, matchesPatterns, normalizeUrl, sameSite, startPathOf, urlKey, withinStartPath } from '../src/urls.js';

test('normalizeUrl resolves, drops fragments and tracking parameters', () => {
    assert.equal(normalizeUrl('/docs/a?utm_source=x&page=2#top', 'https://ex.com/b'), 'https://ex.com/docs/a?page=2');
    assert.equal(normalizeUrl('mailto:a@b.com', 'https://ex.com/'), null);
    assert.equal(normalizeUrl('?fbclid=1', 'https://ex.com/x'), 'https://ex.com/x');
});

test('urlKey ignores scheme, www and trailing slash', () => {
    assert.equal(urlKey('https://www.ex.com/docs/'), urlKey('http://ex.com/docs'));
    assert.notEqual(urlKey('https://ex.com/docs?a=1'), urlKey('https://ex.com/docs'));
});

test('start path scope', () => {
    assert.equal(startPathOf('https://ex.com/docs/intro'), '/docs/intro/');
    assert.equal(startPathOf('https://ex.com/docs/'), '/docs/');
    assert.equal(startPathOf('https://ex.com/docs/index.html'), '/docs/');
    assert.ok(withinStartPath('https://www.ex.com/docs/a/b', 'https://ex.com/docs/'));
    assert.ok(withinStartPath('https://ex.com/docs', 'https://ex.com/docs'));
    assert.ok(!withinStartPath('https://ex.com/docs-old/a', 'https://ex.com/docs'));
    assert.ok(!withinStartPath('https://other.com/docs/a', 'https://ex.com/docs/'));
    assert.ok(sameSite('https://www.ex.com/', 'http://ex.com/a'));
});

test('globs and patterns', () => {
    assert.ok(globToRegExp('https://ex.com/blog/**').test('https://ex.com/blog/2024/post'));
    assert.ok(!globToRegExp('https://ex.com/blog/*').test('https://ex.com/news/x'));
    assert.ok(globToRegExp('/tag/').test('https://ex.com/tag/x'), 'plain text matches anywhere');
    const inc = [globToRegExp('**/docs/**')];
    const exc = [globToRegExp('**/docs/v1/**')];
    assert.ok(matchesPatterns('https://ex.com/docs/a', inc, exc));
    assert.ok(!matchesPatterns('https://ex.com/docs/v1/a', inc, exc));
    assert.ok(!matchesPatterns('https://ex.com/blog', inc, exc));
    assert.ok(looksLikeFile('https://ex.com/a/report.PDF'));
    assert.ok(!looksLikeFile('https://ex.com/a/page.html'));
});
