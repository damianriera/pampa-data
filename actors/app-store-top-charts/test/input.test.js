import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, parseAppId } from '../src/input.js';

test('defaults: US, both charts, top 100, details and history on', () => {
    assert.deepEqual(normalizeInput({}), {
        countries: ['us'], charts: ['top-free', 'top-paid'], maxRank: 100, categories: [], apps: [],
        includeAppDetails: true, compareWithPreviousRun: true, stateKey: 'default',
    });
});

test('countries and charts are lower-cased and de-duplicated', () => {
    const i = normalizeInput({ countries: ['US', 'us', ' AR '], charts: ['TOP-PAID', 'top-paid'] });
    assert.deepEqual(i.countries, ['us', 'ar']);
    assert.deepEqual(i.charts, ['top-paid']);
});

test('rejects bad countries, charts and ranks', () => {
    assert.throws(() => normalizeInput({ countries: ['usa'] }), InputError);
    assert.throws(() => normalizeInput({ countries: [] }), InputError);
    assert.throws(() => normalizeInput({ charts: ['top-grossing'] }), /Unknown chart/);
    assert.throws(() => normalizeInput({ maxRank: 0 }), InputError);
    assert.throws(() => normalizeInput({ maxRank: 101 }), InputError);
    assert.throws(() => normalizeInput({ maxRank: '50' }), InputError);
    assert.throws(() => normalizeInput({ stateKey: 'a b' }), InputError);
    assert.throws(() => normalizeInput({ compareWithPreviousRun: 'yes' }), InputError);
});

test('a category filter forces app details on', () => {
    const i = normalizeInput({ includeAppDetails: false, categories: ['Games', 'games'] });
    assert.equal(i.includeAppDetails, true);
    assert.deepEqual(i.categories, ['games']);
    assert.equal(normalizeInput({ includeAppDetails: false }).includeAppDetails, false);
});

test('app ids from URLs and numbers', () => {
    assert.equal(parseAppId('https://apps.apple.com/us/app/chatgpt/id6448311069'), '6448311069');
    assert.equal(parseAppId('id6448311069'), '6448311069');
    assert.equal(parseAppId(6448311069), '6448311069');
    assert.throws(() => parseAppId('com.openai.chat'), /bundle ids/);
    assert.deepEqual(normalizeInput({ apps: ['6448311069', 'https://apps.apple.com/us/app/x/id6448311069'] }).apps, ['6448311069']);
});
