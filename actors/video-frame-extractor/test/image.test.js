import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageSize } from '../src/image.js';
import { fixture } from './helpers.js';

test('imageSize reads JPEG, PNG and WebP frames made by FFmpeg', () => {
    for (const ext of ['jpg', 'png', 'webp']) assert.deepEqual(imageSize(fixture(`frame-160.${ext}`)), { width: 160, height: 90 }, ext);
    assert.deepEqual(imageSize(Buffer.from('nope')), { width: null, height: null });
});
