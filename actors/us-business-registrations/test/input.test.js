import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, parseDay } from '../src/input.js';

const now = new Date('2026-12-21T15:00:00Z');
const norm = (raw) => normalizeInput(raw, { now });

test('defaults: all five states, last 7 days, active only, 500 per state', () => {
    const i = norm({});
    assert.deepEqual(i.states, ['NY', 'CO', 'OR', 'CT', 'TX']);
    assert.equal(i.registeredFrom, '2026-12-14');
    assert.equal(i.registeredTo, '2026-12-21');
    assert.equal(i.activeOnly, true);
    assert.equal(i.includeForeign, true);
    assert.equal(i.maxResultsPerState, 500);
    assert.equal(i.onlyNew, false);
});

test('a name search alone does not get the 7-day default', () => {
    const i = norm({ nameKeywords: ['pizza', ' Pizza ', 'taco%'] });
    assert.equal(i.registeredFrom, null);
    assert.deepEqual(i.nameKeywords, ['PIZZA', 'TACO']);
});

test('states by code or name, deduplicated; unknown states rejected', () => {
    assert.deepEqual(norm({ states: ['ny', 'Texas', 'NY'] }).states, ['NY', 'TX']);
    assert.throws(() => norm({ states: ['FL'] }), InputError);
    assert.throws(() => norm({ states: [] }), InputError);
});

test('relative and absolute dates', () => {
    const today = '2026-12-21';
    assert.equal(parseDay('2026-12-01', 'x', today), '2026-12-01');
    assert.equal(parseDay('3 days', 'x', today), '2026-12-18');
    assert.equal(parseDay('2 weeks ago', 'x', today), '2026-12-07');
    assert.equal(parseDay('1 month', 'x', today), '2026-11-21');
    assert.equal(parseDay('1 year', 'x', today), '2025-12-21');
    assert.equal(parseDay('yesterday', 'x', today), '2026-12-20');
    assert.throws(() => parseDay('2026-02-30', 'x', today), InputError);
    assert.throws(() => parseDay('last week', 'x', today), InputError);
    assert.throws(() => norm({ registeredFrom: '2026-12-22', registeredTo: '2026-12-21' }), InputError);
});

test('categories, ZIP codes and limits are validated', () => {
    assert.deepEqual(norm({ entityCategories: ['llc', 'Nonprofit'] }).entityCategories, ['LLC', 'Nonprofit']);
    assert.throws(() => norm({ entityCategories: ['sole proprietor'] }), InputError);
    assert.deepEqual(norm({ zipCodes: ['100', '80202'] }).zipCodes, ['100', '80202']);
    assert.throws(() => norm({ zipCodes: ['1A000'] }), InputError);
    assert.throws(() => norm({ maxResultsPerState: 0 }), InputError);
    assert.throws(() => norm({ nameKeywords: ['a'] }), InputError);
    assert.throws(() => norm({ stateKey: 'has space' }), InputError);
    assert.throws(() => norm({ activeOnly: 'yes' }), InputError);
});
