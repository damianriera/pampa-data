import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, parseLanguages } from '../src/input.js';

test('defaults', () => {
    const input = normalizeInput({ urls: ['example.com/a.png', { url: 'https://example.com/a.png' }, 'not a url'] });
    assert.deepEqual(input.urls, ['https://example.com/a.png']);
    assert.deepEqual(input.invalid, ['not a url']);
    assert.deepEqual(input.languages, ['eng']);
    assert.equal(input.layout, 'auto');
    assert.equal(input.minLineConfidence, 50);
    assert.equal(input.includeLines, true);
    assert.equal(input.includeWords, false);
});

test('languages accept codes, two-letter codes and names', () => {
    assert.deepEqual(parseLanguages(['spa', 'en', 'Portuguese', 'eng']), ['spa', 'eng', 'por']);
    assert.deepEqual(parseLanguages('eng+spa'), ['eng', 'spa']);
    assert.deepEqual(parseLanguages([]), ['eng']);
    assert.throws(() => parseLanguages(['klingon']), /Unknown language "klingon"/);
    assert.throws(() => parseLanguages(['eng', 'spa', 'por', 'fra', 'deu', 'ita']), /at most 5/);
    assert.throws(() => parseLanguages(['jpn', 'chi_sim']), /only one of Chinese/);
    assert.deepEqual(parseLanguages(['eng', 'ja']), ['eng', 'jpn']);
});

test('invalid input is refused with a clear message', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ urls: ['nope'] }), /None of the values/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.png'], layout: 'diagonal' }), /"layout" must be one of/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.png'], minLineConfidence: 101 }), /from 0 to 100/);
    assert.throws(() => normalizeInput({ urls: 'a.com/x.png' }), /must be a list/);
    assert.throws(() => normalizeInput({ urls: ['http://localhost/x.png'] }), /None of the values/);
});

test('every listed language has its data installed', async () => {
    const { LANGUAGES } = await import('../src/input.js');
    const { languageFolder } = await import('../src/ocr.js');
    assert.ok(languageFolder(Object.keys(LANGUAGES)));
});
