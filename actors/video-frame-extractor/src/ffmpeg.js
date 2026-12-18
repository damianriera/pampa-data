// FFmpeg command lines (pure functions, unit-tested) and a small process runner.
import { spawn } from 'node:child_process';

/** Runs ffmpeg or ffprobe. Resolves { stdout, stderr }; rejects with the last error lines on failure or timeout. */
export function runTool(cmd, args, { timeoutMs = 600000 } = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
        const out = [];
        let err = '';
        child.stdout.on('data', (d) => out.push(d));
        // Progress logs can be long (one showinfo line per frame); keep them all, they are small.
        child.stderr.on('data', (d) => { err += d; });
        const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
        child.on('error', (e) => {
            clearTimeout(timer);
            reject(new Error(e.code === 'ENOENT' ? `${cmd} is not installed` : e.message));
        });
        child.on('close', (code, signal) => {
            clearTimeout(timer);
            const stdout = Buffer.concat(out).toString('utf8');
            if (code === 0) return resolve({ stdout, stderr: err });
            if (signal === 'SIGKILL') return reject(new Error(`Timed out after ${Math.round(timeoutMs / 1000)} s`));
            reject(new Error(lastError(err) || `${cmd} exited with code ${code}`));
        });
    });
}

/** The most useful line of FFmpeg's error output. */
export function lastError(stderr) {
    const lines = String(stderr).split('\n').map((l) => l.trim()).filter(Boolean)
        .filter((l) => !/Parsed_(showinfo|metadata)|^\[(Parsed|out)|lavfi\.|Last message repeated/.test(l));
    const useful = lines.filter((l) => /error|invalid|not found|denied|forbidden|refused|timed out|no such|unable|failed|\b[45]\d\d\b/i.test(l));
    return (useful.at(-1) ?? lines.at(-1) ?? '').replace(/^\[[^\]]+\]\s*/, '').slice(0, 300);
}

/** Never upscales; "-2" keeps the aspect ratio with an even height. */
export function scaleFilter(width) {
    return width ? `scale=w=min(iw\\,${width}):h=-2` : null;
}

/** Encoder options for one image format. quality 1-100. */
export function encoderArgs(format, quality) {
    if (format === 'png') return ['-c:v', 'png', '-pix_fmt', 'rgb24'];
    if (format === 'webp') return ['-c:v', 'libwebp', '-quality', String(quality), '-pix_fmt', 'yuv420p'];
    // MJPEG qscale: 2 is best, 31 worst.
    const q = Math.round(31 - ((quality - 1) * 29) / 99);
    return ['-c:v', 'mjpeg', '-q:v', String(q), '-pix_fmt', 'yuvj420p', '-strict', 'unofficial'];
}

export const EXTENSIONS = { jpeg: 'jpg', png: 'png', webp: 'webp' };

/**
 * One frame at `seconds` (seeking before the input, so only a few frames around it are decoded).
 * HLS playlists can only seek to the start of a segment, and decoding a whole segment of HD video to reach an exact
 * frame is slow, so for them (`hlsStartTime` set) timestamps are kept, only keyframes are decoded and the first
 * keyframe at or after the time is taken; showinfo reports its real time.
 */
export function seekFrameArgs({ url, input, seconds, streamIndex, format, quality, width, out, hlsStartTime = null }) {
    const hls = hlsStartTime != null;
    const select = hls ? `select='gte(t\\,${(seconds + hlsStartTime - 0.0005).toFixed(4)})',showinfo` : null;
    const vf = [select, scaleFilter(width)].filter(Boolean).join(',');
    return [
        '-hide_banner', '-nostdin', '-nostats', '-loglevel', hls ? 'info' : 'error',
        ...(hls ? ['-skip_frame', 'nokey'] : []), '-ss', seconds.toFixed(3), ...(hls ? ['-copyts'] : []), ...input, '-i', url,
        '-map', `0:${streamIndex}`, '-an', '-sn', '-dn', '-frames:v', '1',
        ...(vf ? ['-vf', vf] : []),
        ...encoderArgs(format, quality), '-update', '1', '-y', out,
    ];
}

/** Every keyframe from `start` (decoding keyframes only), written as out_%05d.ext, with showinfo for the times. */
export function keyframeArgs({ url, input, start, streamIndex, format, quality, width, maxFrames, pattern }) {
    const vf = ['showinfo', scaleFilter(width)].filter(Boolean).join(',');
    return [
        '-hide_banner', '-nostdin', '-nostats', '-loglevel', 'info',
        '-skip_frame', 'nokey', ...(start > 0 ? ['-ss', start.toFixed(3)] : []), '-copyts', ...input, '-i', url,
        '-map', `0:${streamIndex}`, '-an', '-sn', '-dn', '-vf', vf, '-fps_mode', 'passthrough',
        '-frames:v', String(maxFrames), ...encoderArgs(format, quality), '-y', pattern,
    ];
}

/**
 * Scene detection pass: decodes the range at low resolution and prints the time and score of each scene change.
 * "fast" skips B-frames and the deblocking filter (about half the CPU; a cut can be found a few frames late or,
 * rarely, missed); "precise" decodes every frame.
 */
export function sceneArgs({ url, input, start, duration, streamIndex, threshold, precision }) {
    const fast = precision === 'fast' ? ['-skip_loop_filter', 'all', '-skip_frame', 'bidir'] : [];
    return [
        '-hide_banner', '-nostdin', '-nostats', '-loglevel', 'info',
        ...fast, ...(start > 0 ? ['-ss', start.toFixed(3)] : []), '-copyts',
        ...(duration ? ['-t', duration.toFixed(3)] : []), ...input, '-i', url,
        '-map', `0:${streamIndex}`, '-an', '-sn', '-dn',
        '-vf', `scale=w=160:h=-2,select='gt(scene\\,${threshold})',metadata=print:key=lavfi.scene_score`,
        '-fps_mode', 'passthrough', '-f', 'null', '-',
    ];
}

/** showinfo lines -> [{ n, ptsTime, isKey, type }], in output order. */
export function parseShowinfo(stderr) {
    const frames = [];
    for (const line of String(stderr).split('\n')) {
        if (!line.includes('Parsed_showinfo')) continue;
        const m = /\bn:\s*(\d+)\s.*?\bpts_time:\s*(-?[\d.]+)/.exec(line);
        if (!m) continue;
        const key = /\biskey:\s*([01])/.exec(line);
        const type = /\btype:\s*([A-Z?])/.exec(line);
        frames.push({ n: Number(m[1]), ptsTime: Number(m[2]), isKey: key ? key[1] === '1' : null, type: type ? type[1] : null });
    }
    return frames;
}

/** metadata=print lines -> [{ ptsTime, score }]. */
export function parseSceneScores(stderr) {
    const scenes = [];
    let current = null;
    for (const line of String(stderr).split('\n')) {
        if (!line.includes('Parsed_metadata')) continue;
        const t = /\bpts_time:\s*(-?[\d.]+)/.exec(line);
        if (t) {
            current = { ptsTime: Number(t[1]), score: null };
            scenes.push(current);
            continue;
        }
        const s = /lavfi\.scene_score=([\d.]+)/.exec(line);
        if (s && current) current.score = Math.round(Number(s[1]) * 1000) / 1000;
    }
    return scenes;
}

/** A grid of frames with their time codes: one FFmpeg call with one input per frame. */
export function contactSheetArgs({ files, labels, columns, tileWidth, fontFile, format, quality, out }) {
    const rows = Math.ceil(files.length / columns);
    const cols = Math.min(columns, files.length);
    const fontSize = Math.max(10, Math.round(tileWidth / 22));
    const chains = files.map((_, i) => {
        const text = String(labels[i]).replace(/[\\':]/g, (c) => `\\${c}`);
        const draw = fontFile
            ? `,drawtext=fontfile=${fontFile}:text='${text}':x=6:y=h-th-6:fontsize=${fontSize}:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=4`
            : '';
        return `[${i}:v]scale=${tileWidth}:-2,setsar=1${draw}[v${i}]`;
    });
    const graph = `${chains.join(';')};${files.map((_, i) => `[v${i}]`).join('')}concat=n=${files.length}:v=1:a=0,tile=${cols}x${rows}:padding=4:margin=4:color=black`;
    return [
        '-hide_banner', '-nostdin', '-loglevel', 'error',
        ...files.flatMap((f) => ['-i', f]),
        '-filter_complex', graph, '-frames:v', '1', ...encoderArgs(format, quality), '-update', '1', '-y', out,
    ];
}
