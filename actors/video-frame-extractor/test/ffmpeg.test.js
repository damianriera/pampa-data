import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    contactSheetArgs, encoderArgs, keyframeArgs, lastError, parseSceneScores, parseShowinfo, sceneArgs, scaleFilter, seekFrameArgs,
} from '../src/ffmpeg.js';
import { fixture } from './helpers.js';

test('parseShowinfo reads the keyframe times of a real run (Sintel trailer from 0:10)', () => {
    const frames = parseShowinfo(fixture('keyframes-sintel.stderr.txt').toString());
    assert.equal(frames.length, 9);
    assert.deepEqual(frames.slice(0, 3).map((f) => f.ptsTime), [13.9167, 16.5, 21.9167]);
    assert.ok(frames.every((f) => f.isKey === true && f.type === 'I'));
});

test('parseSceneScores reads the scene changes of a real run', () => {
    const scenes = parseSceneScores(fixture('scenes-sintel.stderr.txt').toString());
    assert.ok(scenes.length >= 5);
    assert.deepEqual(scenes[0], { ptsTime: 16.5, score: 1 });
    assert.deepEqual(scenes[1], { ptsTime: 17.5, score: 0.342 });
    assert.ok(scenes.every((s) => s.score >= 0.3));
});

test('scale never enlarges and keeps an even height', () => {
    assert.equal(scaleFilter(null), null);
    assert.equal(scaleFilter(640), 'scale=w=min(iw\\,640):h=-2');
});

test('encoder options per format', () => {
    assert.deepEqual(encoderArgs('jpeg', 100).slice(0, 4), ['-c:v', 'mjpeg', '-q:v', '2']);
    assert.deepEqual(encoderArgs('jpeg', 1).slice(0, 4), ['-c:v', 'mjpeg', '-q:v', '31']);
    assert.deepEqual(encoderArgs('webp', 80).slice(0, 4), ['-c:v', 'libwebp', '-quality', '80']);
    assert.equal(encoderArgs('png', 80)[1], 'png');
});

test('seek arguments put -ss before the input; HLS keeps timestamps and takes the next keyframe', () => {
    const args = seekFrameArgs({ url: 'https://a.com/v.mp4', input: ['-user_agent', 'x'], seconds: 12.5, streamIndex: 0, format: 'jpeg', quality: 85, width: 640, out: '/tmp/f.jpg' });
    assert.ok(args.indexOf('-ss') < args.indexOf('-i'));
    assert.equal(args[args.indexOf('-ss') + 1], '12.500');
    assert.equal(args[args.indexOf('-map') + 1], '0:0');
    assert.equal(args[args.indexOf('-vf') + 1], 'scale=w=min(iw\\,640):h=-2');
    assert.ok(!args.includes('-copyts'));
    const hls = seekFrameArgs({ url: 'https://a.com/v.m3u8', input: [], seconds: 60.5, streamIndex: 7, format: 'jpeg', quality: 85, width: null, out: '/tmp/f.jpg', hlsStartTime: 10 });
    assert.ok(hls.includes('-copyts'));
    assert.deepEqual(hls.slice(hls.indexOf('-skip_frame'), hls.indexOf('-skip_frame') + 2), ['-skip_frame', 'nokey']);
    assert.equal(hls[hls.indexOf('-vf') + 1], "select='gte(t\\,70.4995)',showinfo");
});

test('keyframe and scene arguments', () => {
    const k = keyframeArgs({ url: 'u', input: [], start: 10, streamIndex: 0, format: 'png', quality: 85, width: null, maxFrames: 50, pattern: '/tmp/k_%05d.png' });
    assert.deepEqual(k.slice(k.indexOf('-skip_frame'), k.indexOf('-skip_frame') + 2), ['-skip_frame', 'nokey']);
    assert.equal(k[k.indexOf('-frames:v') + 1], '50');
    const fast = sceneArgs({ url: 'u', input: [], start: 0, duration: null, streamIndex: 0, threshold: 0.3, precision: 'fast' });
    assert.ok(fast.includes('bidir'));
    assert.ok(!fast.includes('-ss'));
    assert.match(fast[fast.indexOf('-vf') + 1], /select='gt\(scene\\,0\.3\)'/);
    const precise = sceneArgs({ url: 'u', input: [], start: 30, duration: 60, streamIndex: 1, threshold: 0.4, precision: 'precise' });
    assert.ok(!precise.includes('bidir'));
    assert.equal(precise[precise.indexOf('-t') + 1], '60.000');
});

test('contact sheet: one input per frame, escaped time codes, grid size', () => {
    const args = contactSheetArgs({ files: ['a.jpg', 'b.jpg', 'c.jpg'], labels: ['00:00:01.000', '00:00:02.000', '00:00:03.000'], columns: 2, tileWidth: 320, fontFile: '/f.ttf', format: 'jpeg', quality: 85, out: 's.jpg' });
    assert.equal(args.filter((a) => a === '-i').length, 3);
    const graph = args[args.indexOf('-filter_complex') + 1];
    assert.match(graph, /text='00\\:00\\:01\.000'/);
    assert.match(graph, /concat=n=3:v=1:a=0,tile=2x2/);
});

test('lastError picks the meaningful line', () => {
    assert.equal(lastError('[https @ 0x1] HTTP error 403 Forbidden\nhttps://a.com/v.mp4: Server returned 403 Forbidden (access denied)\n'), 'https://a.com/v.mp4: Server returned 403 Forbidden (access denied)');
});
