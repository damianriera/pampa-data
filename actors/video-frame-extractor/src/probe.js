// Checks a link before FFmpeg opens it (clear errors for web pages, 403s and missing files), then reads the video's
// metadata with ffprobe.
import { runTool } from './ffmpeg.js';

export const USER_AGENT = 'Mozilla/5.0 (compatible; pampa-data-video-frame-extractor/0.1; +https://apify.com/pampa-data)';
const HEAD_BYTES = 65536;

export class VideoError extends Error {
    constructor(message, { statusCode = null, retryable = false } = {}) {
        super(message);
        this.statusCode = statusCode;
        this.retryable = retryable;
    }
}

/** The run's own token is sent to api.apify.com only, so videos in the user's Apify storages can be read. */
export function authHeaders(url, token) {
    let hostname;
    let protocol;
    try {
        ({ hostname, protocol } = new URL(url));
    } catch {
        return {};
    }
    return token && protocol === 'https:' && hostname === 'api.apify.com' ? { authorization: `Bearer ${token}` } : {};
}

/** What the first bytes of a response are: 'hls', 'html' or 'media'. */
export function sniff(head, contentType = '') {
    const text = head.subarray(0, 512).toString('utf8').replace(/^\uFEFF/, '').trimStart();
    if (text.startsWith('#EXTM3U')) return 'hls';
    if (/^(<!doctype html|<html|<head|<body)/i.test(text) || /^text\/html/i.test(contentType)) return 'html';
    if (/^(application|text)\/(json|xml)/i.test(contentType) || /^<\?xml/i.test(text) || /^\{/.test(text)) return 'html';
    return 'media';
}

/** Total size from Content-Range ("bytes 0-65535/1234567") or Content-Length on a 200. */
export function sizeFrom(status, headers) {
    const range = /\/(\d+)\s*$/.exec(headers.get('content-range') ?? '');
    if (range) return Number(range[1]);
    const len = Number(headers.get('content-length'));
    return status === 200 && len > 0 ? len : null;
}

/** Reads the first bytes of `url`. Returns { finalUrl, kind, contentType, sizeBytes }. */
export async function preflight(url, { fetchImpl = fetch, token, timeoutMs = 30000 } = {}) {
    let res;
    try {
        res = await fetchImpl(url, {
            redirect: 'follow',
            signal: AbortSignal.timeout(timeoutMs),
            headers: { 'user-agent': USER_AGENT, accept: '*/*', range: `bytes=0-${HEAD_BYTES - 1}`, ...authHeaders(url, token) },
        });
    } catch (err) {
        const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError';
        throw new VideoError(timedOut ? 'Timed out while connecting' : `Could not connect: ${err.cause?.code ?? err.cause?.message ?? err.message}`, { retryable: true });
    }
    const finalUrl = res.url || url;
    if (res.status >= 400) {
        res.body?.cancel?.().catch(() => {});
        const hint = res.status === 401 || res.status === 403 ? ' (access denied: the video is private, the link expired, or the site blocks automated downloads)' : '';
        throw new VideoError(`HTTP ${res.status}${hint}`, { statusCode: res.status, retryable: res.status === 429 || res.status >= 500 });
    }
    const contentType = res.headers.get('content-type') ?? '';
    const sizeBytes = sizeFrom(res.status, res.headers);
    const chunks = [];
    let got = 0;
    try {
        const reader = res.body.getReader();
        while (got < 1024) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            got += value.length;
        }
        reader.cancel().catch(() => {});
    } catch { /* the first chunk is enough when the connection drops later */ }
    const head = Buffer.concat(chunks);
    if (head.length === 0) throw new VideoError('Empty response (0 bytes)', { statusCode: res.status });
    const kind = sniff(head, contentType);
    if (kind === 'html') {
        throw new VideoError('A web page, not a video file. Use the direct link to the file (ending in .mp4, .mov, .webm, .mkv or .m3u8), not the page that plays it.', { statusCode: res.status });
    }
    return { finalUrl, kind, contentType: contentType.split(';')[0].trim() || null, sizeBytes, statusCode: res.status };
}

const ratio = (s) => {
    const [a, b] = String(s ?? '').split('/').map(Number);
    return a > 0 && b > 0 ? a / b : null;
};
const round = (n, d = 3) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10 ** d) / 10 ** d);

/** Rotation in degrees from the stream's display matrix or rotate tag (phone videos). */
function rotationOf(stream) {
    const side = (stream.side_data_list ?? []).find((s) => s.rotation !== undefined);
    const r = Number(side?.rotation ?? stream.tags?.rotate ?? 0);
    return ((Math.round(r) % 360) + 360) % 360;
}

/**
 * ffprobe JSON -> video facts. Picks the video stream with the most pixels (HLS playlists list every variant), or,
 * when `preferredWidth` is set, the smallest variant at least that wide (less to download and decode).
 * Returns null when there is no video stream.
 */
export function parseProbe(json, { preferredWidth = null } = {}) {
    const streams = (json.streams ?? []).filter((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
    if (!streams.length) return null;
    const pixels = (s) => (s.width ?? 0) * (s.height ?? 0);
    let best = streams.reduce((a, b) => (pixels(b) > pixels(a) ? b : a));
    if (preferredWidth && streams.length > 1) {
        const wide = streams.filter((s) => (s.width ?? 0) >= preferredWidth);
        if (wide.length) best = wide.reduce((a, b) => (pixels(b) < pixels(a) || (pixels(b) === pixels(a) && ratio(b.avg_frame_rate) < ratio(a.avg_frame_rate)) ? b : a));
    }
    const fmt = json.format ?? {};
    const rotation = rotationOf(best);
    const swap = rotation === 90 || rotation === 270;
    const duration = Number(fmt.duration) || Number(best.duration) || null;
    const fps = ratio(best.avg_frame_rate) ?? ratio(best.r_frame_rate);
    return {
        streamIndex: best.index,
        durationSecs: round(duration),
        startTime: Number(fmt.start_time) || 0,
        width: swap ? best.height : best.width,
        height: swap ? best.width : best.height,
        rotation,
        fps: fps && fps < 1000 ? round(fps, 2) : null,
        codec: best.codec_name ?? null,
        container: fmt.format_name ?? null,
        bitrateKbps: Number(fmt.bit_rate) ? Math.round(Number(fmt.bit_rate) / 1000) : null,
        hasAudio: (json.streams ?? []).some((s) => s.codec_type === 'audio'),
        variants: streams.length,
    };
}

/** Input options for FFmpeg and ffprobe: network timeouts, reconnects, user agent, and only web protocols. */
export function inputOptions(url, token) {
    if (!/^https?:/.test(url)) return [];
    const auth = authHeaders(url, token);
    return [
        '-user_agent', USER_AGENT,
        '-rw_timeout', '30000000',
        '-reconnect', '1', '-reconnect_on_network_error', '1', '-reconnect_delay_max', '8',
        '-protocol_whitelist', 'http,https,tcp,tls,crypto',
        ...(auth.authorization ? ['-headers', `Authorization: ${auth.authorization}\r\n`] : []),
    ];
}

export async function probe(url, { token, timeoutMs = 120000, preferredWidth = null } = {}) {
    const args = ['-v', 'error', ...inputOptions(url, token), '-print_format', 'json', '-show_format', '-show_streams', url];
    let out;
    try {
        out = await runTool('ffprobe', args, { timeoutMs });
    } catch (err) {
        throw new VideoError(`Not a readable video: ${err.message}`);
    }
    let json;
    try {
        json = JSON.parse(out.stdout);
    } catch {
        throw new VideoError('Not a readable video (ffprobe gave no metadata)');
    }
    const meta = parseProbe(json, { preferredWidth });
    if (!meta) throw new VideoError('The file has no video track (audio only or not a video)');
    return meta;
}
