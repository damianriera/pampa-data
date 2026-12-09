import assert from 'node:assert/strict';
import { test } from 'node:test';

import { processWebsite } from '../src/site.js';

test('live: stripe.com contact details and social profiles', { skip: !process.env.LIVE }, async () => {
    const item = await processWebsite({ input: 'stripe.com', url: 'https://stripe.com/', hostname: 'stripe.com' },
        { maxPagesPerSite: 5, includeEmails: true, includePhones: true, sameDomainEmailsOnly: false, respectRobotsTxt: true });
    assert.equal(item.linkedin, 'https://www.linkedin.com/company/stripe');
    assert.ok(item.twitter);
    assert.ok(item.emails.length >= 1);
    assert.ok(item.contactPageUrl);
    assert.ok(item.pagesVisited.length >= 2);
});
