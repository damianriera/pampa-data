import assert from 'node:assert/strict';
import test from 'node:test';

import { checkBudgets, compareWithPrevious, historyKey, normalizeBudgets, snapshot } from '../src/checks.js';
import { InputError, normalizeInput } from '../src/input.js';
import { parseSitemap } from '../src/discover/sitemap.js';

const row = { url: 'https://a.com/', device: 'mobile', performanceScore: 72, seoScore: 100, largestContentfulPaintMs: 3100, cumulativeLayoutShift: 0.05, auditedAt: '2026-12-09T10:00:00.000Z' };

test('budgets: aliases, validation, min and max', () => {
    const b = normalizeBudgets({ performance: 80, lcp: 2500, cumulativeLayoutShift: 0.1, seoScore: 90 });
    assert.deepEqual(b, { performanceScore: 80, largestContentfulPaintMs: 2500, cumulativeLayoutShift: 0.1, seoScore: 90 });
    assert.throws(() => normalizeBudgets({ speed: 1 }), /unknown metric/);
    assert.throws(() => normalizeBudgets({ lcp: 'fast' }), /positive number/);
    assert.throws(() => normalizeBudgets([1]), /must be an object/);
    assert.deepEqual(normalizeBudgets(undefined), {});
    const r = checkBudgets(row, b);
    assert.equal(r.budgetPassed, false);
    assert.deepEqual(r.budgetFailures.map((f) => f.metric), ['performanceScore', 'largestContentfulPaintMs']);
    assert.equal(checkBudgets(row, { cumulativeLayoutShift: 0.1 }).budgetPassed, true);
});

test('comparison with the previous audit', () => {
    assert.deepEqual(compareWithPrevious(row, null), { previousAuditedAt: null, changes: null, regressed: false });
    const prev = snapshot({ ...row, performanceScore: 85, largestContentfulPaintMs: 2300, cumulativeLayoutShift: 0.04, auditedAt: '2026-12-08T10:00:00.000Z', topIssues: [] });
    assert.equal(prev.topIssues, undefined);
    const c = compareWithPrevious(row, prev);
    assert.equal(c.previousAuditedAt, '2026-12-08T10:00:00.000Z');
    assert.equal(c.changes.performanceScore, -13);
    assert.equal(c.changes.largestContentfulPaintMs, 800);
    assert.equal(c.changes.cumulativeLayoutShift, 0.01);
    assert.equal(c.regressed, true);
    // Small drop, LCP was already slow: not a regression.
    assert.equal(compareWithPrevious(row, { ...prev, performanceScore: 75, largestContentfulPaintMs: 3000 }).regressed, false);
    // LCP crosses 2.5 s even though the score barely moved.
    assert.equal(compareWithPrevious(row, { ...prev, performanceScore: 73 }).regressed, true);
    assert.notEqual(historyKey('https://a.com/', 'mobile'), historyKey('https://a.com/', 'desktop'));
    assert.match(historyKey('https://a.com/?q=1', 'mobile'), /^[a-z]+-[0-9a-f]{24}$/);
});

test('input: sitemaps alone are enough, filters and budgets validated', () => {
    const i = normalizeInput({ sitemaps: ['example.com', 'https://example.com/sitemap.xml'], maxPagesPerSite: 5, sitemapUrlFilter: '/blog/', budgets: { lcp: 2500 } });
    assert.deepEqual(i.urls, []);
    assert.deepEqual(i.sitemaps, ['https://example.com/', 'https://example.com/sitemap.xml']);
    assert.equal(i.maxPagesPerSite, 5);
    assert.ok(i.urlFilter.test('https://example.com/blog/post'));
    assert.deepEqual(i.budgets, { largestContentfulPaintMs: 2500 });
    assert.equal(i.compareWithPreviousRun, false);
    assert.equal(i.regressionThreshold, 10);
    assert.throws(() => normalizeInput({}), /sitemaps/);
    assert.throws(() => normalizeInput({ sitemaps: ['a.com'], sitemapUrlFilter: '(' }), InputError);
    assert.throws(() => normalizeInput({ urls: ['a.com'], budgets: { foo: 1 } }), InputError);
});

test('sitemap parser handles indexes and url sets', () => {
    assert.deepEqual(parseSitemap('<sitemapindex><sitemap><loc>https://a.com/s1.xml</loc></sitemap></sitemapindex>'), { type: 'index', locs: ['https://a.com/s1.xml'] });
    assert.deepEqual(parseSitemap('<urlset><url><loc>https://a.com/x?a=1&amp;b=2</loc></url></urlset>').locs, ['https://a.com/x?a=1&b=2']);
});
