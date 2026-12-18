import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { processVideo } from '../src/extract.js';
import { normalizeInput } from '../src/input.js';
import { memoryDeps } from './helpers.js';

const live = !process.env.LIVE;
const SINTEL = 'https://download.blender.org/durian/trailer/sintel_trailer-480p.mp4';
const HLS = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';
const tmp = () => mkdtempSync(join(tmpdir(), 'vfe-live-'));

test('live: Sintel trailer MP4, a frame every 10 s and the scene changes', { skip: live, timeout: 180000 }, async () => {
    const a = memoryDeps(tmp());
    const res = await processVideo(SINTEL, { index: 1, source: 'input' }, normalizeInput({ urls: [SINTEL], intervalSeconds: 10, contactSheet: true }), a.deps);
    assert.equal(res.failure, null, res.failure?.error);
    assert.deepEqual(a.rows.map((r) => r.timestamp), [0, 10, 20, 30, 40, 50]);
    assert.deepEqual([a.rows[0].video.width, a.rows[0].video.height, a.rows[0].video.codec], [854, 480, 'h264']);
    assert.ok(a.rows[0].contactSheetUrl);
    assert.ok(a.rows.every((r) => r.bytes > 500));

    const s = memoryDeps(tmp());
    await processVideo(SINTEL, { index: 1, source: 'input' }, normalizeInput({ urls: [SINTEL], mode: 'scenes' }), s.deps);
    assert.deepEqual(s.charges, [1]);
    assert.ok(s.rows.length >= 4, `${s.rows.length} scenes`);
    assert.ok(s.rows.some((r) => Math.abs(r.timestamp - 16.5) < 0.1), 'the cut at 0:16.5 is found');
});

test('live: HLS playlist, the keyframe at or after each time from the variant that fits the width', { skip: live, timeout: 180000 }, async () => {
    const d = memoryDeps(tmp());
    const res = await processVideo(HLS, { index: 1, source: 'input' }, normalizeInput({ urls: [HLS], mode: 'timestamps', timestamps: ['1:00.5', '1:08.2'], width: 640 }), d.deps);
    assert.equal(res.failure, null, res.failure?.error);
    assert.equal(d.rows.length, 2);
    assert.equal(d.rows[0].video.isHls, true);
    assert.equal(d.rows[0].video.width, 848);
    assert.equal(d.rows[0].width, 640);
    for (const [i, asked] of [60.5, 68.2].entries()) {
        assert.ok(d.rows[i].timestamp >= asked && d.rows[i].timestamp < asked + 10, `${d.rows[i].timestamp} for ${asked}`);
    }
    assert.notEqual(d.files.get(d.rows[0].key).buffer.length, d.files.get(d.rows[1].key).buffer.length);
});
