import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VideoError, authHeaders, inputOptions, parseProbe, preflight, sniff } from '../src/probe.js';
import { fetchStub, fixture } from './helpers.js';

test('parseProbe: Sintel trailer MP4', () => {
    const v = parseProbe(JSON.parse(fixture('probe-sintel-mp4.json')));
    assert.equal(v.streamIndex, 0);
    assert.equal(v.width, 854);
    assert.equal(v.height, 480);
    assert.equal(v.fps, 24);
    assert.equal(v.codec, 'h264');
    assert.equal(v.durationSecs, 52.208);
    assert.equal(v.startTime, 0);
    assert.equal(v.hasAudio, true);
});

test('parseProbe: HLS playlist picks the largest variant and keeps the start offset', () => {
    const v = parseProbe(JSON.parse(fixture('probe-mux-hls.json')));
    assert.equal(v.width, 1920);
    assert.equal(v.height, 1080);
    assert.equal(v.startTime, 10);
    assert.equal(v.durationSecs, 634.584);
    assert.equal(v.variants, 5);
    const small = parseProbe(JSON.parse(fixture('probe-mux-hls.json')), { preferredWidth: 640 });
    assert.deepEqual([small.width, small.height], [848, 480]);
    assert.equal(parseProbe(JSON.parse(fixture('probe-mux-hls.json')), { preferredWidth: 4000 }).width, 1920);
});

test('parseProbe: rotated phone video swaps width and height; audio only is null', () => {
    const json = { format: { duration: '3' }, streams: [{ index: 0, codec_type: 'video', width: 1920, height: 1080, avg_frame_rate: '30/1', side_data_list: [{ rotation: -90 }] }] };
    const v = parseProbe(json);
    assert.deepEqual([v.width, v.height, v.rotation], [1080, 1920, 270]);
    assert.equal(parseProbe({ format: {}, streams: [{ codec_type: 'audio' }] }), null);
});

test('sniff tells videos, playlists and web pages apart', () => {
    assert.equal(sniff(fixture('bbb-360p-4s.mp4').subarray(0, 1024), 'video/mp4'), 'media');
    assert.equal(sniff(Buffer.from('#EXTM3U\n#EXT-X-VERSION:3\n'), 'audio/mpegurl'), 'hls');
    assert.equal(sniff(fixture('page.html'), 'text/html; charset=utf-8'), 'html');
    assert.equal(sniff(Buffer.from('<?xml version="1.0"?><Error><Code>AccessDenied</Code></Error>'), 'application/xml'), 'html');
});

test('preflight: size from Content-Range, clear errors for pages and 403', async () => {
    const video = fixture('bbb-360p-4s.mp4');
    const fetchImpl = fetchStub({
        'https://cdn.example.com/v.mp4': { status: 206, body: video.subarray(0, 65536), headers: { 'content-type': 'video/mp4', 'content-range': `bytes 0-65535/${video.length}` } },
        'https://cdn.example.com/page': { body: fixture('page.html'), headers: { 'content-type': 'text/html' } },
        'https://cdn.example.com/private.mp4': { status: 403, body: 'denied' },
    });
    const ok = await preflight('https://cdn.example.com/v.mp4', { fetchImpl });
    assert.equal(ok.kind, 'media');
    assert.equal(ok.sizeBytes, video.length);
    await assert.rejects(preflight('https://cdn.example.com/page', { fetchImpl }), /web page, not a video/);
    await assert.rejects(preflight('https://cdn.example.com/private.mp4', { fetchImpl }), (err) => err instanceof VideoError && /403.*access denied/.test(err.message));
});

test('the run token goes to api.apify.com only', () => {
    assert.deepEqual(authHeaders('https://api.apify.com/v2/key-value-stores/x/records/v.mp4', 't'), { authorization: 'Bearer t' });
    assert.deepEqual(authHeaders('https://cdn.example.com/v.mp4', 't'), {});
    assert.ok(inputOptions('https://api.apify.com/v2/x', 't').includes('Authorization: Bearer t\r\n'));
    assert.ok(!inputOptions('https://cdn.example.com/v.mp4', 't').includes('-headers'));
    assert.deepEqual(inputOptions('/tmp/local.mp4', 't'), []);
    assert.equal(inputOptions('https://a.com/v.mp4')[inputOptions('https://a.com/v.mp4').indexOf('-protocol_whitelist') + 1], 'http,https,tcp,tls,crypto');
});
