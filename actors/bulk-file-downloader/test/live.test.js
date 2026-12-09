import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { storedContentType } from '../src/filetype.js';
import { normalizeInput } from '../src/input.js';
import { Namer } from '../src/naming.js';
import { processUrl } from '../src/process.js';
import { memoryStore } from './helpers.js';

test('live: an arXiv PDF and a Wikimedia PNG are saved, a web page is refused', { skip: !process.env.LIVE, timeout: 120000 }, async () => {
    const input = normalizeInput({
        urls: [
            'https://arxiv.org/pdf/1706.03762',
            'https://upload.wikimedia.org/wikipedia/commons/4/47/PNG_transparency_demonstration_1.png',
            'https://www.wikipedia.org/',
        ],
    });
    const store = memoryStore();
    const deps = { tmpDir: mkdtempSync(join(tmpdir(), 'bfd-live-')), namer: new Namer(), save: store.save, contentTypeOf: storedContentType, budget: { remaining: Infinity } };
    const pdf = await processUrl(input.urls.keys().next().value, { index: 1, source: 'input' }, input, deps);
    assert.equal(pdf.failure, undefined, pdf.failure?.error);
    assert.equal(pdf.row.extension, 'pdf');
    assert.match(pdf.row.key, /^1706\.03762(v\d+)?\.pdf$/);
    assert.ok(pdf.row.bytes > 1000000);
    const png = await processUrl('https://upload.wikimedia.org/wikipedia/commons/4/47/PNG_transparency_demonstration_1.png', { index: 2, source: 'input' }, input, deps);
    assert.equal(png.row.key, 'PNG_transparency_demonstration_1.png');
    assert.equal(png.row.contentType, 'image/png');
    const page = await processUrl('https://www.wikipedia.org/', { index: 3, source: 'input' }, input, deps);
    assert.match(page.failure.error, /web page/);
});
