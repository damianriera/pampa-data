import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAppList, parseDetails } from '../src/play.js';
import { htmlToText, toApp } from '../src/transform.js';
import { fixtureText } from './helpers.js';

const app = (name, opts = {}) => toApp(parseDetails(fixtureText(name)), { country: 'us', language: 'en', ...opts });

test('paid app with fixed version (Minecraft)', () => {
    const r = app('details_minecraft_us.html');
    assert.equal(r.appId, 'com.mojang.minecraftpe');
    assert.equal(r.url, 'https://play.google.com/store/apps/details?id=com.mojang.minecraftpe');
    assert.equal(r.developer, 'Mojang');
    assert.equal(r.developerId, '4772240228547998649');
    assert.equal(r.developerUrl, 'https://play.google.com/store/apps/dev?id=4772240228547998649');
    assert.equal(r.price, 6.99);
    assert.equal(r.currency, 'USD');
    assert.equal(r.formattedPrice, '$6.99');
    assert.equal(r.isFree, false);
    assert.equal(r.offersInAppPurchases, true);
    assert.equal(r.inAppPurchasePriceRange, '$0.99 - $49.99 per item');
    assert.equal(r.containsAds, false);
    assert.equal(r.version, '1.26.70.3');
    assert.equal(r.minimumAndroidVersion, '8.0');
    assert.equal(r.minimumSdk, 26);
    assert.equal(r.installs, '100,000,000+');
    assert.equal(r.minInstalls, 100000000);
    assert.ok(r.installsEstimate >= r.minInstalls);
    assert.ok(r.rating > 1 && r.rating <= 5);
    assert.ok(r.ratingCount > r.reviewCount);
    const histogramTotal = Object.values(r.ratingHistogram).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(histogramTotal - r.ratingCount) / r.ratingCount < 0.05);
    assert.equal(r.primaryGenre, 'Arcade');
    assert.equal(r.primaryGenreId, 'GAME_ARCADE');
    assert.equal(r.contentRating, 'Everyone 10+');
    assert.equal(r.releaseDate, '2011-08-16T06:17:21.000Z');
    assert.match(r.currentVersionReleaseDate, /^2026-12-02T/);
    assert.match(r.iconUrl, /^https:\/\/play-lh\.googleusercontent\.com\//);
    assert.match(r.videoUrl, /yt:movie/);
    assert.equal(r.screenshotUrls.length, 8);
    assert.match(r.description, /block building/);
    assert.ok(!/<br>|&quot;/.test(r.description));
    assert.ok(!('developerEmail' in r) && !('developerAddress' in r));
});

test('free app that varies with device (Spotify)', () => {
    const r = app('details_spotify_us.html', { includeDescription: false, includeScreenshots: false });
    assert.equal(r.name, 'Spotify: Music and Podcasts');
    assert.equal(r.price, 0);
    assert.equal(r.formattedPrice, 'Free');
    assert.equal(r.isFree, true);
    assert.equal(r.containsAds, true);
    assert.equal(r.version, 'Varies with device');
    assert.equal(r.minimumAndroidVersion, null);
    assert.equal(r.developer, 'Spotify AB');
    assert.equal(r.developerUrl, 'https://play.google.com/store/apps/developer?id=Spotify+AB');
    assert.equal(r.developerWebsite, 'https://www.spotify.com');
    assert.equal(r.chartBadge, '#1 top free music & audio');
    assert.equal(r.installs, '1,000,000,000+');
    assert.ok(!('description' in r) && !('screenshotUrls' in r));
});

test('local language and country (Wikipedia, es / AR)', () => {
    const r = app('details_wikipedia_ar_es.html', { country: 'ar', language: 'es' });
    assert.equal(r.appId, 'org.wikipedia');
    assert.equal(r.currency, 'ARS');
    assert.equal(r.isFree, true);
    assert.equal(r.country, 'ar');
    assert.ok(r.summary.length > 10);
});

test('app lists: developer by name, developer by number, category', () => {
    const dev = parseAppList(fixtureText('developer_spotify_ab.html'));
    assert.ok(dev.includes('com.spotify.music') && dev.length >= 5);
    const google = parseAppList(fixtureText('dev_google_numeric.html'));
    assert.ok(google.length >= 10 && google.every((id) => id.includes('.')));
    const cat = parseAppList(fixtureText('category_productivity.html'));
    assert.ok(cat.length >= 30);
    assert.equal(new Set(cat).size, cat.length);
});

test('details page without data fails clearly', () => {
    assert.throws(() => parseDetails('<html></html>'), /layout/);
});

test('htmlToText', () => {
    assert.equal(htmlToText('a<br>b &amp; c&#39;s <b>bold</b>'), "a\nb & c's bold");
    assert.equal(htmlToText(null), null);
});
