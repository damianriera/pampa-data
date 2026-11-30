import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { chromium } from 'playwright';
import { normalizeInput } from '../src/input.js';
import { KeyNamer } from '../src/naming.js';
import { cleanError, shoot } from '../src/shoot.js';
import { hasChromium, memoryStore, startServer } from './helpers.js';

const skip = hasChromium() ? false : 'Playwright Chromium is not installed here';
let server;
let browser;
// toUrl() rejects IP hosts, so tests build the input from a public URL and swap in the local server address.
const inputFor = (raw) => ({ ...normalizeInput({ urls: ['example.com'], delayMs: 0, ...raw }), urls: [] });

before(async () => {
    if (skip) return;
    server = await startServer({
        '/': { file: 'example.html' },
        '/banner': { file: 'banner.html' },
        '/challenge': { file: 'challenge.html', status: 403 },
        '/challenge-200': { file: 'challenge.html' },
        '/custom': { file: 'custom-banner.html' },
    });
    browser = await chromium.launch();
});
after(async () => {
    await browser?.close();
    server?.close();
});

test('desktop PNG of the saved example.com page', { skip }, async () => {
    const store = memoryStore();
    const { row, failure } = await shoot(browser, `${server.base}/`, 'desktop', inputFor({}), { save: store.save, namer: new KeyNamer() });
    assert.equal(failure, undefined);
    assert.equal(row.statusCode, 200);
    assert.equal(row.title, 'Example Domain');
    assert.deepEqual([row.width, row.height], [1920, 1080]);
    assert.equal(row.format, 'png');
    assert.equal(store.files.get(row.key).contentType, 'image/png');
    assert.equal(row.bytes, store.files.get(row.key).buffer.length);
});

test('full page on phone hides the cookie banner and undoes the scroll lock', { skip }, async () => {
    const store = memoryStore();
    const { row } = await shoot(browser, `${server.base}/banner`, 'phone', inputFor({ fullPage: true, waitForSelector: '#ready' }), { save: store.save, namer: new KeyNamer() });
    assert.ok(row, 'screenshot taken');
    assert.equal(row.width, 780);
    assert.ok(row.height >= 3700 * 2, `height ${row.height}`);
    assert.equal(row.clippedAtMaxHeight, false);
    // The bottom of the page must not be red (the fixed banner), and the top keeps the blue promo bar.
    const img = sharp(store.files.get(row.key).buffer);
    const bottom = await img.clone().extract({ left: 10, top: row.height - 20, width: 1, height: 1 }).raw().toBuffer();
    const top = await img.clone().extract({ left: 700, top: 100, width: 1, height: 1 }).raw().toBuffer();
    assert.notDeepEqual([...bottom.subarray(0, 3)], [255, 0, 0]);
    assert.deepEqual([...top.subarray(0, 3)], [0, 0, 255]);
});

test('banner stays visible when hiding is off; element and maxHeight options', { skip }, async () => {
    const store = memoryStore();
    const shown = await shoot(browser, `${server.base}/banner`, 'laptop', inputFor({ hideCookieBanners: false }), { save: store.save, namer: new KeyNamer() });
    const px = await sharp(store.files.get(shown.row.key).buffer).extract({ left: 10, top: 760, width: 1, height: 1 }).raw().toBuffer();
    assert.deepEqual([...px.subarray(0, 3)], [255, 0, 0]);

    const el = await shoot(browser, `${server.base}/banner`, 'desktop', inputFor({ elementSelector: '.promo', format: 'webp' }), { save: store.save, namer: new KeyNamer() });
    assert.deepEqual([el.row.width, el.row.height], [1920, 100]);
    assert.equal(el.row.format, 'webp');

    const capped = await shoot(browser, `${server.base}/banner`, 'desktop', inputFor({ fullPage: true, maxHeight: 1000, format: 'jpeg' }), { save: store.save, namer: new KeyNamer() });
    assert.equal(capped.row.height, 1000);
    assert.equal(capped.row.clippedAtMaxHeight, true);
    assert.ok(capped.row.pageHeight > 3000);

    const missing = await shoot(browser, `${server.base}/`, 'desktop', inputFor({ elementSelector: '#nope' }), { save: store.save, namer: new KeyNamer() });
    assert.match(missing.failure.error, /not found/);
});

test('custom consent walls and their dark overlay are hidden, the sticky header stays', { skip }, async () => {
    const store = memoryStore();
    const { row } = await shoot(browser, `${server.base}/custom`, 'laptop', inputFor({}), { save: store.save, namer: new KeyNamer() });
    const img = sharp(store.files.get(row.key).buffer);
    const px = async (left, top) => [...(await img.clone().extract({ left, top, width: 1, height: 1 }).raw().toBuffer()).subarray(0, 3)];
    assert.deepEqual(await px(600, 30), [0, 0, 255]);
    assert.deepEqual(await px(600, 400), [0, 128, 0]);
    assert.deepEqual(await px(600, 700), [0, 128, 0]);
});

test('PDF output', { skip }, async () => {
    const store = memoryStore();
    const { row } = await shoot(browser, `${server.base}/`, 'desktop', inputFor({ format: 'pdf' }), { save: store.save, namer: new KeyNamer() });
    assert.equal(row.format, 'pdf');
    assert.equal(store.files.get(row.key).buffer.subarray(0, 4).toString(), '%PDF');
});

test('error pages and bot challenges are failures (not charged)', { skip }, async () => {
    const deps = { save: memoryStore().save, namer: new KeyNamer() };
    const nf = await shoot(browser, `${server.base}/missing`, 'desktop', inputFor({}), deps);
    assert.equal(nf.failure.error, 'HTTP 404');
    const kept = await shoot(browser, `${server.base}/missing`, 'desktop', inputFor({ captureErrorPages: true }), deps);
    assert.equal(kept.row.statusCode, 404);
    const ch = await shoot(browser, `${server.base}/challenge-200`, 'desktop', inputFor({}), deps);
    assert.match(ch.failure.error, /bot protection/);
    const wait = await shoot(browser, `${server.base}/`, 'desktop', inputFor({ waitForSelector: '#never', timeoutSecs: 5 }), deps);
    assert.match(wait.failure.error, /did not appear/);
});

test('cleanError', () => {
    assert.equal(cleanError(new Error('page.goto: net::ERR_NAME_NOT_RESOLVED at https://x.y/\nCall log: ...')), 'Domain does not resolve (DNS error)');
    assert.equal(cleanError(new Error('page.goto: Timeout 30000ms exceeded.')), 'Page did not respond in time');
});

test('isTransient', async () => {
    const { isTransient } = await import('../src/shoot.js');
    assert.equal(isTransient('Network error (ERR_NETWORK_CHANGED)'), true);
    assert.equal(isTransient('Page crashed'), true);
    assert.equal(isTransient('Target page, context or browser has been closed'), true);
    assert.equal(isTransient('HTTP 404'), false);
    assert.equal(isTransient('Domain does not resolve (DNS error)'), false);
});

test('within returns the fallback for slow or failing promises', async () => {
    const { within } = await import('../src/shoot.js');
    assert.equal(await within(new Promise(() => {}), 20, 'late'), 'late');
    assert.equal(await within(Promise.reject(new Error('x')), 1000, 'failed'), 'failed');
    assert.equal(await within(Promise.resolve(5), 1000, 0), 5);
});
