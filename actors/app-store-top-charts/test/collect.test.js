import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectChart } from '../src/collect.js';
import { toSnapshot } from '../src/history.js';
import { parseFeed } from '../src/feed.js';
import { normalizeInput } from '../src/input.js';
import { fakeClient, fixtureText } from './helpers.js';

const routes = {
    '/us/apps/top-free/': 'feed_us_top_free_100.json',
    '/de/apps/top-paid/': 'feed_de_top_paid_25.json',
    'country=us': 'lookup_us_top_free_100.json',
    'country=de': 'lookup_de_top_paid_25.json',
};
const usFeed = parseFeed(fixtureText('feed_us_top_free_100.json'));
const ctx = (over = {}) => ({ feedClient: fakeClient(routes), lookupClient: fakeClient(routes), previous: null, scrapedAt: '2026-12-15T00:00:00.000Z', ...over });

test('full US top free chart with details in one lookup call', async () => {
    const lookups = [];
    const r = await collectChart({ country: 'us', chart: 'top-free' }, normalizeInput({}), ctx({ lookupClient: fakeClient(routes, lookups) }));
    assert.equal(r.rows.length, 100);
    assert.equal(lookups.length, 1);
    const row = r.rows[0];
    assert.equal(row.rank, 1);
    assert.equal(row.country, 'us');
    assert.equal(row.chart, 'top-free');
    assert.equal(row.chartTitle, 'Top free apps');
    assert.equal(row.price, 0);
    assert.equal(row.currency, 'USD');
    assert.ok(row.primaryGenre);
    assert.equal(row.isNewEntry, null);
    assert.equal(row.scrapedAt, '2026-12-15T00:00:00.000Z');
    assert.ok(row.chartUpdatedAt);
    assert.deepEqual(r.missingDetails, []);
});

test('maxRank and no details: no lookup calls, no detail fields', async () => {
    const lookups = [];
    const input = normalizeInput({ maxRank: 10, includeAppDetails: false, compareWithPreviousRun: false });
    const r = await collectChart({ country: 'us', chart: 'top-free' }, input, ctx({ lookupClient: fakeClient(routes, lookups) }));
    assert.equal(r.rows.length, 10);
    assert.equal(lookups.length, 0);
    assert.equal('rating' in r.rows[0], false);
    assert.equal('rankChange' in r.rows[0], false);
});

test('rank changes against a previous snapshot', async () => {
    const shuffled = [...usFeed.entries].reverse().map((e, i) => ({ ...e, rank: i + 1 }));
    const previous = toSnapshot(shuffled.slice(0, 99), '2026-12-14T00:00:00.000Z');
    const r = await collectChart({ country: 'us', chart: 'top-free' }, normalizeInput({}), ctx({ previous }));
    assert.equal(r.rows[0].previousRank, null);
    assert.equal(r.rows[0].isNewEntry, true, 'the #1 app was rank 100 and outside the 99 stored ranks');
    assert.equal(r.rows[99].previousRank, 1);
    assert.equal(r.rows[99].rankChange, -99);
    assert.deepEqual(r.droppedOut, []);
});

test('tracked apps: only their rows, others reported as not ranked', async () => {
    const target = usFeed.entries[4].appId;
    const lookups = [];
    const input = normalizeInput({ apps: [target, '123456789'] });
    const r = await collectChart({ country: 'us', chart: 'top-free' }, input, ctx({ lookupClient: fakeClient(routes, lookups) }));
    assert.deepEqual(r.rows.map((x) => [x.appId, x.rank]), [[target, 5]]);
    assert.deepEqual(r.notRanked, ['123456789']);
    assert.match(lookups[0], new RegExp(`id=${target}&`));
    assert.equal(r.entries.length, 100, 'the whole chart is kept for the next comparison');
});

test('category filter keeps the overall rank and adds categoryRank', async () => {
    const input = normalizeInput({ categories: ['Games'] });
    const r = await collectChart({ country: 'us', chart: 'top-free' }, input, ctx());
    assert.ok(r.rows.length > 0 && r.rows.length < 100);
    r.rows.forEach((row, i) => {
        assert.equal(row.categoryRank, i + 1);
        assert.ok(row.primaryGenre === 'Games' || row.genres.includes('Games'));
    });
    assert.ok(r.rows[0].rank >= 1);
});

test('apps missing from the lookup keep chart data with empty details', async () => {
    const lookup = fakeClient({ lookup: { status: 200, body: '{"resultCount":0,"results":[]}' } });
    const r = await collectChart({ country: 'de', chart: 'top-paid' }, normalizeInput({}), ctx({ lookupClient: lookup }));
    assert.equal(r.rows.length, 25);
    assert.equal(r.rows[0].rating, null);
    assert.equal(r.missingDetails.length, 25);
});

test('retries a 504 from the chart feed', async () => {
    let n = 0;
    const feedClient = fakeClient({ '/apps/': () => (++n < 3 ? { status: 504 } : 'feed_de_top_paid_25.json') });
    const r = await collectChart({ country: 'de', chart: 'top-paid' }, normalizeInput({ includeAppDetails: false }), ctx({ feedClient }));
    assert.equal(r.rows.length, 25);
    assert.equal(n, 3);
});

test('a 404 country fails without retries', async () => {
    const calls = [];
    const feedClient = fakeClient({ '/apps/': { status: 404 } }, calls);
    await assert.rejects(collectChart({ country: 'zz', chart: 'top-free' }, normalizeInput({}), ctx({ feedClient })), /HTTP 404/);
    assert.equal(calls.length, 1);
});
