import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authorityScore, buildItem, rankScore, tierOf, topPercent } from '../src/score.js';

const TOTAL = 145_600_000;

test('rankScore follows the squared-log curve', () => {
    assert.equal(rankScore(1, TOTAL), 100);
    assert.equal(rankScore(100, TOTAL), 94);
    assert.equal(rankScore(10_000, TOTAL), 76);
    assert.equal(rankScore(1_000_000, TOTAL), 46);
    assert.equal(rankScore(10_000_000, TOTAL), 26);
    assert.equal(rankScore(TOTAL, TOTAL), 1);
    assert.equal(rankScore(null, TOTAL), 0);
});

test('authorityScore averages the centrality and PageRank scores', () => {
    assert.equal(authorityScore(1, 1, TOTAL), 100);
    assert.equal(authorityScore(100, 10_000, TOTAL), 85);
    assert.equal(authorityScore(100, null, TOTAL), 94);
});

test('scores never increase as the rank gets worse', () => {
    let last = 101;
    for (let r = 1; r < TOTAL; r *= 3) {
        const s = rankScore(r, TOTAL);
        assert.ok(s <= last);
        last = s;
    }
});

test('tier and topPercent', () => {
    assert.equal(tierOf(500), 'Top 1K');
    assert.equal(tierOf(2_000_000), 'Top 10M');
    assert.equal(tierOf(50_000_000), 'Below top 10M');
    assert.equal(topPercent(14_560_000, TOTAL), 10);
    assert.equal(topPercent(1456, TOTAL), 0.001);
});

test('buildItem maps an index record to a result row', () => {
    const rec = { domain: 'apify.com', hcPos: 20000, hcVal: 1.9e7, prPos: 15000, prVal: 1.2e-6, hosts: 40, refDomains: 12345 };
    const meta = { totalDomainsInGraph: TOTAL, release: 'cc-main-2026-sep-oct-nov' };
    const item = buildItem({ domain: 'apify.com', input: 'https://apify.com' }, rec, meta, { createdOn: '2026-12-10', ranks: new Map([['apify.com', 9000]]) });
    assert.equal(item.authorityScore, authorityScore(20000, 15000, TOTAL));
    assert.equal(item.referringDomains, 12345);
    assert.equal(item.trancoRank, 9000);
    assert.equal(item.tier, 'Top 100K');
    const noTranco = buildItem({ domain: 'apify.com', input: 'apify.com' }, rec, meta, null);
    assert.equal('trancoRank' in noTranco, false);
});
