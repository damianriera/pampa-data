import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentStatus, failedChecks, failureReason, summarize, topPerformanceIssues } from '../src/summarize.js';
import { ALL, fixture } from './helpers.js';

test('example.com on mobile: scores, Core Web Vitals and failed checks', () => {
    const lhr = fixture('example-mobile.json');
    assert.equal(failureReason(lhr, ALL), null);
    const row = summarize(lhr, { url: 'https://example.com/', device: 'mobile', categories: ALL, topIssues: 5 });
    assert.equal(row.statusCode, 200);
    assert.deepEqual([row.performanceScore, row.accessibilityScore, row.bestPracticesScore, row.seoScore], [100, 96, 100, 80]);
    assert.equal(row.largestContentfulPaintMs, 930);
    assert.equal(row.cumulativeLayoutShift, 0);
    assert.equal(row.pageWeightKb, 2);
    assert.equal(row.requestCount, 2);
    assert.deepEqual(row.seoIssues, ['Document does not have a meta description', 'Links do not have descriptive text']);
    assert.deepEqual(row.accessibilityIssues, ['Document does not have a main landmark.']);
    assert.equal(row.topIssues[0].id, 'cache-insight');
    assert.equal(row.lighthouseVersion, '13.7.0');
    assert.equal(row.throttling, 'simulate');
});

test('bbc.com on mobile: biggest savings first', () => {
    const lhr = fixture('bbc-mobile.json');
    const issues = topPerformanceIssues(lhr, 5);
    assert.equal(issues.length, 5);
    assert.equal(issues[0].id, 'font-display-insight');
    assert.deepEqual(issues.slice(1, 3).map((x) => x.id), ['cache-insight', 'unused-javascript'], 'then download savings');
    for (let i = 1; i < issues.length; i++) {
        assert.ok(issues[i - 1].savingsMs >= issues[i].savingsMs, 'sorted by time saved');
    }
    assert.ok(issues.some((x) => x.id === 'unused-javascript' && x.savingsKb > 100));
    assert.deepEqual(topPerformanceIssues(lhr, 0), []);
    assert.ok(failedChecks(lhr, 'best-practices').includes('Uses third-party cookies'));
    const row = summarize(lhr, { url: 'https://www.bbc.com/', device: 'mobile', categories: ALL, topIssues: 3 });
    assert.equal(row.performanceScore, 39);
    assert.ok(row.totalBlockingTimeMs > 1000);
    assert.equal(row.topIssues.length, 3);
});

test('MDN on desktop: redirect is kept as finalUrl with the warning', () => {
    const lhr = fixture('mdn-desktop.json');
    const row = summarize(lhr, { url: 'https://developer.mozilla.org/', device: 'desktop', categories: ALL, topIssues: 5 });
    assert.equal(row.finalUrl, 'https://developer.mozilla.org/en-US/');
    assert.equal(row.device, 'desktop');
    assert.ok(row.performanceScore >= 50);
    assert.match(row.warnings[0], /redirected/);
});

test('only the requested categories are in the row', () => {
    const row = summarize(fixture('example-mobile.json'), { url: 'https://example.com/', device: 'mobile', categories: ['seo'], topIssues: 5 });
    assert.equal(row.seoScore, 80);
    assert.equal('performanceScore' in row, false);
    assert.equal('topIssues' in row, false);
    assert.equal('accessibilityIssues' in row, false);
});

test('HTTP errors and unreachable hosts are failures (not charged)', () => {
    const notFound = fixture('http-404.json');
    assert.equal(failureReason(notFound, ALL), 'HTTP 404');
    assert.equal(documentStatus(fixture("example-mobile.json")), 200);
    assert.match(failureReason(fixture('dns-error.json'), ALL), /^CHROME_INTERSTITIAL_ERROR: the page could not be opened/);
});
