import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { frameKey, processVideo, stemOf } from '../src/extract.js';
import { imageSize } from '../src/image.js';
import { normalizeInput } from '../src/input.js';
import { fetchStub, fixture, fixturePath, memoryDeps, noFfmpeg } from './helpers.js';

// A 4.07-second 640x360 cut of Big Buck Bunny (CC BY 3.0, Blender Foundation) from test-videos.co.uk.
const path = fixturePath('bbb-360p-4s.mp4');
const video = fixture('bbb-360p-4s.mp4');
const fetchImpl = fetchStub({ [path]: { status: 206, body: video.subarray(0, 65536), headers: { 'content-type': 'video/mp4', 'content-range': `bytes 0-65535/${video.length}` } } });
const tmp = () => mkdtempSync(join(tmpdir(), 'vfe-test-'));
const inputOf = (extra) => {
    const input = normalizeInput({ urls: ['https://cdn.example.com/bbb.mp4'], ...extra });
    return input;
};

test('stemOf and frameKey make safe, sortable keys', () => {
    assert.equal(stemOf('https://cdn.example.com/media/My%20Clip%20(1).mp4?sig=abc', 'x'), 'My-Clip-(1)');
    assert.equal(stemOf('https://cdn.example.com/', 'video-3'), 'video-3');
    assert.equal(frameKey({ prefix: 'run1-', videoIndex: 2, stem: 'clip', frameNumber: 7, seconds: 83.5, ext: 'jpg' }), 'run1-v2-clip-0007-00-01-23.500.jpg');
});

test('interval mode saves one frame per second with a contact sheet', { skip: noFfmpeg, timeout: 60000 }, async () => {
    const { deps, rows, files } = memoryDeps(tmp(), { fetchImpl });
    const res = await processVideo(path, { index: 1, source: 'input' }, inputOf({ intervalSeconds: 1, width: 320, contactSheet: true, contactSheetColumns: 2 }), deps);
    assert.equal(res.failure, null, res.failure?.error);
    assert.deepEqual(rows.map((r) => r.timestamp), [0, 1, 2, 3, 4]);
    assert.deepEqual([rows[0].width, rows[0].height], [320, 180]);
    assert.deepEqual([rows[0].video.width, rows[0].video.height, rows[0].video.fps], [640, 360, 30]);
    assert.equal(rows[0].video.sizeMb, 0.37);
    assert.equal(rows[2].timecode, '00:00:02.000');
    assert.equal(files.get(rows[2].key).contentType, 'image/jpeg');
    const sheet = [...files.keys()].find((k) => k.endsWith('contact-sheet.jpg'));
    assert.ok(sheet, 'contact sheet saved');
    assert.equal(rows[0].contactSheetUrl.endsWith(sheet), true);
    assert.deepEqual(imageSize(files.get(sheet).buffer), { width: 2 * 320 + 3 * 4, height: 3 * 180 + 4 * 4 });
});

test('timestamps mode as PNG: exact times, and a time after the end is skipped', { skip: noFfmpeg, timeout: 60000 }, async () => {
    const { deps, rows, files } = memoryDeps(tmp(), { fetchImpl });
    const res = await processVideo(path, { index: 1, source: 'input' }, inputOf({ mode: 'timestamps', timestamps: ['0:01.5', '50%', '0:09'], format: 'png' }), deps);
    assert.deepEqual(rows.map((r) => r.timestamp), [1.5, 2.034]);
    assert.equal(rows[0].format, 'png');
    assert.equal(files.get(rows[0].key).contentType, 'image/png');
    assert.equal(res.skipped.length, 1);
    assert.match(res.skipped[0].reason, /After the end/);
});

test('keyframes mode marks keyframes; scenes mode charges per started minute', { skip: noFfmpeg, timeout: 60000 }, async () => {
    const k = memoryDeps(tmp(), { fetchImpl });
    await processVideo(path, { index: 1, source: 'input' }, inputOf({ mode: 'keyframes', format: 'webp' }), k.deps);
    assert.ok(k.rows.length >= 1);
    assert.equal(k.rows[0].timestamp, 0);
    assert.ok(k.rows.every((r) => r.isKeyframe === true && r.key.endsWith('.webp')));

    const s = memoryDeps(tmp(), { fetchImpl });
    const res = await processVideo(path, { index: 1, source: 'input' }, inputOf({ mode: 'scenes', sceneThreshold: 20 }), s.deps);
    assert.equal(res.failure, null, res.failure?.error);
    assert.deepEqual(s.charges, [1]);
    assert.equal(s.rows[0].timestamp, 0);
    assert.equal(s.rows[0].sceneScore, null);
    assert.ok(s.rows.slice(1).every((r) => r.sceneScore >= 0.2));
});

test('scene mode is skipped (not charged) when the cost limit cannot cover it', { skip: noFfmpeg, timeout: 60000 }, async () => {
    const { deps, rows, charges } = memoryDeps(tmp(), { fetchImpl, sceneBudget: () => 0 });
    const res = await processVideo(path, { index: 1, source: 'input' }, inputOf({ mode: 'scenes' }), deps);
    assert.match(res.failure.error, /maximum cost/);
    assert.equal(res.stop, true);
    assert.deepEqual([rows.length, charges.length], [0, 0]);
});

test('a web page or a 403 is a failure with a clear reason', async () => {
    const { deps } = memoryDeps(tmp(), {
        fetchImpl: fetchStub({
            'https://a.com/watch': { body: fixture('page.html'), headers: { 'content-type': 'text/html' } },
            'https://a.com/v.mp4': { status: 403, body: 'no' },
        }),
    });
    const page = await processVideo('https://a.com/watch', { index: 1, source: 'dataset', itemIndex: 4, field: 'videoUrl' }, inputOf({}), deps);
    assert.match(page.failure.error, /web page, not a video/);
    assert.equal(page.failure.datasetItemIndex, 4);
    const denied = await processVideo('https://a.com/v.mp4', { index: 2, source: 'input' }, inputOf({}), deps);
    assert.match(denied.failure.error, /HTTP 403/);
});
