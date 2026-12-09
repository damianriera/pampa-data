import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchApp, planCountry } from '../src/collect.js';
import { createClient } from '../src/play.js';
import { input } from './helpers.js';

const live = { skip: !process.env.LIVE };

test('live: app details, developer page and category page', live, async () => {
    const client = createClient();
    const row = await fetchApp({ appId: 'com.spotify.music', country: 'gb', source: 'app' }, client, input());
    assert.equal(row.name.startsWith('Spotify'), true);
    assert.equal(row.currency, 'GBP');
    assert.ok(row.ratingCount > 1000000);
    const plan = await planCountry(input({ apps: [], developers: ['https://play.google.com/store/apps/dev?id=5700313618786177705'], categories: ['GAME_PUZZLE'], maxAppsPerList: 10 }), 'us', client);
    assert.equal(plan.failures.length, 0);
    assert.ok(plan.jobs.length >= 15);
});
