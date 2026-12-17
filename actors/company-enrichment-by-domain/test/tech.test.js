import assert from 'node:assert/strict';
import { test } from 'node:test';

import { detectTechnologies } from '../src/tech.js';
import { html } from './helpers.js';

const names = (r) => r.technologies.map((t) => t.name);

test('a Shopify store: platform, analytics, tag manager and consent banner', () => {
    const r = detectTechnologies({ html: html('allbirds_com'), headers: { server: 'cloudflare', 'cf-ray': 'abc-EZE' } });
    assert.equal(r.summary.ecommerce, 'Shopify');
    assert.equal(r.summary.cdn, 'Cloudflare');
    assert.ok(r.summary.tagManager.includes('Google Tag Manager'));
    assert.ok(r.summary.consent.includes('OneTrust'));
});

test('WordPress is detected, and a page that only mentions WooCommerce is not a WooCommerce shop', () => {
    const wp = detectTechnologies({ html: html('wordpress_org'), headers: { server: 'nginx' } });
    assert.equal(wp.summary.cms, 'WordPress');
    assert.equal(wp.summary.ecommerce, null);
    assert.equal(wp.summary.webServer, 'Nginx');
    const stripe = detectTechnologies({ html: html('stripe_home') });
    assert.ok(!names(stripe).includes('WooCommerce'), names(stripe).join(', '));
    assert.ok(!names(stripe).includes('WordPress'));
});

test('headers and cookies: hosting, framework, language', () => {
    const r = detectTechnologies({
        html: '<html><script id="__NEXT_DATA__"></script></html>',
        headers: { server: 'Vercel', 'x-vercel-id': 'iad1::abc' },
        setCookies: ['PHPSESSID=1; path=/'],
    });
    assert.equal(r.summary.hosting, 'Vercel');
    assert.deepEqual(r.summary.framework, ['Next.js']);
    assert.deepEqual(r.summary.programmingLanguage, ['PHP']);
    assert.equal(r.summary.cms, null);
});

test('an empty page detects nothing', () => {
    const r = detectTechnologies({ html: '<html><body>Hello</body></html>' });
    assert.deepEqual(r.technologies, []);
    assert.deepEqual(r.summary.analytics, []);
});
