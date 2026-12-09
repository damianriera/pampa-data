import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FetchError } from '../src/fetch.js';
import { NothingFoundError, processWebsite, rootDomain, sortEmails } from '../src/site.js';
import { fakeFetch, fixture, html } from './helpers.js';

const opts = { maxPagesPerSite: 5, includeEmails: true, includePhones: true, sameDomainEmailsOnly: false, respectRobotsTxt: true };
const stripe = { input: 'stripe.com', url: 'https://stripe.com/', hostname: 'stripe.com' };

test('rootDomain and sortEmails', () => {
    assert.equal(rootDomain('www.shop.example.co.uk'), 'example.co.uk');
    assert.equal(rootDomain('us.checkout.gymshark.com'), 'gymshark.com');
    assert.deepEqual(sortEmails(['press@other.com', 'support@x.com', 'info@x.com', 'jobs@x.com'], 'www.x.com'),
        ['info@x.com', 'support@x.com', 'jobs@x.com', 'press@other.com']);
});

test('processWebsite: Stripe homepage + contact page merged into one row', async () => {
    const fetchImpl = fakeFetch({
        'https://stripe.com/': { body: html('stripe_home') },
        'https://stripe.com/contact': { body: html('stripe_contact') },
        'https://stripe.com/robots.txt': { body: fixture('stripe_robots.txt'), type: 'text/plain' },
    });
    const item = await processWebsite(stripe, opts, { fetchImpl });
    assert.equal(item.domain, 'stripe.com');
    assert.equal(item.companyName, 'Stripe');
    assert.equal(item.legalName, 'Stripe, LLC');
    assert.equal(item.email, 'sales@stripe.com');
    assert.equal(item.linkedin, 'https://www.linkedin.com/company/stripe');
    assert.equal(item.twitter, 'https://x.com/stripe');
    assert.equal(item.github, 'https://github.com/stripe');
    assert.equal(item.youtube, 'https://www.youtube.com/@stripe');
    assert.equal(item.contactPageUrl, 'https://stripe.com/contact'); // not linked from the homepage: the /contact guess
    assert.ok(item.pagesVisited.includes('https://stripe.com/contact'));
    // The contact page's localized copies (/au/contact, /de-be/contact ...) are not fetched one by one.
    assert.ok(!fetchImpl.calls.some((u) => /stripe\.com\/[a-z-]+\/contact$/.test(u)), fetchImpl.calls.join(' '));
    assert.ok(fetchImpl.calls.length <= 1 + opts.maxPagesPerSite);
});

test('processWebsite respects robots.txt for the extra pages', async () => {
    const fetchImpl = fakeFetch({
        'https://stripe.com/': { body: html('stripe_home') },
        'https://stripe.com/contact': { body: html('stripe_contact') },
        'https://stripe.com/robots.txt': { body: 'User-agent: *\nDisallow: /contact\n', type: 'text/plain' },
    });
    const item = await processWebsite(stripe, opts, { fetchImpl });
    assert.ok(item.pagesSkippedByRobotsTxt.includes('https://stripe.com/contact'));
    assert.ok(!fetchImpl.calls.includes('https://stripe.com/contact'));
    assert.equal(item.email, null);
});

test('processWebsite with one page only and emails off', async () => {
    const fetchImpl = fakeFetch({ 'https://stripe.com/': { body: html('stripe_home') } });
    const item = await processWebsite(stripe, { ...opts, maxPagesPerSite: 1, includeEmails: false }, { fetchImpl });
    assert.deepEqual(fetchImpl.calls, ['https://stripe.com/']);
    assert.deepEqual(item.emails, []);
    assert.equal(item.linkedin, 'https://www.linkedin.com/company/stripe');
});

test('processWebsite reports bot protection, HTTP errors and empty pages (never charged)', async () => {
    const challenge = fakeFetch({ 'https://www.hornbach.de/': { body: html('hornbach_challenge') } });
    await assert.rejects(processWebsite({ input: 'hornbach.de', url: 'https://www.hornbach.de/', hostname: 'www.hornbach.de' }, opts, { fetchImpl: challenge }), FetchError);
    await assert.rejects(processWebsite(stripe, opts, { fetchImpl: fakeFetch({}), retryDelayMs: 1 }), /HTTP 404/);
    const empty = fakeFetch({ 'https://stripe.com/': { body: '<html><body><p>Hello</p></body></html>' } });
    await assert.rejects(processWebsite(stripe, opts, { fetchImpl: empty }), NothingFoundError);
});

test('processWebsite: own-domain links are not social profiles, slogan titles fall back to the domain name', async () => {
    const page = `<html><head><title>Capture, organize, and tackle your to-dos from anywhere</title></head><body>
        <a href="https://github.com/features">Features</a><a href="https://github.com/octo-org">Org</a>
        <footer><a href="https://x.com/github">X</a><a href="mailto:jane.doe@github.com">Jane</a><a href="mailto:support@github.com">Support</a>
        <a href="https://www.linkedin.com/in/jane-doe/">Jane on LinkedIn</a><a href="/about">About</a><a href="/x">a</a></footer></body></html>`;
    const fetchImpl = fakeFetch({ 'https://github.com/': { body: page } });
    const item = await processWebsite({ input: 'github.com', url: 'https://github.com/', hostname: 'github.com' },
        { ...opts, maxPagesPerSite: 1 }, { fetchImpl });
    assert.equal(item.companyName, 'Github');
    assert.equal(item.github, null);
    assert.equal(item.twitter, 'https://x.com/github');
    assert.deepEqual(item.emails, ['support@github.com']);
    assert.equal(item.personalEmailsDropped, 1);
    assert.equal(item.personalProfilesDropped, 1);
});
