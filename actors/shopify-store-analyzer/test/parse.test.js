import assert from 'node:assert/strict';
import { test } from 'node:test';

import { detectApps } from '../src/apps.js';
import { isChallenge } from '../src/fetch.js';
import { hasShopifyMarkers, parseHome } from '../src/home.js';
import { CatalogStats, median } from '../src/products.js';
import { socialLinks } from '../src/socials.js';
import { fixture, gz } from './helpers.js';

test('parseHome reads theme, shop and locale from a Shopify home page', () => {
    const info = parseHome(gz('deathwish_home.html.gz'), 'https://www.deathwishcoffee.com/');
    assert.equal(info.isShopify, true);
    assert.equal(info.myshopifyDomain, 'deathwishcoffee.myshopify.com');
    assert.equal(info.theme.schemaName, 'Dawn');
    assert.equal(info.theme.version, '10.0.0');
    assert.equal(info.currency, 'USD');
    assert.equal(info.passwordProtected, false);
    assert.ok(info.title.includes('Death Wish'));
    assert.ok(!info.title.includes('&'), info.title);
});

test('parseHome handles a custom theme (allbirds)', () => {
    const info = parseHome(gz('allbirds_home.html.gz'), 'https://www.allbirds.com/');
    assert.equal(info.theme.schemaName, 'allbirds-theme');
    assert.equal(info.theme.themeStoreId, null);
    assert.equal(info.myshopifyDomain, 'weareallbirds.myshopify.com');
});

test('non-Shopify and bot-check pages', () => {
    assert.equal(hasShopifyMarkers(gz('stripe_home.html.gz')), false);
    assert.equal(isChallenge(gz('vercel_checkpoint.html.gz')), true);
    assert.equal(isChallenge(gz('deathwish_home.html.gz')), false);
});

test('detectApps finds the apps a Shopify store loads', () => {
    const names = detectApps(gz('deathwish_home.html.gz')).map((a) => a.name);
    for (const n of ['Klaviyo', 'Smile.io', 'Rebuy', 'Gorgias', 'Ordergroove']) assert.ok(names.includes(n), `${n} in ${names}`);
    assert.deepEqual(detectApps(''), []);
    assert.deepEqual(detectApps('<html>plain page</html>'), []);
});

test('socialLinks keeps the store profiles, not share links', () => {
    const s = socialLinks(gz('deathwish_home.html.gz'));
    assert.match(s.instagram, /^https:\/\/www\.instagram\.com\/deathwishcoffee/i);
    assert.match(s.facebook, /facebook\.com\//);
    const none = socialLinks('<a href="https://www.facebook.com/sharer/sharer.php?u=x">share</a><a href="https://twitter.com/intent/tweet">t</a>');
    assert.deepEqual(none, {});
});

test('CatalogStats summarises a real products.json page', () => {
    const { products } = JSON.parse(gz('deathwish_products_1.json.gz'));
    const now = Date.parse('2026-12-14T12:00:00Z');
    const stats = new CatalogStats({ now, newestCount: 3, origin: 'https://www.deathwishcoffee.com' });
    stats.add(products);
    const r = stats.result();
    assert.equal(r.productsScanned, products.length);
    assert.ok(r.vendorCount >= 1);
    assert.ok(r.priceMin > 0 && r.priceMin <= r.priceMedian && r.priceMedian <= r.priceMax);
    assert.equal(r.newestProducts.length, 3);
    assert.ok(r.newestProducts[0].url.startsWith('https://www.deathwishcoffee.com/products/'));
    assert.ok(r.newestProducts[0].publishedAt >= r.newestProducts[1].publishedAt);
    assert.ok(r.productsAddedLast30Days <= r.productsAddedLast90Days);
    assert.ok(r.productsAddedLast90Days <= r.productsScanned);
    assert.ok(r.inStockPercent >= 0 && r.inStockPercent <= 100);
    assert.equal(r.topVendors[0].name, 'Death Wish Coffee Company');
});

test('CatalogStats math on a small catalogue', () => {
    const now = Date.parse('2026-12-14T00:00:00Z');
    const stats = new CatalogStats({ now, newestCount: 1 });
    stats.add([
        { title: 'A', handle: 'a', vendor: 'V1', product_type: 'Mug', tags: ['x', 'y'], published_at: '2026-12-10T00:00:00Z', variants: [{ price: '10.00', compare_at_price: '12.00', available: true }, { price: '8.00' }] },
        { title: 'B', handle: 'b', vendor: 'V2', product_type: 'Mug', tags: 'x', published_at: '2026-10-01T00:00:00Z', variants: [{ price: '20', available: false }] },
        { title: 'C', handle: 'c', vendor: 'V1', product_type: '', published_at: '2025-01-01T00:00:00Z', variants: [{ price: '30.5', available: true }] },
    ]);
    const r = stats.result();
    assert.equal(r.priceMin, 8);
    assert.equal(r.priceMax, 30.5);
    assert.equal(r.priceMedian, 20);
    assert.equal(r.onSalePercent, 33.3);
    assert.equal(r.inStockPercent, 66.7);
    assert.equal(r.productsAddedLast30Days, 1);
    assert.equal(r.productsAddedLast90Days, 2);
    assert.deepEqual(r.topVendors[0], { name: 'V1', count: 2 });
    assert.deepEqual(r.topProductTypes, [{ name: 'Mug', count: 2 }]);
    assert.deepEqual(r.topTags[0], { name: 'x', count: 2 });
    assert.equal(r.newestProducts[0].title, 'A');
    assert.equal(stats.pastRecentWindow(), true);
    assert.equal(median([1, 2, 3, 4]), 2.5);
    assert.equal(median([]), null);
    assert.ok(fixture('deathwish_meta.json').length > 100);
});
