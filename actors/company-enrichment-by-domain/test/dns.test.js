import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dohLookup, emailProviderFromMx, lookupDns, toolsFromTxt } from '../src/dns.js';
import { fakeFetch, fixture } from './helpers.js';

test('emailProviderFromMx names the provider of the lowest-priority MX', () => {
    assert.equal(emailProviderFromMx([{ priority: 20, exchange: 'alt1.aspmx.l.google.com' }, { priority: 10, exchange: 'aspmx.l.google.com' }]), 'Google Workspace');
    assert.equal(emailProviderFromMx([{ priority: 0, exchange: 'otto-de.mail.protection.outlook.com' }]), 'Microsoft 365');
    assert.equal(emailProviderFromMx([{ priority: 10, exchange: 'mx1.basecamp.com' }]), 'Other (own mail server)');
    assert.equal(emailProviderFromMx([]), null);
});

test('toolsFromTxt reads verification tokens and SPF includes', () => {
    const tools = toolsFromTxt([
        ['google-site-verification=abc'],
        ['atlassian-domain-verification=xyz'],
        ['v=spf1 include:_spf.google.com include:sendgrid.net include:mail.zendesk.com ~all'],
        ['some random text'],
    ]);
    assert.deepEqual(tools, ['Atlassian', 'Google Search Console', 'Google Workspace', 'SendGrid', 'Zendesk']);
});

const dohRoutes = {
    'https://cloudflare-dns.com/dns-query?name=stripe.com&type=MX': { body: fixture('doh_stripe_mx.json'), type: 'application/dns-json' },
    'https://cloudflare-dns.com/dns-query?name=stripe.com&type=TXT': { body: fixture('doh_stripe_txt.json'), type: 'application/dns-json' },
};

test('dohLookup parses saved Cloudflare DNS-over-HTTPS answers', async () => {
    const mx = await dohLookup('stripe.com', 'MX', { fetchImpl: fakeFetch(dohRoutes) });
    assert.ok(mx.some((r) => r.exchange === 'aspmx.l.google.com' && r.priority === 10));
    const txt = await dohLookup('stripe.com', 'TXT', { fetchImpl: fakeFetch(dohRoutes) });
    assert.ok(txt.some(([t]) => t.startsWith('v=spf1')));
});

test('lookupDns falls back to DNS over HTTPS when the local resolver has nothing', async () => {
    const empty = { resolveMx: async () => [], resolveTxt: async () => { throw new Error('ENODATA'); } };
    const r = await lookupDns('stripe.com', { resolverImpl: empty, fetchImpl: fakeFetch(dohRoutes) });
    assert.equal(r.emailProvider, 'Google Workspace');
    assert.equal(r.mxHosts[0], 'aspmx.l.google.com');
    assert.ok(r.dnsTools.includes('Google Search Console'));
});
