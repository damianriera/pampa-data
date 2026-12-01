// End-to-end OCR on saved real images (tesseract.js runs locally, nothing is downloaded).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput } from '../src/input.js';
import { OcrPool } from '../src/ocr.js';
import { processBuffer, processUrl } from '../src/process.js';
import { fetchStub, fixture } from './helpers.js';

let ocr;
before(() => { ocr = new OcrPool({ languages: ['eng'] }); });
after(() => ocr.close());

const file = (name) => ({ url: `https://example.com/${name}`, fileName: name, buffer: fixture(name) });

test('reads a poem with line boxes in original pixels', async () => {
    const input = normalizeInput({ urls: ['example.com/eng_bw.png'] });
    const { row, failure } = await processBuffer(file('eng_bw.png'), input, { ocr });
    assert.equal(failure, undefined);
    assert.match(row.text, /^Mild Splendour of the various-vested Night!\nMother of wildly-working visions! hail/);
    assert.ok(row.confidence > 85, `confidence ${row.confidence}`);
    assert.equal(row.imageFormat, 'png');
    assert.equal(row.lines.length, row.lineCount);
    for (const line of row.lines) {
        assert.ok(line.bbox.x1 <= row.imageWidth && line.bbox.y1 <= row.imageHeight, JSON.stringify(line.bbox));
    }
    assert.equal(row.words, undefined);
});

test('reads a bank statement table and returns words when asked', async () => {
    const input = normalizeInput({ urls: ['example.com/bill.png'], includeWords: true });
    const { row } = await processBuffer(file('bill.png'), input, { ocr });
    assert.match(row.text, /Line of Credit 100,000\.00 Rate 4\.2000/);
    assert.match(row.text, /Date Description Number Debits Credits Balance/);
    assert.ok(row.words.length >= 50);
    assert.equal(row.words.length, row.wordCount);
    assert.ok(row.words.some((w) => w.text === 'CHEQUING'));
});

test('a small image is enlarged before OCR and boxes are scaled back', async () => {
    const input = normalizeInput({ urls: ['example.com/cosmic.png'] });
    const { row } = await processBuffer(file('cosmic.png'), input, { ocr });
    assert.match(row.text, /the Cosmic Void/);
    assert.ok(row.imageWidth < 800);
    assert.ok(Math.max(...row.lines.map((l) => l.bbox.x1)) <= row.imageWidth);
});

test('a photo without text is a failure, so it is not charged', async () => {
    const input = normalizeInput({ urls: ['example.com/no-text-photo.jpg'] });
    const { row, failure } = await processBuffer(file('no-text-photo.jpg'), input, { ocr });
    assert.equal(row, undefined);
    assert.match(failure.error, /No text found/);
});

test('processUrl downloads, refuses web pages and SVG', async () => {
    const fetchImpl = fetchStub({
        'https://a.com/x.png': { body: fixture('cosmic.png') },
        'https://a.com/page': { body: '<!doctype html><p>hi</p>', headers: { 'content-type': 'text/html' } },
        'https://a.com/logo.svg': { body: '<svg xmlns="http://www.w3.org/2000/svg"><text>Hi</text></svg>', headers: { 'content-type': 'image/svg+xml' } },
    });
    const input = normalizeInput({ urls: ['a.com/x.png'] });
    const ok = await processUrl('https://a.com/x.png', input, { fetchImpl, ocr });
    assert.match(ok.row.text, /from beyond/);
    assert.equal(ok.row.fileName, 'x.png');
    assert.match((await processUrl('https://a.com/page', input, { fetchImpl, ocr })).failure.error, /Not an image/);
    assert.match((await processUrl('https://a.com/logo.svg', input, { fetchImpl, ocr })).failure.error, /Unsupported image type: SVG/);
});

test('Spanish accents with the Spanish model', async () => {
    const spa = new OcrPool({ languages: ['spa'] });
    try {
        const input = normalizeInput({ urls: ['example.com/a.jpg'], languages: ['es'] });
        const { row } = await processBuffer(file('spanish-receipt.jpg'), input, { ocr: spa });
        assert.deepEqual(row.languages, ['spa']);
        assert.match(row.text, /Panadería Señorial/);
        assert.match(row.text, /Café con leche y medialunas/);
        assert.match(row.text, /Envío gratis/);
        assert.match(row.text, /¿Preguntas\?/);
        assert.equal(row.imageFormat, 'jpeg');
    } finally {
        await spa.close();
    }
});
