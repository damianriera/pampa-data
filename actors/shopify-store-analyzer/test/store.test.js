import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FetchError } from '../src/fetch.js';
import { NoStoreDataError, NotShopifyError, PAGE_SIZE, analyzeStore, extraProductBlocks, parseMeta } from '../src/store.js';
import { fakeFetch, fixture, gz } from './helpers.js';

const O = 'https://www.deathwishcoffee.com';
const opts = { maxProductsPerStore: 1000, newestProductsCount: 5, includeApps: true, respectRobotsTxt: true };
const target = { input: 'deathwishcoffee.com', origin: O, hostname: 'www.deathwishcoffee.com' };
const json = (body) => ({ body: typeof body === 'string' ? body : JSON.stringify(body), type: 'application/json; charset=utf-8' });
const fast = { retryDelayMs: 1, pageDelayMs: 0, now: Date.parse('2026-12-14T12:00:00Z') };

function shopRoutes() {
    return {
        [`${O}/`]: { body: gz('deathwish_home.html.gz') },
        [`${O}/robots.txt`]: { body: fixture('deathwish_robots.txt'), type: 'text/plain' },
        [`${O}/meta.json`]: json(fixture('deathwish_meta.json').toString()),
        [`${O}/products.json?limit=${PAGE_SIZE}`]: json(gz('deathwish_products_1.json.gz')),
    };
}

test('parseMeta keeps store-level fields and rejects other JSON', () => {
    const m = parseMeta(JSON.parse(fixture('deathwish_meta.json')));
    assert.equal(m.name, 'Death Wish Coffee');
    assert.equal(m.country, 'US');
    assert.equal(m.myshopifyDomain, 'deathwishcoffee.myshopify.com');
    assert.ok(m.shipsToCountries.length >= 1);
    assert.equal(parseMeta({ hello: 'world' }), null);
    assert.equal(parseMeta([1, 2]), null);
});

test('analyzeStore builds one row from home page, meta.json and products.json', async () => {
    const f = fakeFetch(shopRoutes());
    const item = await analyzeStore(target, opts, { fetchImpl: f, ...fast });
    assert.equal(item.isShopify, true);
    assert.equal(item.storeName, 'Death Wish Coffee');
    assert.equal(item.currency, 'USD');
    assert.equal(item.themeSchemaName, 'Dawn');
    assert.equal(item.productScanComplete, true);
    assert.equal(item.recentCountsComplete, true);
    assert.equal(item.productsScanned, JSON.parse(gz('deathwish_products_1.json.gz')).products.length);
    assert.ok(item.appNames.includes('Klaviyo'));
    assert.ok(item.instagram);
    assert.deepEqual(item.sources, { homePage: 'ok', metaJson: 'ok', productsJson: 'ok' });
    // Fewer than 250 products on page 1: no second page is requested.
    assert.equal(f.calls.filter((u) => u.includes('page=2')).length, 0);
});

test('analyzeStore pages through products.json and stops at the cap', async () => {
    const one = (i) => ({ id: i, title: `P${i}`, handle: `p${i}`, vendor: 'V', product_type: 'T', published_at: '2026-01-01T00:00:00Z', variants: [{ price: '5.00', available: true }] });
    const page = (n) => json({ products: Array.from({ length: PAGE_SIZE }, (_, i) => one(n * 1000 + i)) });
    const routes = { ...shopRoutes(), [`${O}/products.json?limit=${PAGE_SIZE}`]: page(1), [`${O}/products.json?limit=${PAGE_SIZE}&page=2`]: page(2), [`${O}/products.json?limit=${PAGE_SIZE}&page=3`]: page(3) };
    const item = await analyzeStore(target, { ...opts, maxProductsPerStore: 600 }, { fetchImpl: fakeFetch(routes), ...fast });
    assert.equal(item.productsScanned, 600);
    assert.equal(item.productScanComplete, false);
    assert.equal(item.recentCountsComplete, true);
});

test('analyzeStore works without meta.json (turned off by the store)', async () => {
    const routes = shopRoutes();
    delete routes[`${O}/meta.json`];
    const item = await analyzeStore(target, opts, { fetchImpl: fakeFetch(routes), ...fast });
    assert.ok(item.storeName);
    assert.equal(item.myshopifyDomain, 'deathwishcoffee.myshopify.com');
    assert.equal(item.productCount, item.productsScanned);
    assert.equal(item.sources.metaJson, 'HTTP 404');
});

test('analyzeStore skips products when maxProductsPerStore is 0', async () => {
    const f = fakeFetch(shopRoutes());
    const item = await analyzeStore(target, { ...opts, maxProductsPerStore: 0 }, { fetchImpl: f, ...fast });
    assert.equal(item.productsScanned, 0);
    assert.equal(item.sources.productsJson, 'skipped');
    assert.equal(f.calls.some((u) => u.includes('products.json')), false);
});

test('analyzeStore respects robots.txt', async () => {
    const routes = { ...shopRoutes(), [`${O}/robots.txt`]: { body: 'User-agent: *\nDisallow: /products.json\n', type: 'text/plain' } };
    const f = fakeFetch(routes);
    const item = await analyzeStore(target, opts, { fetchImpl: f, ...fast });
    assert.equal(f.calls.some((u) => u.includes('products.json')), false);
    assert.equal(item.productsScanned, 0);
});

test('analyzeStore reports non-Shopify sites and bot checks', async () => {
    const S = 'https://stripe.com';
    const notShop = fakeFetch({ [`${S}/`]: { body: gz('stripe_home.html.gz') } });
    await assert.rejects(analyzeStore({ input: 'stripe.com', origin: S }, opts, { fetchImpl: notShop, ...fast }), NotShopifyError);

    const B = 'https://bombas.com';
    const blocked = { body: gz('vercel_checkpoint.html.gz'), status: 429 };
    const bot = fakeFetch({ [`${B}/`]: blocked, [`${B}/meta.json`]: blocked, [`${B}/products.json?limit=${PAGE_SIZE}`]: blocked });
    await assert.rejects(analyzeStore({ input: 'bombas.com', origin: B }, opts, { fetchImpl: bot, ...fast }), (err) => err instanceof FetchError && /bot check/.test(err.message));
    // A bot check is not retried.
    assert.equal(bot.calls.filter((u) => u === `${B}/`).length, 1);
});

test('analyzeStore does not charge headless Shopify storefronts without store data', async () => {
    const H = 'https://ruggable.com';
    const f = fakeFetch({ [`${H}/`]: { body: '<html><script>window.Shopify = {};</script><img src="https://cdn.shopify.com/s/files/1/x.jpg"></html>' } });
    await assert.rejects(analyzeStore({ input: 'ruggable.com', origin: H }, { ...opts, maxProductsPerStore: 0 }, { fetchImpl: f, ...fast }), NoStoreDataError);
    // Even with products turned off, page 1 is asked once to tell a headless store from a classic one.
    assert.equal(f.calls.filter((u) => u.includes('products.json')).length, 1);
});

test('a robots.txt rule against "page=1" duplicates does not hide the catalogue', async () => {
    const routes = { ...shopRoutes(), [`${O}/robots.txt`]: { body: 'User-agent: *\nDisallow: *page=1$\n', type: 'text/plain' } };
    const item = await analyzeStore(target, opts, { fetchImpl: fakeFetch(routes), ...fast });
    assert.ok(item.productsScanned > 0);
    assert.equal(item.sources.productsJson, 'ok');
});

test('extra product blocks above the 1,000 included products', () => {
    assert.equal(extraProductBlocks(0), 0);
    assert.equal(extraProductBlocks(1000), 0);
    assert.equal(extraProductBlocks(1001), 1);
    assert.equal(extraProductBlocks(2000), 1);
    assert.equal(extraProductBlocks(10000), 9);
});
