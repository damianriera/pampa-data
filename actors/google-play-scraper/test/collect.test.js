import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchApp, planCountry } from '../src/collect.js';
import { HttpError, NotFoundError, createClient } from '../src/play.js';
import { fakeClient, input } from './helpers.js';

test('plan: lists first, capped, deduped, then listed apps', async () => {
    const calls = [];
    const client = fakeClient({ 'developer?id=Spotify+AB': 'developer_spotify_ab.html', 'category/PRODUCTIVITY': 'category_productivity.html' }, calls);
    const i = input({ apps: ['com.spotify.music', 'com.mojang.minecraftpe'], developers: ['Spotify AB'], categories: ['PRODUCTIVITY'], maxAppsPerList: 3 });
    const plan = await planCountry(i, 'us', client);
    assert.equal(plan.jobs.length, 7);
    assert.deepEqual(plan.jobs[0], { appId: 'com.spotify.music', country: 'us', source: 'developer', developerQuery: 'Spotify AB', position: 1 });
    assert.equal(plan.jobs[3].source, 'category');
    assert.equal(plan.jobs.at(-1).appId, 'com.mojang.minecraftpe');
    assert.equal(plan.jobs.filter((j) => j.appId === 'com.spotify.music').length, 1);
    assert.ok(calls.every((u) => u.includes('hl=en') && u.includes('gl=US')));
    assert.equal(plan.failures.length, 0);
});

test('plan: missing developer page is a failure, not a crash', async () => {
    const plan = await planCountry(input({ apps: [], developers: ['No Such Dev 123'] }), 'us', fakeClient({}));
    assert.equal(plan.jobs.length, 0);
    assert.equal(plan.failures[0].error, 'Page not found on Google Play');
});

test('fetchApp adds source fields; 404 is NotFoundError', async () => {
    const client = fakeClient({ 'id=com.mojang.minecraftpe': 'details_minecraft_us.html' });
    const row = await fetchApp({ appId: 'com.mojang.minecraftpe', country: 'us', source: 'category', category: 'GAME_ARCADE', position: 2 }, client, input(), 'T');
    assert.equal(row.name, 'Minecraft: Dream it, Build it!');
    assert.equal(row.source, 'category');
    assert.equal(row.position, 2);
    assert.equal(row.scrapedAt, 'T');
    await assert.rejects(fetchApp({ appId: 'com.none.here', country: 'us', source: 'app' }, client, input()), NotFoundError);
});

test('client retries 429 and 5xx, not 403', async () => {
    let n = 0;
    const flaky = createClient({ intervalMs: 0, backoffMs: 0, sleepImpl: async () => {}, getImpl: async () => (++n < 3 ? { status: 429 } : { status: 200, body: 'ok' }) });
    assert.equal(await flaky.getHtml('https://play.google.com/x'), 'ok');
    assert.equal(flaky.requests, 3);
    const blocked = createClient({ intervalMs: 0, backoffMs: 0, sleepImpl: async () => {}, getImpl: async () => ({ status: 403 }) });
    await assert.rejects(blocked.getHtml('https://play.google.com/x'), HttpError);
    assert.equal(blocked.requests, 1);
});
