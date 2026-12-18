export class InputError extends Error {}

export const MAX_VIDEOS = 1000;
export const MODES = ['interval', 'count', 'timestamps', 'keyframes', 'scenes'];
export const FORMATS = ['jpeg', 'png', 'webp'];

// Pages of video platforms: their terms forbid downloading, and the links are web pages, not video files.
const PLATFORM_HOSTS = [
    'youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com', 'facebook.com', 'fb.watch', 'vimeo.com', 'x.com',
    'twitter.com', 'twitch.tv', 'dailymotion.com', 'reddit.com', 'snapchat.com', 'linkedin.com', 'pinterest.com',
];

/** True for youtube.com, m.youtube.com and so on. */
export function isPlatformHost(hostname) {
    const host = hostname.toLowerCase().replace(/^www\./, '');
    return PLATFORM_HOSTS.some((p) => host === p || host.endsWith(`.${p}`));
}

/** "example.com/a.mp4" -> URL. Returns null for values that are not public web addresses. */
export function toUrl(value) {
    if (typeof value !== 'string') return null;
    let s = value.trim();
    if (!s) return null;
    if (s.startsWith('//')) s = `https:${s}`;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
    let url;
    try {
        url = new URL(s);
    } catch {
        return null;
    }
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const host = url.hostname;
    if (!host.includes('.') || host.endsWith('.') || /^[\d.]+$/.test(host) || host.startsWith('[')) return null;
    if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) return null;
    url.hash = '';
    return url;
}

/**
 * A time in a video: 90, "90", "90.5", "1:30", "01:30.5", "1:02:03", "1m30s", or "50%" (of the duration).
 * Returns { seconds } or { percent }, or null when the value cannot be read.
 */
export function parseTime(value) {
    if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? { seconds: value } : null;
    const s = String(value ?? '').trim().toLowerCase();
    if (!s) return null;
    let m = /^(\d+(?:\.\d+)?)\s*%$/.exec(s);
    if (m) {
        const percent = Number(m[1]);
        return percent <= 100 ? { percent } : null;
    }
    m = /^(\d+(?:\.\d+)?)\s*s?$/.exec(s);
    if (m) return { seconds: Number(m[1]) };
    m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(s);
    if (m) {
        const [h, min, sec] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])];
        if (sec >= 60 || (m[1] !== undefined && min >= 60)) return null;
        return { seconds: h * 3600 + min * 60 + sec };
    }
    m = /^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+(?:\.\d+)?)s)?$/.exec(s);
    if (m && (m[1] || m[2] || m[3])) return { seconds: Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) };
    return null;
}

/** Seconds -> "00:01:23.500". */
export function timecode(seconds) {
    const ms = Math.round(seconds * 1000);
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = (ms % 60000) / 1000;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

/** Key-value store keys allow letters, digits and !-_.'() only. */
export function cleanKey(value, name, max = 100) {
    const s = String(value ?? '').trim();
    if (!s) return '';
    if (s.length > max || !/^[a-zA-Z0-9!\-_.'()]+$/.test(s)) {
        throw new InputError(`"${name}" may only use letters, digits and ! - _ . ' ( ), up to ${max} characters.`);
    }
    return s;
}

function listOf(raw, keys) {
    const values = [];
    for (const key of keys) {
        const v = raw[key];
        if (v == null || v === '') continue;
        const list = Array.isArray(v) ? v : (typeof v === 'string' ? v.split(/[\s,]+/) : null);
        if (!list) throw new InputError(`"${key}" must be a list.`);
        for (const item of list) values.push(typeof item === 'object' && item ? item.url : item);
    }
    return values;
}

/**
 * Adds valid, new URLs to `urls` (a Map url -> meta), and invalid or platform links to `invalid` ({ url, error }).
 * Returns how many were added.
 */
export function addUrls(values, urls, invalid, meta = () => ({})) {
    let added = 0;
    for (const value of values) {
        const url = toUrl(value);
        if (!url) {
            if (value != null && String(value).trim()) invalid.push({ url: String(value).slice(0, 300), error: 'Not a valid public web address' });
            continue;
        }
        if (isPlatformHost(url.hostname)) {
            invalid.push({ url: url.href, error: `${url.hostname} links are not supported: video platforms forbid downloading in their terms. Use a direct link to your own video file.` });
            continue;
        }
        if (urls.has(url.href)) continue;
        urls.set(url.href, meta(value));
        added++;
    }
    return added;
}

export function normalizeInput(raw = {}) {
    const int = (name, d, min, max) => {
        const v = raw[name];
        if (v === undefined || v === null || v === '') return d;
        const n = Number(v);
        if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`"${name}" must be a whole number from ${min} to ${max}.`);
        return n;
    };
    const num = (name, d, min, max) => {
        const v = raw[name];
        if (v === undefined || v === null || v === '') return d;
        const n = Number(v);
        if (!Number.isFinite(n) || n < min || n > max) throw new InputError(`"${name}" must be a number from ${min} to ${max}.`);
        return n;
    };
    const bool = (v, d) => (v === undefined || v === null ? d : Boolean(v));
    const time = (name) => {
        const v = raw[name];
        if (v === undefined || v === null || v === '') return null;
        const t = parseTime(v);
        if (!t || t.percent !== undefined) throw new InputError(`"${name}" must be a time like 90, 1:30 or 00:01:30.5.`);
        return t.seconds;
    };

    const datasetId = raw.datasetId == null ? '' : String(raw.datasetId).trim();
    const urlFields = String(raw.urlField ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (datasetId && urlFields.length === 0) throw new InputError('Set "URL field" to the dataset field that holds the video links, for example "url" or "videoUrl".');
    if (urlFields.some((f) => !/^[\w$-]+(\.[\w$-]+)*$/.test(f))) throw new InputError('"URL field" must be field names like "url" or "media.videoUrl", separated by commas.');

    const values = listOf(raw, ['urls', 'videoUrls', 'startUrls']);
    if (values.length === 0 && !datasetId) throw new InputError('Add at least one direct video link to "Video URLs", or pick a dataset to read the links from.');

    const urls = new Map();
    const invalid = [];
    addUrls(values, urls, invalid, () => ({ source: 'input' }));
    if (urls.size > MAX_VIDEOS) throw new InputError(`At most ${MAX_VIDEOS} videos per run (got ${urls.size}). Split them into several runs.`);
    if (urls.size === 0 && !datasetId) throw new InputError(`None of the values can be used: ${invalid.slice(0, 3).map((f) => `${f.url} (${f.error})`).join('; ')}`);

    const mode = String(raw.mode ?? 'interval').toLowerCase();
    if (!MODES.includes(mode)) throw new InputError(`"mode" must be one of: ${MODES.join(', ')}.`);

    let timestamps = [];
    if (mode === 'timestamps') {
        const list = Array.isArray(raw.timestamps) ? raw.timestamps : String(raw.timestamps ?? '').split(/[\s,;]+/);
        const items = list.map((v) => (typeof v === 'object' && v ? v.url ?? v.value : v)).filter((v) => String(v ?? '').trim() !== '');
        if (items.length === 0) throw new InputError('Mode "timestamps" needs at least one time in "Timestamps", for example 0:05, 1:30 or 50%.');
        for (const item of items) {
            const t = parseTime(item);
            if (!t) throw new InputError(`"Timestamps": cannot read "${item}". Use seconds (90), minutes:seconds (1:30), hours (1:02:03) or a percentage (50%).`);
            timestamps.push(t);
        }
        if (timestamps.length > 5000) throw new InputError('"Timestamps": at most 5,000 times.');
    }

    const startTime = time('startTime') ?? 0;
    const endTime = time('endTime');
    if (endTime !== null && endTime <= startTime) throw new InputError('"End time" must be after "Start time".');

    const format = String(raw.format ?? 'jpeg').toLowerCase().replace(/^jpg$/, 'jpeg');
    if (!FORMATS.includes(format)) throw new InputError(`"format" must be one of: ${FORMATS.join(', ')}.`);

    const storeName = raw.keyValueStoreName == null ? '' : String(raw.keyValueStoreName).trim();
    if (storeName && !/^[a-zA-Z0-9-]{1,63}$/.test(storeName)) {
        throw new InputError('"keyValueStoreName" may only use letters, digits and "-", up to 63 characters.');
    }

    const scenePrecision = String(raw.scenePrecision ?? 'fast').toLowerCase();
    if (!['fast', 'precise'].includes(scenePrecision)) throw new InputError('"scenePrecision" must be "fast" or "precise".');

    return {
        urls,
        invalid,
        datasetId,
        urlFields,
        maxItems: int('maxItems', MAX_VIDEOS, 1, MAX_VIDEOS),
        mode,
        intervalSeconds: num('intervalSeconds', 10, 0.5, 86400),
        frameCount: int('frameCount', 10, 1, 1000),
        timestamps,
        sceneThreshold: int('sceneThreshold', 30, 5, 95) / 100,
        scenePrecision,
        startTime,
        endTime,
        maxFramesPerVideo: int('maxFramesPerVideo', 100, 1, 5000),
        format,
        quality: int('quality', 85, 1, 100),
        width: int('width', null, 16, 7680),
        contactSheet: bool(raw.contactSheet, false),
        contactSheetColumns: int('contactSheetColumns', 5, 1, 10),
        contactSheetTileWidth: int('contactSheetTileWidth', 320, 80, 960),
        keyPrefix: cleanKey(raw.keyPrefix, 'keyPrefix'),
        keyValueStoreName: storeName,
        maxConcurrency: int('maxConcurrency', 2, 1, 10),
        timeoutSecs: int('timeoutSecs', 900, 30, 7200),
    };
}
