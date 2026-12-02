import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { normalizeInput } from '../src/input.js';
import { KeyNamer } from '../src/naming.js';
import { shoot } from '../src/shoot.js';
import { memoryStore } from './helpers.js';

test('live: example.com on desktop and Wikipedia full page on phone as WebP', { skip: !process.env.LIVE }, async () => {
    const browser = await chromium.launch();
    try {
        const store = memoryStore();
        const deps = { save: store.save, namer: new KeyNamer() };
        const a = await shoot(browser, 'https://example.com/', 'desktop', normalizeInput({ urls: ['example.com'] }), deps);
        assert.equal(a.failure, undefined, a.failure?.error);
        assert.equal(a.row.title, 'Example Domain');
        assert.deepEqual([a.row.width, a.row.height], [1920, 1080]);

        const input = normalizeInput({ urls: ['wikipedia.org'], fullPage: true, format: 'webp' });
        const b = await shoot(browser, 'https://www.wikipedia.org/', 'phone', input, deps);
        assert.equal(b.failure, undefined, b.failure?.error);
        assert.equal(b.row.width, 780);
        assert.ok(b.row.height > 1688, `height ${b.row.height}`);
        assert.equal(store.files.get(b.row.key).contentType, 'image/webp');

        const c = await shoot(browser, 'https://example.com/this-page-does-not-exist', 'desktop', input, deps);
        assert.equal(c.failure.error, 'HTTP 404');
    } finally {
        await browser.close();
    }
});
