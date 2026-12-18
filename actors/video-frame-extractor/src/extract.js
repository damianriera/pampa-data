// One video -> frames saved to the key-value store, one dataset row per frame (pushed through deps.emit).
import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
    EXTENSIONS, contactSheetArgs, keyframeArgs, parseSceneScores, parseShowinfo, runTool, sceneArgs, seekFrameArgs,
} from './ffmpeg.js';
import { CONTENT_TYPES, imageSize } from './image.js';
import { timecode } from './input.js';
import { pickScenes, planTimes, rangeOf, sceneMinutes, spread } from './plan.js';
import { VideoError, inputOptions, preflight, probe } from './probe.js';

export const MAX_SHEET_TILES = 100;
const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/** "https://x.com/media/My Clip (1).mp4?sig=..." -> "My-Clip-(1)". */
export function stemOf(url, fallback) {
    let last = '';
    try {
        last = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() ?? '');
    } catch { /* keep the fallback */ }
    const s = last.replace(/\.[a-z0-9]{1,5}$/i, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9!\-_.'()]+/g, '-').replace(/-{2,}/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60);
    return s || fallback;
}

export function frameKey({ prefix = '', videoIndex, stem, frameNumber, seconds, ext }) {
    return `${prefix}v${videoIndex}-${stem}-${String(frameNumber).padStart(4, '0')}-${timecode(seconds).replace(/:/g, '-')}.${ext}`;
}

async function withRetries(fn, { retries = 2, baseDelayMs = 1500 } = {}) {
    for (let attempt = 0; ; attempt++) {
        try {
            return await fn();
        } catch (err) {
            if (!(err instanceof VideoError) || !err.retryable || attempt >= retries) throw err;
            await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
        }
    }
}

/** Runs `fn` over `items` with at most `n` at a time, keeping the result order. */
async function mapLimit(items, n, fn) {
    const results = new Array(items.length);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
        while (next < items.length) {
            const i = next++;
            results[i] = await fn(items[i], i);
        }
    }));
    return results;
}

/** Seeks to each time and saves one frame per time. Returns [{ time, file }] and adds missing ones to `skipped`. */
async function seekFrames(times, ctx, skipped) {
    const { url, input, video, dir, ext, timeoutMs, extra } = ctx;
    const results = await mapLimit(times, 2, async (time, i) => {
        const file = join(dir, `s_${String(i + 1).padStart(5, '0')}.${ext}`);
        const args = seekFrameArgs({ url, input: extra, seconds: time, streamIndex: video.streamIndex, format: input.format, quality: input.quality, width: input.width, out: file, hlsStartTime: ctx.hls ? video.startTime : null });
        for (let attempt = 0; ; attempt++) {
            try {
                const { stderr } = await runTool('ffmpeg', args, { timeoutMs });
                await readFile(file);
                if (!ctx.hls) return { time, file };
                // HLS: the keyframe taken can be up to a few seconds after the time asked for.
                const shown = parseShowinfo(stderr)[0];
                return { time: shown ? round(Math.max(0, shown.ptsTime - video.startTime)) : time, requested: time, file };
            } catch (err) {
                if (attempt >= 1) {
                    skipped.push({ value: round(time), reason: err.code === 'ENOENT' ? 'No frame at this time (past the last frame?)' : err.message });
                    return null;
                }
            }
        }
    });
    const frames = [];
    for (const f of results) {
        if (!f) continue;
        if (frames.length && frames.at(-1).time === f.time) {
            skipped.push({ value: f.requested ?? f.time, reason: `Same keyframe as the previous time (${timecode(f.time)}); HLS streams are captured at keyframes` });
            await rm(f.file, { force: true });
            continue;
        }
        frames.push(f);
    }
    return frames;
}

/**
 * deps: { tmpDir, token, fetchImpl, fontFile, save(key, buffer, contentType) -> url, emit(row) -> { stop },
 *         sceneBudget() -> max scene minutes still allowed (Infinity when no limit), chargeScenes(count) -> { stop } }
 * Returns { saved, failure, skipped, stop }.
 */
export async function processVideo(url, meta, input, deps) {
    const skipped = [];
    const dir = join(deps.tmpDir, `v${meta.index}`);
    await mkdir(dir, { recursive: true });
    try {
        return await run(url, meta, input, deps, dir, skipped);
    } catch (err) {
        return { saved: 0, failure: { url, statusCode: err.statusCode ?? null, error: err.message, ...sourceOf(meta) }, skipped: skipped.map((s) => ({ url, ...s })), stop: false };
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}

async function run(url, meta, input, deps, dir, skipped) {
    const head = await withRetries(() => preflight(url, { fetchImpl: deps.fetchImpl, token: deps.token }));
    const video = await probe(url, { token: deps.token, timeoutMs: 120000, preferredWidth: input.width });
    const ext = EXTENSIONS[input.format];
    const extra = inputOptions(url, deps.token);
    const timeoutMs = input.timeoutSecs * 1000;
    const ctx = { url, input, video, dir, ext, timeoutMs, extra, hls: head.kind === 'hls' };
    const { start, end } = rangeOf(video, input);
    let stop = false;

    let frames;
    if (input.mode === 'keyframes') {
        if (end != null && start >= end) throw new VideoError(`"Start time" is after the end of the video (${video.durationSecs} s)`);
        const pattern = join(dir, `k_%05d.${ext}`);
        const args = keyframeArgs({
            url, input: extra, start, streamIndex: video.streamIndex, format: input.format, quality: input.quality, width: input.width,
            maxFrames: input.maxFramesPerVideo + 3, pattern,
        });
        if (input.endTime != null) args.splice(args.indexOf('-copyts') + 1, 0, '-t', (end - start + 1).toFixed(3));
        const { stderr } = await runTool('ffmpeg', args, { timeoutMs });
        const info = parseShowinfo(stderr);
        const files = (await readdir(dir)).filter((f) => f.startsWith('k_')).sort();
        frames = files.map((f, i) => ({ file: join(dir, f), time: round(Math.max(0, (info[i]?.ptsTime ?? NaN) - video.startTime)), isKeyframe: true }))
            .filter((f) => Number.isFinite(f.time) && f.time >= start - 0.001 && (end == null || f.time < end))
            .slice(0, input.maxFramesPerVideo);
    } else if (input.mode === 'scenes') {
        if (end == null) throw new VideoError('The video has no known duration (a live stream?), so scenes cannot be detected. Use "timestamps" mode.');
        if (start >= end) throw new VideoError(`"Start time" is after the end of the video (${video.durationSecs} s)`);
        const perMinute = input.scenePrecision === 'precise' ? 2 : 1;
        const minutes = sceneMinutes(start, end) * perMinute;
        if (deps.sceneBudget() < minutes) {
            return { saved: 0, failure: { url, error: 'Skipped: scene detection for this video would go over the maximum cost you set for the run', ...sourceOf(meta) }, skipped: [], stop: true };
        }
        const { stderr } = await runTool('ffmpeg', sceneArgs({
            url, input: extra, start, duration: input.endTime != null ? end - start : null, streamIndex: video.streamIndex,
            threshold: input.sceneThreshold, precision: input.scenePrecision,
        }), { timeoutMs });
        const scenes = pickScenes(parseSceneScores(stderr), { start, startTime: video.startTime, max: input.maxFramesPerVideo })
            .filter((s) => s.time >= start - 0.001 && s.time < end);
        const charged = await deps.chargeScenes(minutes);
        if (charged.stop) stop = true;
        const saved = await seekFrames(scenes.map((s) => s.time), ctx, skipped);
        const scoreOf = new Map(scenes.map((s) => [s.time, s.score]));
        frames = saved.map((f) => ({ ...f, sceneScore: scoreOf.get(f.requested ?? f.time) ?? null }));
    } else {
        const plan = planTimes(video, input);
        skipped.push(...plan.skipped);
        frames = await seekFrames(plan.times, ctx, skipped);
    }
    if (!frames.length) {
        throw new VideoError(skipped.length ? `No frame could be saved: ${skipped[0].reason}` : 'No frame could be saved (no keyframes or scenes in the chosen range)');
    }

    const stem = stemOf(head.finalUrl ?? url, `video-${meta.index}`);
    let contactSheetUrl = null;
    if (input.contactSheet) {
        const tiles = spread(frames, MAX_SHEET_TILES);
        const out = join(dir, `sheet.${ext}`);
        try {
            await runTool('ffmpeg', contactSheetArgs({
                files: tiles.map((f) => f.file), labels: tiles.map((f) => timecode(f.time)), columns: input.contactSheetColumns,
                tileWidth: input.contactSheetTileWidth, fontFile: deps.fontFile, format: input.format, quality: input.quality, out,
            }), { timeoutMs });
            contactSheetUrl = await deps.save(`${input.keyPrefix}v${meta.index}-${stem}-contact-sheet.${ext}`, await readFile(out), CONTENT_TYPES[input.format]);
        } catch (err) {
            skipped.push({ value: 'contact sheet', reason: `Could not make the contact sheet: ${err.message}` });
        }
    }

    const videoInfo = {
        durationSecs: video.durationSecs,
        width: video.width,
        height: video.height,
        fps: video.fps,
        codec: video.codec,
        container: video.container,
        bitrateKbps: video.bitrateKbps,
        hasAudio: video.hasAudio,
        sizeMb: head.sizeBytes ? round(head.sizeBytes / 1048576, 2) : null,
        isHls: head.kind === 'hls',
    };
    let saved = 0;
    for (const [i, frame] of frames.entries()) {
        const buffer = await readFile(frame.file);
        const key = frameKey({ prefix: input.keyPrefix, videoIndex: meta.index, stem, frameNumber: i + 1, seconds: frame.time, ext });
        let imageUrl;
        try {
            imageUrl = await deps.save(key, buffer, CONTENT_TYPES[input.format]);
        } catch (err) {
            skipped.push({ value: round(frame.time), reason: `Could not save the image: ${err.message}` });
            continue;
        }
        const { width, height } = imageSize(buffer);
        const res = await deps.emit({
            videoUrl: url,
            imageUrl,
            frameNumber: i + 1,
            timestamp: frame.time,
            timecode: timecode(frame.time),
            ...(frame.requested !== undefined && frame.requested !== frame.time ? { requestedTimestamp: frame.requested } : {}),
            mode: input.mode,
            ...(frame.sceneScore !== undefined ? { sceneScore: frame.sceneScore } : {}),
            ...(frame.isKeyframe ? { isKeyframe: true } : {}),
            key,
            format: input.format,
            width,
            height,
            bytes: buffer.length,
            contactSheetUrl,
            video: videoInfo,
            ...sourceOf(meta),
            extractedAt: new Date().toISOString(),
        });
        saved++;
        await rm(frame.file, { force: true });
        if (res?.stop) {
            stop = true;
            break;
        }
    }
    return { saved, failure: null, skipped: skipped.map((s) => ({ url, ...s })), stop };
}

function sourceOf(meta) {
    if (meta.source !== 'dataset') return {};
    return { datasetItemIndex: meta.itemIndex, datasetField: meta.field };
}
