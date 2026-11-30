import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { encode, WEBP_MAX } from '../src/image.js';

const png = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: '#3366cc' } }).png().toBuffer();

test('PNG stays as is, WebP and JPEG are converted, outputWidth scales', async () => {
    const buf = await png(1200, 800);
    const same = await encode(buf, { format: 'png' });
    assert.equal(same.buffer, buf);
    assert.equal(same.extension, 'png');
    const webp = await encode(buf, { format: 'webp', quality: 80, outputWidth: 600 });
    assert.equal(webp.contentType, 'image/webp');
    assert.deepEqual([webp.width, webp.height], [600, 400]);
    assert.equal((await sharp(webp.buffer).metadata()).format, 'webp');
    const jpg = await encode(buf, { format: 'jpeg', quality: 70 });
    assert.equal(jpg.extension, 'jpg');
    assert.equal((await sharp(jpg.buffer).metadata()).format, 'jpeg');
});

test('WebP taller than the format limit is scaled to fit', async () => {
    const buf = await png(200, WEBP_MAX + 1000);
    const out = await encode(buf, { format: 'webp', quality: 50 });
    assert.equal(out.height, WEBP_MAX);
    assert.ok(out.width < 200);
});

test('PDF passes through', async () => {
    const out = await encode(Buffer.from('%PDF-1.4'), { format: 'pdf' });
    assert.equal(out.contentType, 'application/pdf');
});
