import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crawl, restoreState, serializeState, newState } from '../src/crawl.js';
import { normalizeInput } from '../src/input.js';
import { fetchFromFixtures, fixture } from './helpers.js';

const sleep = async () => {};

function crawlee() {
    return fetchFromFixtures({
        'https://crawlee.dev/robots.txt': fixture('robots_crawlee'),
        'https://crawlee.dev/js/docs/introduction': fixture('crawlee_intro'),
        'https://crawlee.dev/js/docs/introduction/setting-up': fixture('crawlee_setting_up'),
        'https://crawlee.dev/js/docs/introduction/first-crawler': fixture('crawlee_first_crawler'),
    });
}

async function run(rawInput, fetchImpl) {
    const pages = [];
    const failures = [];
    const result = await crawl(normalizeInput(rawInput), {
        fetchImpl, sleep, onPage: (p) => { pages.push(p); }, onFailure: (f) => failures.push(f),
    });
    return { pages, failures, result };
}

test('crawl follows links inside the start folder, breadth first, up to maxPages', async () => {
    const fetchImpl = crawlee();
    const { pages, failures, result } = await run({ startUrls: ['https://crawlee.dev/js/docs/introduction'], maxPages: 3, maxConcurrency: 1, chunkByHeading: true }, fetchImpl);
    assert.deepEqual(pages.map((p) => p.url), [
        'https://crawlee.dev/js/docs/introduction',
        'https://crawlee.dev/js/docs/introduction/setting-up',
        'https://crawlee.dev/js/docs/introduction/first-crawler',
    ]);
    assert.equal(result.saved, 3);
    assert.ok(result.queued >= 7, 'the other introduction pages stay in the queue');
    const [start, child] = pages;
    assert.equal(start.depth, 0);
    assert.equal(child.depth, 1);
    assert.equal(child.referrerUrl, 'https://crawlee.dev/js/docs/introduction');
    assert.ok(child.markdown.startsWith('# Setting up'));
    assert.ok(Array.isArray(child.chunks) && child.chunks.length > 0);
    assert.equal(typeof child.text, 'string');
    assert.equal(child.html, undefined);
    assert.equal(failures.length, 0);
    // Versioned docs (/js/docs/3.18/introduction) and GitHub are outside the start folder: never requested.
    assert.ok(!fetchImpl.calls.some((u) => /3\.18|github/.test(u)));
});

test('maxDepth 0 saves only the start page; list mode does not follow links', async () => {
    for (const extra of [{ maxDepth: 0 }, { crawlMode: 'list' }]) {
        const { pages } = await run({ startUrls: ['https://crawlee.dev/js/docs/introduction'], ...extra }, crawlee());
        assert.equal(pages.length, 1);
    }
});

test('missing pages, robots.txt blocks, non-HTML files and JavaScript shells are failures, not pages', async () => {
    const fetchImpl = fetchFromFixtures({
        'https://www.google.com/robots.txt': fixture('robots_google'),
        'https://excalidraw.com/': fixture('excalidraw'),
        'https://ex.com/file': { statusCode: 200, headers: { 'content-type': 'application/pdf' }, buffer: Buffer.from('%PDF-1.4') },
    });
    const { pages, failures } = await run({ crawlMode: 'list', startUrls: ['https://www.google.com/search?q=x', 'https://excalidraw.com/', 'https://ex.com/file', 'https://ex.com/missing'] }, fetchImpl);
    assert.equal(pages.length, 0);
    const byUrl = Object.fromEntries(failures.map((f) => [f.url, f.error]));
    assert.match(byUrl['https://www.google.com/search?q=x'], /robots\.txt/);
    assert.ok(!fetchImpl.calls.includes('https://www.google.com/search?q=x'), 'a disallowed page is never requested');
    assert.match(byUrl['https://excalidraw.com/'], /JavaScript/);
    assert.match(byUrl['https://ex.com/file'], /Not an HTML page \(application\/pdf\)/);
    assert.equal(byUrl['https://ex.com/missing'], 'HTTP 404');
});

test('a redirect to a page already saved is skipped', async () => {
    const fetchImpl = fetchFromFixtures({
        'https://crawlee.dev/js/docs/introduction': fixture('crawlee_intro'),
        'https://crawlee.dev/old-intro': { redirectTo: 'https://crawlee.dev/js/docs/introduction' },
    });
    const { pages } = await run({ crawlMode: 'list', maxConcurrency: 1, startUrls: ['https://crawlee.dev/js/docs/introduction', 'https://crawlee.dev/old-intro'] }, fetchImpl);
    assert.equal(pages.length, 1);
});

test('onPage can stop the crawl (charge limit)', async () => {
    const pages = [];
    await crawl(normalizeInput({ startUrls: ['https://crawlee.dev/js/docs/introduction'], maxConcurrency: 1 }), {
        fetchImpl: crawlee(), sleep, onPage: (p) => { pages.push(p); return { stop: true }; },
    });
    assert.equal(pages.length, 1);
});

test('state survives a migration: the queue resumes without repeating saved pages', async () => {
    const state = newState();
    const first = [];
    await crawl(normalizeInput({ startUrls: ['https://crawlee.dev/js/docs/introduction'], maxPages: 1 }), {
        fetchImpl: crawlee(), sleep, state, onPage: (p) => { first.push(p.url); },
    });
    const resumed = restoreState(JSON.parse(JSON.stringify(serializeState(state))));
    const second = [];
    await crawl(normalizeInput({ startUrls: ['https://crawlee.dev/js/docs/introduction'], maxPages: 3, maxConcurrency: 1 }), {
        fetchImpl: crawlee(), sleep, state: resumed, onPage: (p) => { second.push(p.url); },
    });
    assert.deepEqual(first, ['https://crawlee.dev/js/docs/introduction']);
    assert.deepEqual(second, ['https://crawlee.dev/js/docs/introduction/setting-up', 'https://crawlee.dev/js/docs/introduction/first-crawler']);
});

test('sitemap mode reads robots.txt Sitemap lines and applies the URL patterns', async () => {
    const xml = (body) => ({ statusCode: 200, headers: { 'content-type': 'application/xml' }, buffer: Buffer.from(body) });
    const fetchImpl = fetchFromFixtures({
        'https://crawlee.dev/robots.txt': { statusCode: 200, headers: { 'content-type': 'text/plain' }, buffer: Buffer.from('User-agent: *\nSitemap: https://crawlee.dev/sitemap.xml\n') },
        'https://crawlee.dev/sitemap.xml': xml('<?xml version="1.0"?><urlset><url><loc>https://crawlee.dev/js/docs/introduction/setting-up</loc></url><url><loc>https://crawlee.dev/blog/post</loc></url><url><loc>https://crawlee.dev/js/docs/introduction/first-crawler</loc></url><url><loc>https://crawlee.dev/img/a.png</loc></url></urlset>'),
        'https://crawlee.dev/js/docs/introduction/setting-up': fixture('crawlee_setting_up'),
        'https://crawlee.dev/js/docs/introduction/first-crawler': fixture('crawlee_first_crawler'),
    });
    const { pages, failures } = await run({ crawlMode: 'sitemap', startUrls: ['https://crawlee.dev/'], excludeUrlPatterns: ['**/blog/**'], maxConcurrency: 1 }, fetchImpl);
    assert.deepEqual(pages.map((p) => p.url), ['https://crawlee.dev/js/docs/introduction/setting-up', 'https://crawlee.dev/js/docs/introduction/first-crawler']);
    assert.equal(failures.length, 0);
    assert.ok(!fetchImpl.calls.includes('https://crawlee.dev/blog/post'));
});

test('HTTP 429 is retried after Retry-After, then the page is saved', async () => {
    let calls = 0;
    const waits = [];
    const page = fixture('crawlee_intro');
    const fetchImpl = async (url) => {
        if (url.endsWith('robots.txt')) return new Response('', { status: 404 });
        calls++;
        if (calls === 1) return new Response('slow down', { status: 429, headers: { 'retry-after': '7', 'content-type': 'text/plain' } });
        return new Response(page.buffer, { status: 200, headers: page.headers });
    };
    const pages = [];
    await crawl(normalizeInput({ crawlMode: 'list', startUrls: ['https://crawlee.dev/js/docs/introduction'] }), {
        fetchImpl, sleep: async (ms) => { waits.push(ms); }, onPage: (p) => { pages.push(p); },
    });
    assert.equal(pages.length, 1);
    assert.deepEqual(waits, [7000]);
});
