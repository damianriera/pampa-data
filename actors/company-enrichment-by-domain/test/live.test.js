// Live checks against the real sources. Run with `npm run test:live` (LIVE=1).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lookupDns } from '../src/dns.js';
import { enrichCompany } from '../src/enrich.js';
import { normalizeInput } from '../src/input.js';
import { downloadRanks, getLatestList } from '../src/tranco.js';
import { WikidataClient } from '../src/wikidata.js';

const live = { skip: process.env.LIVE !== '1' && 'set LIVE=1 to run' };

test('Wikidata: Stripe and Shopify are found with facts', live, async () => {
    const facts = await new WikidataClient().lookup(['stripe.com', 'shopify.com']);
    assert.equal(facts.get('stripe.com')?.wikidataId, 'Q7624104');
    assert.equal(facts.get('shopify.com')?.stockTicker, 'SHOP');
});

test('Tranco: stripe.com is in the latest top 1M', live, async () => {
    const list = await getLatestList();
    const ranks = await downloadRanks(list.downloadUrl, new Set(['stripe.com']));
    assert.ok(ranks.get('stripe.com') > 0 && ranks.get('stripe.com') < 5000);
});

test('DNS: stripe.com uses Google Workspace', live, async () => {
    assert.equal((await lookupDns('stripe.com')).emailProvider, 'Google Workspace');
});

test('a full row for lemonade.com', live, async () => {
    const opts = normalizeInput({ domains: ['lemonade.com'] });
    const facts = await new WikidataClient().lookup(['lemonade.com']);
    const item = await enrichCompany(opts.targets[0], opts, { wikidata: facts });
    assert.equal(item.domain, 'lemonade.com');
    assert.ok(item.companyName);
    assert.ok(item.linkedin?.includes('linkedin.com/company/'));
    assert.equal(item.stockTicker, 'LMND');
});
