import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feedUrl, parseFeed } from '../src/feed.js';
import { lookupUrl, parseLookup, toDetails } from '../src/lookup.js';
import { fixtureText } from './helpers.js';

test('feed URL', () => {
    assert.equal(feedUrl('ar', 'top-paid', 25), 'https://rss.marketingtools.apple.com/api/v2/ar/apps/top-paid/25/apps.json');
});

test('parses the US top free feed into 100 ranked entries', () => {
    const f = parseFeed(fixtureText('feed_us_top_free_100.json'));
    assert.equal(f.entries.length, 100);
    assert.match(f.updatedAt, /^\d{4}-\d\d-\d\dT/);
    assert.ok(f.title);
    const first = f.entries[0];
    assert.equal(first.rank, 1);
    assert.match(first.appId, /^\d+$/);
    assert.ok(first.name && first.developer);
    assert.match(first.url, /^https:\/\/apps\.apple\.com\/us\/app\//);
    assert.equal(f.entries[99].rank, 100);
    assert.equal(new Set(f.entries.map((e) => e.appId)).size, 100);
});

test('rejects non-JSON and odd answers', () => {
    assert.throws(() => parseFeed('<html>'), /did not answer JSON/);
    assert.throws(() => parseFeed('{"x":1}'), /Unexpected answer/);
});

test('lookup URL and details from the real Lookup answer', () => {
    assert.equal(lookupUrl(['1', '2'], 'de'), 'https://itunes.apple.com/lookup?id=1%2C2&country=de');
    const feed = parseFeed(fixtureText('feed_de_top_paid_25.json'));
    const map = parseLookup(fixtureText('lookup_de_top_paid_25.json'));
    assert.equal(map.size, 25);
    const d = toDetails(map.get(feed.entries[0].appId));
    assert.equal(d.currency, 'EUR');
    assert.ok(d.price > 0, 'a top paid app has a price');
    assert.ok(d.primaryGenre);
    assert.ok(Array.isArray(d.genres));
    assert.equal(typeof d.ratingCount, 'number');
    assert.deepEqual(Object.values(toDetails(null)).filter((v) => v !== null && !Array.isArray(v)), []);
});
