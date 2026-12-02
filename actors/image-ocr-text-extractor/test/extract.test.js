import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractText, looksLikeNoise, scaleBox } from '../src/extract.js';
import { scaleFor } from '../src/prepare.js';

const line = (text, confidence, y = 0) => ({
    text: `${text}\n`,
    confidence,
    bbox: { x0: 10, y0: y, x1: 210, y1: y + 20 },
    words: text.split(' ').map((t, i) => ({ text: t, confidence, bbox: { x0: 10 + i * 50, y0: y, x1: 50 + i * 50, y1: y + 20 } })),
});

test('drops low-confidence and symbol-only lines and keeps paragraphs', () => {
    const data = {
        blocks: [{
            paragraphs: [
                { lines: [line('Hello World', 90), line('— | | _', 80, 30)] },
                { lines: [line('ge Shiels oo', 12, 60), line('second para', 70, 90)] },
            ],
        }],
    };
    const r = extractText(data, { minLineConfidence: 50, includeWords: true });
    assert.equal(r.text, 'Hello World\n\nsecond para');
    assert.equal(r.lineCount, 2);
    assert.equal(r.wordCount, 4);
    assert.equal(r.confidence, 80);
    assert.equal(r.charCount, 20);
    assert.deepEqual(r.words.map((w) => w.text), ['Hello', 'World', 'second', 'para']);
});

test('minLineConfidence 0 keeps everything with a letter or digit', () => {
    const data = { blocks: [{ paragraphs: [{ lines: [line('ge Shiels oo', 12)] }] }] };
    assert.equal(extractText(data, { minLineConfidence: 0 }).text, 'ge Shiels oo');
    assert.equal(extractText(data).text, '');
});

test('boxes are mapped back to original pixels', () => {
    assert.deepEqual(scaleBox({ x0: 20, y0: 40, x1: 201, y1: 99 }, 2), { x0: 10, y0: 20, x1: 101, y1: 50 });
});

test('scale: small images doubled, huge ones capped', () => {
    assert.equal(scaleFor(400, 300), 2);
    assert.equal(scaleFor(799, 600), 2);
    assert.equal(scaleFor(800, 600), 1);
    assert.equal(scaleFor(800, 600, { upscale: false }), 1);
    assert.equal(scaleFor(2000, 1500), 1);
    assert.equal(scaleFor(10000, 2000), 0.5);
    assert.ok(Math.abs(scaleFor(6000, 6000) - Math.sqrt(25e6 / 36e6)) < 1e-9);
});

test('texture noise from photos is dropped, short real lines are kept', () => {
    assert.equal(looksLikeNoise(') O UD) ED GD) RD ND (ED |', 52), true);
    assert.equal(looksLikeNoise('Total a pagar 3.500', 55), false);
    assert.equal(looksLikeNoise('OK', 90), false);
    assert.equal(looksLikeNoise('a b c', 69), true);
    const data = { blocks: [{ paragraphs: [{ lines: [line(') O UD) ED GD) RD', 52), line('Real text here', 60, 30)] }] }] };
    assert.equal(extractText(data).text, 'Real text here');
    assert.equal(extractText(data, { minLineConfidence: 0 }).text, ') O UD) ED GD) RD\nReal text here');
});
