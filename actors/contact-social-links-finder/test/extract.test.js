import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    classifySocial, cleanEmail, cleanPhone, emailsInText, extractPage, isChallengePage, isRoleEmail, pageKind,
} from '../src/extract.js';
import { html } from './helpers.js';

test('classifySocial keeps company profiles and normalizes them', () => {
    const cases = {
        'https://www.linkedin.com/company/stripe/': 'https://www.linkedin.com/company/stripe',
        'https://de.linkedin.com/company/otto-gmbh-&-co-kg': 'https://www.linkedin.com/company/otto-gmbh-&-co-kg',
        'https://twitter.com/stripe?lang=en': 'https://x.com/stripe',
        'https://x.com/Stripe': 'https://x.com/Stripe',
        'https://m.facebook.com/StripeHQ/': 'https://www.facebook.com/StripeHQ',
        'https://www.facebook.com/profile.php?id=1000123': 'https://www.facebook.com/profile.php?id=1000123',
        'https://instagram.com/stripehq/': 'https://www.instagram.com/stripehq',
        'https://youtube.com/@stripe': 'https://www.youtube.com/@stripe',
        'https://www.youtube.com/channel/UC123abc': 'https://www.youtube.com/channel/UC123abc',
        'https://www.tiktok.com/@lemonade.inc?lang=en': 'https://www.tiktok.com/@lemonade.inc',
        'https://github.com/stripe/stripe-node': 'https://github.com/stripe',
        'https://www.pinterest.co.uk/lemonade_inc/': 'https://www.pinterest.com/lemonade_inc',
        'https://www.threads.net/@zapier': 'https://www.threads.net/@zapier',
        'https://discord.com/invite/abc123': 'https://discord.gg/abc123',
        'https://t.me/pampadata_news': 'https://t.me/pampadata_news',
    };
    for (const [input, url] of Object.entries(cases)) assert.equal(classifySocial(input)?.url, url, input);
});

test('classifySocial ignores share buttons, posts and other sites, and flags personal profiles', () => {
    for (const href of ['https://twitter.com/intent/tweet?text=x', 'https://www.facebook.com/sharer/sharer.php?u=x', 'https://www.youtube.com/watch?v=abc',
        'https://www.instagram.com/p/Cabc/', 'https://www.linkedin.com/shareArticle?url=x', 'https://github.com/features', 'https://example.com/stripe',
        'mailto:info@example.com', 'https://t.me/share/url?url=x']) {
        assert.equal(classifySocial(href), null, href);
    }
    assert.deepEqual(classifySocial('https://www.linkedin.com/in/jane-doe-123/'), { network: 'linkedin', personal: true });
});

test('isRoleEmail keeps role mailboxes and drops people', () => {
    for (const e of ['info@x.com', 'sales@x.com', 'us-sales@x.com', 'sales.emea@x.com', 'info2@x.com', 'customersupport@x.com',
        'productcompliance@otto.de', 'kontakt@x.de', 'ventas@x.com.ar', 'impressum@info.otto.de']) assert.ok(isRoleEmail(e), e);
    for (const e of ['john.smith@x.com', 'jsmith@x.com', 'paul@x.com', 'maria.garcia@x.com', 'jugendschutzbeauftragter-otto@usk.de', 'anna.west@x.com']) {
        assert.ok(!isRoleEmail(e), e);
    }
});

test('cleanEmail normalizes and rejects junk', () => {
    assert.equal(cleanEmail('mailto:Info@Example.org?subject=Hi'), null); // placeholder domain
    assert.equal(cleanEmail('mailto:Sales%40Stripe.com?subject=Hi'), 'sales@stripe.com');
    assert.equal(cleanEmail('<hello@apify.com>.'), 'hello@apify.com');
    for (const junk of ['logo@2x.png', 'noreply@stripe.com', 'abc@sentry.io', 'not an email', 'your.name@company.de', '']) assert.equal(cleanEmail(junk), null, junk);
});

test('emailsInText reads the [at]/[dot] style', () => {
    assert.deepEqual(emailsInText('Write to info [at] pampa-data [dot] com or sales(at)example.de today'), ['info@pampa-data.com', 'sales@example.de']);
});

test('cleanPhone parses tel: links', () => {
    assert.deepEqual(cleanPhone('tel:+1%20(555)%20010-2000'), { phone: '+1 (555) 010-2000', digits: '+15550102000' });
    assert.deepEqual(cleanPhone('tel:0049 40 64610'), { phone: '0049 40 64610', digits: '+494064610' });
    assert.equal(cleanPhone('tel:123'), null);
    assert.equal(cleanPhone('tel:call-us'), null);
});

test('pageKind finds contact, legal notice and about pages only by page name or link text', () => {
    const k = (u, t) => pageKind(new URL(u), t);
    assert.equal(k('https://x.com/contact-us'), 'contact');
    assert.equal(k('https://x.com/en/kontakt.html'), 'contact');
    assert.equal(k('https://x.com/service/impressum/'), 'imprint');
    assert.equal(k('https://x.com/company/about-us'), 'about');
    assert.equal(k('https://x.com/page-42', 'Contact us'), 'contact');
    assert.equal(k('https://x.com/apps/categories/contacts'), null);
    assert.equal(k('https://x.com/projects/company-retreat'), null);
    assert.equal(k('https://x.com/'), null);
});

test('isChallengePage spots bot-protection pages', () => {
    assert.ok(isChallengePage(html('hornbach_challenge')));
    assert.ok(!isChallengePage(html('lemonade_home')));
});

test('extractPage: Stripe homepage social profiles from JSON-LD sameAs', () => {
    const p = extractPage(html('stripe_home'), 'https://stripe.com/', 'stripe.com');
    const urls = p.socials.map((s) => s.url);
    for (const u of ['https://x.com/stripe', 'https://www.linkedin.com/company/stripe', 'https://www.facebook.com/StripeHQ', 'https://github.com/stripe',
        'https://www.instagram.com/stripehq', 'https://www.youtube.com/@stripe']) assert.ok(urls.includes(u), u);
    assert.ok(p.socials.every((s) => s.inJsonLd || s.count >= 1));
    assert.equal(p.organizations[0].legalName, 'Stripe, LLC');
    assert.deepEqual(p.pageLinks.map((l) => [l.kind, l.url]), [['about', 'https://stripe.com/about']]);
});

test('extractPage: OTTO legal notice keeps role emails and drops a person-titled one', () => {
    const p = extractPage(html('otto_impressum'), 'https://www.otto.de/service/impressum/', 'otto.de');
    assert.ok(p.emails.includes('impressum@info.otto.de'));
    assert.ok(p.emails.includes('productcompliance@otto.de'));
    assert.deepEqual(p.personalEmails, ['jugendschutzbeauftragter-otto@usk.de']);
});

test('extractPage: Lemonade footer socials and tel: phone', () => {
    const p = extractPage(html('lemonade_home'), 'https://www.lemonade.com/', 'lemonade.com');
    assert.deepEqual(p.phones, [{ phone: '1-844-733-8666', digits: '18447338666' }]);
    const tiktok = p.socials.find((s) => s.network === 'tiktok');
    assert.equal(tiktok.url, 'https://www.tiktok.com/@lemonade.inc');
    assert.ok(tiktok.inFooter);
});
