import assert from 'node:assert/strict';
import { test } from 'node:test';

import { factsQuery, latestEmployees, matchQuery, parseFacts, pickMatches, siteVariants, WikidataClient } from '../src/wikidata.js';
import { json } from './helpers.js';

const DOMAINS = ['stripe.com', 'apple.com', 'shopify.com', 'otto.de', 'lemonade.com', 'hubspot.com', 'pampa-data-nonexistent.com'];

test('siteVariants covers http/https, www and the trailing slash', () => {
    const v = siteVariants('stripe.com');
    assert.equal(v.length, 8);
    assert.ok(v.includes('https://stripe.com/') && v.includes('http://www.stripe.com'));
    assert.match(matchQuery(['stripe.com']), /<https:\/\/www\.stripe\.com\/>/);
    assert.match(factsQuery(['Q312']), /wd:Q312/);
});

test('pickMatches prefers the company over products that share the website (saved real response)', () => {
    const picks = pickMatches(json('wikidata_match.json').results.bindings, DOMAINS);
    assert.equal(picks.get('apple.com').qid, 'Q312'); // not the iTunes Remote app or a podcast on apple.com
    assert.equal(picks.get('stripe.com').qid, 'Q7624104');
    assert.equal(picks.get('hubspot.com').qid, 'Q5926631');
    assert.equal(picks.has('pampa-data-nonexistent.com'), false);
});

test('parseFacts reads founding year, country, industries, latest employees and tickers', () => {
    const rows = json('wikidata_facts.json').results.bindings.map(parseFacts);
    const apple = rows.find((r) => r.wikidataId === 'Q312');
    assert.equal(apple.foundedYear, 1976);
    assert.equal(apple.country, 'US');
    assert.equal(apple.headquarters, 'Cupertino');
    assert.equal(apple.stockTicker, 'AAPL');
    assert.ok(apple.stockListings.some((l) => l.exchange === 'Nasdaq'));
    assert.ok(apple.employees > 100000);
    assert.match(apple.employeesDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(apple.wikipediaUrl, 'https://en.wikipedia.org/wiki/Apple_Inc.');
    const stripe = rows.find((r) => r.wikidataId === 'Q7624104');
    assert.equal(stripe.stockTicker, null);
    assert.deepEqual(stripe.stockListings, []);
    assert.ok(stripe.industries.includes('financial services'));
});

test('latestEmployees picks the newest dated value', () => {
    assert.deepEqual(latestEmployees(['8000@2022-01-01T00:00:00Z', '2500@2020-01-01T00:00:00Z']), { employees: 8000, employeesDate: '2022-01-01' });
    assert.deepEqual(latestEmployees(['50@', '70@']), { employees: 70, employeesDate: null });
    assert.deepEqual(latestEmployees([]), { employees: null, employeesDate: null });
});

test('WikidataClient.lookup retries a 429 and maps domains to facts', async () => {
    const answers = [
        new Response('slow down', { status: 429, headers: { 'retry-after': '1' } }),
        Response.json(json('wikidata_match.json')),
        Response.json(json('wikidata_facts.json')),
    ];
    const sleeps = [];
    const client = new WikidataClient({ fetchImpl: async () => answers.shift(), sleepImpl: async (ms) => sleeps.push(ms) });
    const facts = await client.lookup(DOMAINS);
    assert.deepEqual(sleeps, [1000]);
    assert.equal(facts.get('apple.com').stockTicker, 'AAPL');
    assert.equal(facts.get('lemonade.com').stockTicker, 'LMND');
    assert.equal(facts.has('otto.de'), false);
});
