import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput } from '../src/input.js';
import { pickScenes, planTimes, sceneMinutes, spread } from '../src/plan.js';

// Facts of the Sintel trailer (480p MP4) as ffprobe reports them (test/fixtures/probe-sintel-mp4.json).
const sintel = { durationSecs: 52.208, fps: 24, startTime: 0 };
const base = { urls: ['https://download.blender.org/durian/trailer/sintel_trailer-480p.mp4'] };

test('interval mode: every N seconds, never at or after the end', () => {
    const { times } = planTimes(sintel, normalizeInput({ ...base, intervalSeconds: 10 }));
    assert.deepEqual(times, [0, 10, 20, 30, 40, 50]);
    const ten = planTimes({ durationSecs: 10, fps: 30, startTime: 0 }, normalizeInput({ ...base, intervalSeconds: 5 }));
    assert.deepEqual(ten.times, [0, 5]);
});

test('interval mode honours start, end and the frame cap', () => {
    const { times } = planTimes(sintel, normalizeInput({ ...base, intervalSeconds: 1, startTime: '0:20', endTime: 30, maxFramesPerVideo: 5 }));
    assert.deepEqual(times, [20, 21, 22, 23, 24]);
});

test('count mode: evenly spaced in the middle of equal slices', () => {
    const { times } = planTimes({ durationSecs: 100, fps: 25, startTime: 0 }, normalizeInput({ ...base, mode: 'count', frameCount: 4 }));
    assert.deepEqual(times, [12.5, 37.5, 62.5, 87.5]);
});

test('timestamps mode: percentages, sorting, and times after the end are reported', () => {
    const { times, skipped } = planTimes(sintel, normalizeInput({ ...base, mode: 'timestamps', timestamps: ['1:30', '50%', '0:05', '100%', '0:05'] }));
    assert.deepEqual(times, [5, 26.104, 52.166]);
    assert.equal(skipped.length, 1);
    assert.match(skipped[0].reason, /After the end/);
});

test('a live stream without a duration needs timestamps', () => {
    const { times, skipped } = planTimes({ durationSecs: null, fps: 30, startTime: 0 }, normalizeInput(base));
    assert.deepEqual(times, []);
    assert.match(skipped[0].reason, /no known duration/);
});

test('pickScenes adds the opening frame and keeps the strongest changes when capped', () => {
    const scenes = [{ ptsTime: 16.5, score: 1 }, { ptsTime: 17.5, score: 0.342 }, { ptsTime: 25.875, score: 0.665 }, { ptsTime: 28, score: 0.649 }];
    assert.deepEqual(pickScenes(scenes, { start: 0, max: 100 }).map((s) => s.time), [0, 16.5, 17.5, 25.875, 28]);
    assert.deepEqual(pickScenes(scenes, { start: 0, max: 3 }).map((s) => s.time), [0, 16.5, 25.875]);
    // HLS streams start at 10 s: times are made relative to the start of the video.
    assert.deepEqual(pickScenes([{ ptsTime: 72, score: 0.6 }], { start: 60, startTime: 10, max: 5 }), [{ time: 60, score: null }, { time: 62, score: 0.6 }]);
});

test('sceneMinutes counts started minutes', () => {
    assert.equal(sceneMinutes(0, 52.2), 1);
    assert.equal(sceneMinutes(0, 60), 1);
    assert.equal(sceneMinutes(0, 60.5), 2);
    assert.equal(sceneMinutes(30, 30.1), 1);
});

test('spread picks evenly from a long list', () => {
    assert.deepEqual(spread([1, 2, 3], 5), [1, 2, 3]);
    assert.deepEqual(spread([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 5), [0, 2, 4, 6, 8]);
});
