// Which moments of a video to capture, for the modes that seek (interval, count, timestamps) and for scenes.

const ms = (s) => Math.round(s * 1000) / 1000;

/**
 * The time range to work on: [start, end) clipped to the video. A frame exactly at the end does not exist, so the
 * last usable moment is one frame before it.
 */
export function rangeOf(video, input) {
    const duration = video.durationSecs ?? null;
    const frame = video.fps ? 1 / video.fps : 0.04;
    const start = input.startTime ?? 0;
    let end = input.endTime ?? duration;
    if (duration != null && end != null) end = Math.min(end, duration);
    return { start, end, lastFrame: end != null ? Math.max(start, end - frame) : null };
}

/**
 * Returns { times: [seconds], skipped: [{ value, reason }] } for interval, count and timestamps modes.
 * Times are sorted, unique to the millisecond and capped at maxFramesPerVideo.
 */
export function planTimes(video, input) {
    const { start, end, lastFrame } = rangeOf(video, input);
    const skipped = [];
    let times = [];
    if (input.mode !== 'timestamps' && end == null) {
        return { times: [], skipped: [{ value: null, reason: 'The video has no known duration (a live stream?). Use "timestamps" mode with times in seconds.' }] };
    }
    if (end != null && start >= end) {
        return { times: [], skipped: [{ value: start, reason: `"Start time" is after the end of the video (${ms(video.durationSecs)} s)` }] };
    }
    if (input.mode === 'interval') {
        for (let t = start; t <= lastFrame + 1e-6 && times.length < input.maxFramesPerVideo; t += input.intervalSeconds) times.push(t);
    } else if (input.mode === 'count') {
        const n = Math.min(input.frameCount, input.maxFramesPerVideo);
        const span = end - start;
        for (let i = 0; i < n; i++) times.push(start + ((i + 0.5) * span) / n);
    } else if (input.mode === 'timestamps') {
        for (const t of input.timestamps) {
            let seconds = t.seconds;
            if (t.percent !== undefined) {
                if (video.durationSecs == null) {
                    skipped.push({ value: `${t.percent}%`, reason: 'The video has no known duration, so a percentage cannot be used' });
                    continue;
                }
                seconds = Math.min((t.percent / 100) * video.durationSecs, lastFrame ?? Infinity);
            }
            if (video.durationSecs != null && seconds > video.durationSecs) {
                skipped.push({ value: seconds, reason: `After the end of the video (${ms(video.durationSecs)} s)` });
                continue;
            }
            times.push(Math.min(seconds, lastFrame ?? seconds));
        }
    }
    times = [...new Set(times.map(ms))].sort((a, b) => a - b);
    if (times.length > input.maxFramesPerVideo) {
        skipped.push({ value: null, reason: `${times.length - input.maxFramesPerVideo} time(s) over "Max frames per video" were left out` });
        times = times.slice(0, input.maxFramesPerVideo);
    }
    return { times, skipped };
}

/**
 * Scene changes -> the frames to save: the first frame of the range (the first scene) plus each change, at most
 * `max`. When there are more changes than that, the strongest ones are kept, in time order.
 */
export function pickScenes(scenes, { start, startTime = 0, max }) {
    const list = scenes.map((s) => ({ time: ms(Math.max(0, s.ptsTime - startTime)), score: s.score }));
    if (!list.length || list[0].time > start + 0.5) list.unshift({ time: ms(start), score: null });
    if (list.length <= max) return list;
    const first = list[0];
    const rest = list.slice(1).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, max - 1);
    return [first, ...rest.sort((a, b) => a.time - b.time)];
}

/** Started minutes of video analysed in scene mode (what the scene-detection event charges). */
export function sceneMinutes(start, end) {
    return Math.max(1, Math.ceil((end - start) / 60 - 1e-9));
}

/** Evenly spread subset of `items` (for a contact sheet with at most `max` tiles). */
export function spread(items, max) {
    if (items.length <= max) return items;
    return Array.from({ length: max }, (_, i) => items[Math.floor((i * items.length) / max)]);
}
