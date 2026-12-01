import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput } from '../src/input.js';
import { OcrPool } from '../src/ocr.js';
import { processUrl } from '../src/process.js';

test('live: OCR of public test images, a web page refused', { skip: !process.env.LIVE }, async () => {
    const input = normalizeInput({
        urls: [
            'https://tesseract.projectnaptha.com/img/eng_bw.png',
            'https://raw.githubusercontent.com/naptha/tesseract.js/master/tests/assets/images/testocr.png',
            'https://www.wikipedia.org/',
        ],
    });
    const ocr = new OcrPool({ languages: input.languages });
    try {
        const poem = await processUrl(input.urls[0], input, { ocr });
        assert.equal(poem.failure, undefined, poem.failure?.error);
        assert.match(poem.row.text, /Mild Splendour of the various-vested Night/);
        const doc = await processUrl(input.urls[1], input, { ocr });
        assert.equal(doc.failure, undefined, doc.failure?.error);
        assert.match(doc.row.text, /The quick brown dog jumped over the/);
        const page = await processUrl(input.urls[2], input, { ocr });
        assert.match(page.failure.error, /Not an image/);
    } finally {
        await ocr.close();
    }
});
