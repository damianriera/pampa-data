import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractFromItem, linksOf, readDatasetLinks, valuesAt } from '../src/dataset.js';

// Shapes taken from real pampa-data dataset items (Favicon/Logo Extractor, App Store Scraper, RSS Feed Reader).
const favicon = { domain: 'stripe.com', logoUrl: 'https://stripe.com/img/v3/home/social.png', icons: [{ url: 'https://stripe.com/favicon.ico', sizes: '32x32' }, { url: 'https://stripe.com/apple-touch-icon.png' }] };
const app = { trackName: 'Notion', screenshotUrls: ['https://is1-ssl.mzstatic.com/a.png', 'https://is1-ssl.mzstatic.com/b.png'] };
const rss = { title: 'Episode 1', enclosure: { url: 'https://cdn.example.com/ep1.mp3', type: 'audio/mpeg' } };

test('valuesAt follows dotted paths through arrays', () => {
    assert.deepEqual(valuesAt(favicon, 'icons.url'), ['https://stripe.com/favicon.ico', 'https://stripe.com/apple-touch-icon.png']);
    assert.deepEqual(valuesAt(app, 'screenshotUrls'), app.screenshotUrls);
    assert.deepEqual(valuesAt(rss, 'enclosure.url'), ['https://cdn.example.com/ep1.mp3']);
    assert.deepEqual(valuesAt(rss, 'missing.url'), []);
});

test('linksOf takes strings and objects with a url', () => {
    assert.deepEqual(linksOf(rss.enclosure), ['https://cdn.example.com/ep1.mp3']);
    assert.deepEqual(linksOf(favicon.icons), ['https://stripe.com/favicon.ico', 'https://stripe.com/apple-touch-icon.png']);
    assert.deepEqual(linksOf(null), []);
});

test('extractFromItem reads several fields and the name field', () => {
    const found = extractFromItem(favicon, 4, ['logoUrl', 'icons'], 'domain');
    assert.equal(found.length, 3);
    assert.deepEqual(found[0], { value: 'https://stripe.com/img/v3/home/social.png', itemIndex: 4, field: 'logoUrl', name: 'stripe.com' });
});

test('readDatasetLinks pages through items and stops at the cap', async () => {
    const items = Array.from({ length: 25 }, (_, i) => ({ url: `https://a.com/${i}.pdf`, n: i % 5 === 0 ? undefined : 1 }));
    items[3] = { other: true };
    const pages = [];
    const getPage = async (offset, limit) => {
        pages.push(offset);
        return { items: items.slice(offset, offset + limit) };
    };
    const r = await readDatasetLinks(getPage, { urlFields: ['url'], maxLinks: 1000, pageSize: 10 });
    assert.equal(r.links.length, 24);
    assert.equal(r.itemsRead, 25);
    assert.equal(r.itemsWithoutLink, 1);
    assert.deepEqual(pages, [0, 10, 20]);
    const capped = await readDatasetLinks(getPage, { urlFields: ['url'], maxLinks: 5, pageSize: 10 });
    assert.equal(capped.links.length, 5);
});
