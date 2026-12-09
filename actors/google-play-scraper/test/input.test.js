import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, parseAppRef, parseCategoryRef, parseDeveloperRef } from '../src/input.js';

test('app refs: URLs and package names', () => {
    assert.equal(parseAppRef('https://play.google.com/store/apps/details?id=com.spotify.music&hl=en_US&gl=US'), 'com.spotify.music');
    assert.equal(parseAppRef(' com.mojang.minecraftpe '), 'com.mojang.minecraftpe');
    assert.throws(() => parseAppRef('https://apps.apple.com/us/app/x/id1'), InputError);
    assert.throws(() => parseAppRef('spotify'), InputError);
});

test('developer refs: name pages, numeric pages, ids and names', () => {
    assert.deepEqual(parseDeveloperRef('https://play.google.com/store/apps/developer?id=Spotify+AB'), { type: 'name', value: 'Spotify AB' });
    assert.deepEqual(parseDeveloperRef('https://play.google.com/store/apps/dev?id=5700313618786177705&hl=en'), { type: 'id', value: '5700313618786177705' });
    assert.deepEqual(parseDeveloperRef('5700313618786177705'), { type: 'id', value: '5700313618786177705' });
    assert.deepEqual(parseDeveloperRef('Google  LLC'), { type: 'name', value: 'Google LLC' });
    assert.throws(() => parseDeveloperRef('https://example.com/?id=1'), InputError);
});

test('category refs: codes and URLs', () => {
    assert.equal(parseCategoryRef('game_puzzle'), 'GAME_PUZZLE');
    assert.equal(parseCategoryRef('https://play.google.com/store/apps/category/PRODUCTIVITY?hl=en'), 'PRODUCTIVITY');
    assert.throws(() => parseCategoryRef('12'), InputError);
});

test('defaults and dedupe', () => {
    const i = normalizeInput({ apps: ['com.spotify.music', 'https://play.google.com/store/apps/details?id=com.spotify.music'] });
    assert.deepEqual(i.apps, ['com.spotify.music']);
    assert.deepEqual(i.countries, ['us']);
    assert.equal(i.language, 'en');
    assert.equal(i.maxAppsPerList, 50);
    assert.equal(i.includeDescription, true);
});

test('rejects bad input', () => {
    assert.throws(() => normalizeInput({}), /at least one app/);
    assert.throws(() => normalizeInput({ apps: ['a.b'], countries: ['usa'] }), /two letters/);
    assert.throws(() => normalizeInput({ apps: ['a.b'], maxAppsPerList: 500 }), /1 to 200/);
    assert.throws(() => normalizeInput({ apps: ['a.b'], language: 'english' }), /language/);
    assert.equal(normalizeInput({ apps: ['a.b'], language: 'pt_BR' }).language, 'pt-BR');
});
