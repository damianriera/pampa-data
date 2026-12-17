import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enrichCompany, NoDataError } from '../src/enrich.js';
import { normalizeInput } from '../src/input.js';
import { parseFacts } from '../src/wikidata.js';
import { fakeFetch, fixture, html, json } from './helpers.js';

const opts = normalizeInput({ domains: ['stripe.com'] });
const facts = new Map(json('wikidata_facts.json').results.bindings.map(parseFacts).map((f) => [f.wikidataId, f]));
const wikidata = new Map([['stripe.com', facts.get('Q7624104')], ['apple.com', facts.get('Q312')]]);
const dnsImpl = async () => ({ mxHosts: ['aspmx.l.google.com'], emailProvider: 'Google Workspace', dnsTools: ['Atlassian'] });
const stripe = { input: 'stripe.com', url: 'https://stripe.com/', domain: 'stripe.com', hostname: 'stripe.com' };

test('stripe.com: website, DNS, Tranco and Wikidata merged into one row (saved real pages)', async () => {
    const fetchImpl = fakeFetch({
        'https://stripe.com/': { body: html('stripe_home'), headers: { server: 'nginx' } },
        'https://stripe.com/contact': { body: html('stripe_contact') },
        'https://stripe.com/robots.txt': { body: fixture('stripe_robots.txt'), type: 'text/plain' },
    });
    const item = await enrichCompany(stripe, opts, {
        fetchImpl, dnsImpl, wikidata, ranks: new Map([['stripe.com', 230]]), trancoList: { createdOn: '2026-12-16' },
    });
    assert.equal(item.domain, 'stripe.com');
    assert.equal(item.companyName, 'Stripe');
    assert.ok(item.description.length > 20);
    assert.equal(item.country, 'US'); // Wikidata's headquarters country wins over a local office address
    assert.equal(item.countrySource, 'wikidata');
    assert.equal(item.foundedYear, 2010);
    assert.ok(item.industries.includes('financial services'));
    assert.equal(item.email, 'sales@stripe.com');
    assert.equal(item.linkedin, 'https://www.linkedin.com/company/stripe');
    assert.equal(item.github, 'https://github.com/stripe');
    assert.match(item.logo, /^https:\/\//);
    assert.match(item.favicon, /^https:\/\//);
    assert.equal(item.emailProvider, 'Google Workspace');
    assert.deepEqual(item.saasTools, ['Atlassian']);
    assert.equal(item.webServer, 'Nginx');
    assert.equal(item.trancoRank, 230);
    assert.equal(item.popularityTier, 'Top 1K');
    assert.equal(item.wikidataId, 'Q7624104');
    assert.equal(item.websiteError, null);
    assert.equal(item.language, 'en-US');
});

test('a bot-protected website still gives a row when Wikidata knows the company', async () => {
    const target = { input: 'apple.com', url: 'https://apple.com/', domain: 'apple.com', hostname: 'apple.com' };
    const fetchImpl = fakeFetch({ 'https://apple.com/': { body: html('hornbach_challenge') } });
    const item = await enrichCompany(target, opts, { fetchImpl, dnsImpl, wikidata, ranks: new Map() });
    assert.equal(item.companyName, 'Apple Inc.');
    assert.equal(item.stockTicker, 'AAPL');
    assert.equal(item.city, 'Cupertino');
    assert.equal(item.popularityTier, 'Not in top 1M');
    assert.match(item.websiteError, /bot protection/);
    assert.deepEqual(item.pagesVisited, []);
});

test('no website and no Wikidata facts: NoDataError (not charged)', async () => {
    const target = { input: 'x.com', url: 'https://unknown-company.example.com/', domain: 'example.com', hostname: 'unknown-company.example.com' };
    await assert.rejects(enrichCompany(target, opts, { fetchImpl: fakeFetch({}), dnsImpl, wikidata, retryDelayMs: 1 }), NoDataError);
});

test('options switch off DNS and technologies', async () => {
    const lean = normalizeInput({ domains: ['stripe.com'], includeDns: false, includeTechStack: false, maxPagesPerSite: 1 });
    const fetchImpl = fakeFetch({ 'https://stripe.com/': { body: html('stripe_home') } });
    const item = await enrichCompany(stripe, lean, { fetchImpl, dnsImpl, wikidata: null, ranks: null });
    assert.equal('emailProvider' in item, false);
    assert.equal('technologies' in item, false);
    assert.equal('cms' in item, false);
    assert.equal(item.trancoRank, null);
    assert.equal(item.popularityTier, null);
    assert.equal(item.wikidataId, null);
    assert.deepEqual(item.pagesVisited, ['https://stripe.com/']);
});
