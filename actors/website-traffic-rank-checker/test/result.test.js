import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { shardKey } from '../src/crux.js';
import { lookupInShard, openIndexReader } from '../src/index-store.js';
import { buildItem, hasData, trendOf } from '../src/result.js';

const dir = fileURLToPath(new URL('./fixtures/', import.meta.url));
const meta = JSON.parse(readFileSync(`${dir}META.json`, 'utf8'));
const reader = openIndexReader({ dir });
const lookup = async (d) => lookupInShard(await reader.getShard(shardKey(d)), new Set([d])).get(d) ?? null;
const opts = (o = {}) => ({ historyMonths: 12, countries: [], allCountries: false, includeOrigins: true, ...o });
const target = (domain) => ({ input: domain, domain });

test('trendOf compares bucket codes', () => {
    assert.equal(trendOf(7, 5), 'up');
    assert.equal(trendOf(3, 4), 'down');
    assert.equal(trendOf(2, 2), 'stable');
    assert.equal(trendOf(0, 6), 'new');
    assert.equal(trendOf(6, 0), 'dropped');
    assert.equal(trendOf(0, 0), null);
});

test('apify.com: growing site with history, countries and visits estimate', async () => {
    const item = buildItem(target('apify.com'), await lookup('apify.com'), meta, opts({ historyMonths: 54, countries: ['cz', 'us', 'xx'] }), {
        createdOn: '2026-12-15',
        ranks: new Map([['apify.com', 52000]]),
    });
    assert.equal(item.rank, 'Top 100K');
    assert.equal(item.rankBucket, 100000);
    assert.equal(item.estimatedMonthlyVisits, '500K-1M');
    assert.equal(item.trend, 'up');
    assert.equal(item.rankBucketMonthsAgo, 1000000);
    assert.equal(item.peakRankBucket, 100000);
    assert.equal(item.peakMonth, '2026-11');
    assert.equal(item.history.length, 54);
    assert.equal(item.history[0].month, '2026-11');
    assert.equal(item.history.at(-1).month, '2022-06');
    assert.equal(item.monthsInTop1M, 54);
    assert.deepEqual(item.countryRanks.map((c) => [c.country, c.rankBucket]), [['cz', 50000], ['us', 100000], ['xx', null]]);
    assert.equal(item.countryRanks[0].countryName, 'Czechia');
    assert.ok(item.countriesRanked > 50);
    assert.equal(item.bestCountryRankBucket, 50000);
    assert.equal(item.bestCountry, 'de');
    assert.equal(item.trancoRank, 52000);
    assert.equal(item.month, '2026-11');
    assert.ok(hasData(item));
});

test('allCountries lists every ranked country, best first', async () => {
    const item = buildItem(target('mercadolibre.com.ar'), await lookup('mercadolibre.com.ar'), meta, opts({ allCountries: true }), null);
    assert.equal(item.countryRanks.length, item.countriesRanked);
    assert.equal(item.countryRanks[0].rankBucket, 1000);
    assert.equal(item.bestCountry, 'ar');
    assert.ok(item.countryRanks.some((c) => c.country === 'ar' && c.rank === 'Top 1K'));
    assert.equal(item.trend, 'stable');
    assert.equal(item.history.length, 12);
    assert.equal(item.trancoRank, undefined);
    assert.equal(item.topOrigins[0].rank, 'Top 1K');
});

test('history window of 1 month has no start bucket; origins can be left out', async () => {
    const item = buildItem(target('github.com'), await lookup('github.com'), meta, opts({ historyMonths: 1, includeOrigins: false }), null);
    assert.equal(item.history.length, 1);
    assert.equal('rankBucketMonthsAgo' in item, false);
    assert.equal('topOrigins' in item, false);
    assert.equal('countryRanks' in item, false);
    assert.equal(item.estimatedMonthlyVisits, '50M+');
});

test('unknown domain has no data and is not charged', () => {
    const item = buildItem(target('zzzz-nothing.example'), null, meta, opts(), { createdOn: '2026-12-15', ranks: new Map() });
    assert.equal(item.rank, 'Below top 1M');
    assert.equal(item.trend, null);
    assert.equal(hasData(item), false);
});
