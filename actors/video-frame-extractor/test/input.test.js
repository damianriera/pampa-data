import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, isPlatformHost, normalizeInput, parseTime, timecode, toUrl } from '../src/input.js';

test('parseTime reads seconds, clock times, h/m/s and percentages', () => {
    assert.deepEqual(parseTime(90), { seconds: 90 });
    assert.deepEqual(parseTime('90.5'), { seconds: 90.5 });
    assert.deepEqual(parseTime('1:30'), { seconds: 90 });
    assert.deepEqual(parseTime('01:02:03.5'), { seconds: 3723.5 });
    assert.deepEqual(parseTime('1m30s'), { seconds: 90 });
    assert.deepEqual(parseTime('1h2m'), { seconds: 3720 });
    assert.deepEqual(parseTime('50%'), { percent: 50 });
    assert.equal(parseTime('1:75'), null);
    assert.equal(parseTime('150%'), null);
    assert.equal(parseTime('soon'), null);
    assert.equal(parseTime(-1), null);
});

test('timecode formats hours, minutes, seconds and milliseconds', () => {
    assert.equal(timecode(0), '00:00:00.000');
    assert.equal(timecode(83.5), '00:01:23.500');
    assert.equal(timecode(3723.0416), '01:02:03.042');
});

test('toUrl and platform links', () => {
    assert.equal(toUrl('cdn.example.com/a.mp4').href, 'https://cdn.example.com/a.mp4');
    assert.equal(toUrl('http://localhost/a.mp4'), null);
    assert.equal(toUrl('ftp://x.com/a.mp4'), null);
    assert.ok(isPlatformHost('www.youtube.com'));
    assert.ok(isPlatformHost('m.youtube.com'));
    assert.ok(isPlatformHost('vimeo.com'));
    assert.ok(!isPlatformHost('player.vimeocdn.com'));
    assert.ok(!isPlatformHost('notyoutube.com'));
});

test('normalizeInput defaults', () => {
    const input = normalizeInput({ urls: ['https://cdn.example.com/a.mp4', 'https://cdn.example.com/a.mp4', 'https://youtu.be/xyz', 'nope'] });
    assert.deepEqual([...input.urls.keys()], ['https://cdn.example.com/a.mp4']);
    assert.equal(input.invalid.length, 2);
    assert.match(input.invalid[0].error, /forbid downloading/);
    assert.equal(input.mode, 'interval');
    assert.equal(input.intervalSeconds, 10);
    assert.equal(input.format, 'jpeg');
    assert.equal(input.quality, 85);
    assert.equal(input.width, null);
    assert.equal(input.sceneThreshold, 0.3);
    assert.equal(input.maxFramesPerVideo, 100);
    assert.equal(input.startTime, 0);
    assert.equal(input.endTime, null);
});

test('normalizeInput accepts objects from the requestListSources editor and jpg', () => {
    const input = normalizeInput({ urls: [{ url: 'https://cdn.example.com/a.mp4' }], format: 'jpg', mode: 'timestamps', timestamps: ['0:05', '50%'] });
    assert.equal(input.urls.size, 1);
    assert.equal(input.format, 'jpeg');
    assert.deepEqual(input.timestamps, [{ seconds: 5 }, { percent: 50 }]);
});

test('normalizeInput rejects bad values', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ urls: ['https://youtube.com/watch?v=1'] }), /forbid downloading/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.mp4'], mode: 'random' }), /mode/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.mp4'], mode: 'timestamps' }), /at least one time/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.mp4'], mode: 'timestamps', timestamps: ['later'] }), /cannot read "later"/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.mp4'], startTime: '1:00', endTime: '0:30' }), /after "Start time"/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.mp4'], format: 'gif' }), /format/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.mp4'], datasetId: 'abc' }), /URL field/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.mp4'], keyPrefix: 'a/b' }), /keyPrefix/);
});
