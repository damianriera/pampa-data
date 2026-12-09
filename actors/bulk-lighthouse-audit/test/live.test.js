import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput } from '../src/input.js';
import { launchChrome, runLighthouse } from '../src/lighthouse.js';
import { failureReason, summarize } from '../src/summarize.js';

test('live: example.com on mobile and desktop, and a 404 page', { skip: !process.env.LIVE, timeout: 180000 }, async () => {
    const chrome = await launchChrome();
    try {
        const input = normalizeInput({ urls: ['example.com'], devices: ['mobile', 'desktop'] });
        for (const device of input.devices) {
            const { lhr, html } = await runLighthouse(chrome.port, 'https://example.com/', device, input);
            assert.equal(failureReason(lhr, input.categories), null);
            const row = summarize(lhr, { url: 'https://example.com/', device, categories: input.categories, topIssues: 5 });
            assert.equal(row.statusCode, 200);
            assert.ok(row.performanceScore > 50, `performance ${row.performanceScore}`);
            assert.ok(row.seoScore > 50);
            assert.ok(row.largestContentfulPaintMs > 0);
            assert.match(html, /<html/i);
            assert.equal(lhr.configSettings.formFactor, device);
        }
        const { lhr } = await runLighthouse(chrome.port, 'https://example.com/this-page-does-not-exist', 'mobile', input);
        assert.equal(failureReason(lhr, input.categories), 'HTTP 404');
    } finally {
        await chrome.kill();
    }
});
