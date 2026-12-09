import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crawl } from '../src/crawl.js';
import { normalizeInput } from '../src/input.js';

test('live: crawls three pages of the Crawlee docs into Markdown', { skip: !process.env.LIVE }, async () => {
    const pages = [];
    const failures = [];
    await crawl(normalizeInput({ startUrls: ['https://crawlee.dev/js/docs/introduction'], maxPages: 3, chunkByHeading: true }), {
        onPage: (p) => { pages.push(p); }, onFailure: (f) => failures.push(f),
    });
    assert.equal(pages.length, 3, JSON.stringify(failures));
    for (const p of pages) {
        assert.equal(p.statusCode, 200);
        assert.ok(p.url.startsWith('https://crawlee.dev/js/docs/introduction'));
        assert.match(p.markdown, /^# \S/);
        assert.ok(p.wordCount > 100);
        assert.ok(p.chunks.length >= 1);
    }
});

test('live: sitemap mode on docs.apify.com', { skip: !process.env.LIVE }, async () => {
    const pages = [];
    await crawl(normalizeInput({ crawlMode: 'sitemap', startUrls: ['https://docs.apify.com/'], includeUrlPatterns: ['**/academy/**'], maxPages: 2 }), {
        onPage: (p) => { pages.push(p); },
    });
    assert.equal(pages.length, 2);
    assert.ok(pages.every((p) => p.url.includes('/academy/')));
});
