import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NotShopifyError, analyzeStore } from '../src/store.js';

const opts = { maxProductsPerStore: 500, newestProductsCount: 5, includeApps: true, respectRobotsTxt: true };

test('live: allbirds.com store row', { skip: !process.env.LIVE }, async () => {
    const item = await analyzeStore({ input: 'allbirds.com', origin: 'https://allbirds.com' }, opts);
    assert.equal(item.isShopify, true);
    assert.equal(item.storeName, 'Allbirds');
    assert.equal(item.myshopifyDomain, 'weareallbirds.myshopify.com');
    assert.ok(item.productCount > 50);
    assert.ok(item.productsScanned > 50);
    assert.ok(item.priceMedian > 0);
    assert.ok(item.themeName);
    assert.ok(item.shipsToCountries.includes('US'));
});

test('live: stripe.com is not a Shopify store', { skip: !process.env.LIVE }, async () => {
    await assert.rejects(analyzeStore({ input: 'stripe.com', origin: 'https://stripe.com' }, opts), NotShopifyError);
});
