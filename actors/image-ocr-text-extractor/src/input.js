export class InputError extends Error {}

export const MAX_URLS = 10000;

/** Tesseract code -> name. The trained data for each one is bundled in the Docker image (tesseract.js-data, best_int). */
export const LANGUAGES = {
    eng: 'English',
    spa: 'Spanish',
    por: 'Portuguese',
    fra: 'French',
    deu: 'German',
    ita: 'Italian',
    nld: 'Dutch',
    pol: 'Polish',
    swe: 'Swedish',
    dan: 'Danish',
    nor: 'Norwegian',
    fin: 'Finnish',
    tur: 'Turkish',
    rus: 'Russian',
    ukr: 'Ukrainian',
    ces: 'Czech',
    ron: 'Romanian',
    hun: 'Hungarian',
    vie: 'Vietnamese',
    ind: 'Indonesian',
    chi_sim: 'Chinese (Simplified)',
    chi_tra: 'Chinese (Traditional)',
    jpn: 'Japanese',
    kor: 'Korean',
    ara: 'Arabic',
    hin: 'Hindi',
};

/** Tesseract cannot load two of these large models together in one worker. */
const CJK = ['chi_sim', 'chi_tra', 'jpn', 'kor'];

/** Common two-letter and English names people type, mapped to Tesseract codes. */
const ALIASES = {
    en: 'eng', english: 'eng', es: 'spa', spanish: 'spa', pt: 'por', portuguese: 'por', fr: 'fra', french: 'fra',
    de: 'deu', german: 'deu', it: 'ita', italian: 'ita', nl: 'nld', dutch: 'nld', pl: 'pol', polish: 'pol',
    sv: 'swe', swedish: 'swe', da: 'dan', danish: 'dan', no: 'nor', nb: 'nor', norwegian: 'nor', fi: 'fin',
    finnish: 'fin', tr: 'tur', turkish: 'tur', ru: 'rus', russian: 'rus', uk: 'ukr', ukrainian: 'ukr', cs: 'ces',
    czech: 'ces', ro: 'ron', romanian: 'ron', hu: 'hun', hungarian: 'hun', vi: 'vie', vietnamese: 'vie', id: 'ind',
    indonesian: 'ind', zh: 'chi_sim', 'zh-cn': 'chi_sim', chinese: 'chi_sim', 'zh-tw': 'chi_tra', ja: 'jpn',
    japanese: 'jpn', ko: 'kor', korean: 'kor', ar: 'ara', arabic: 'ara', hi: 'hin', hindi: 'hin',
};

/** Page segmentation modes users can pick, mapped to Tesseract PSM numbers. */
export const LAYOUTS = {
    auto: '3', // fully automatic page segmentation
    singleColumn: '4', // a single column of text of variable sizes
    singleBlock: '6', // a single uniform block of text
    singleLine: '7', // the image is one line of text
    sparse: '11', // as much text as possible in no particular order (screenshots, signs, memes)
};

/** "example.com/a.png" -> URL. Returns null for values that are not public web addresses. */
export function toUrl(value) {
    if (typeof value !== 'string') return null;
    let s = value.trim();
    if (!s) return null;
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

export function parseLanguages(raw) {
    let list = raw ?? ['eng'];
    if (typeof list === 'string') list = list.split(/[,+\s]+/);
    if (!Array.isArray(list)) throw new InputError('"languages" must be a list of language codes, for example ["eng", "spa"].');
    const out = [];
    for (const item of list) {
        const s = String(item ?? '').trim().toLowerCase();
        if (!s) continue;
        const code = LANGUAGES[s] ? s : ALIASES[s];
        if (!code) throw new InputError(`Unknown language "${item}". Supported: ${Object.keys(LANGUAGES).join(', ')}.`);
        if (!out.includes(code)) out.push(code);
    }
    if (out.length === 0) return ['eng'];
    const cjk = out.filter((c) => CJK.includes(c));
    if (cjk.length > 1) throw new InputError(`Pick only one of Chinese (Simplified), Chinese (Traditional), Japanese and Korean per run (got ${cjk.join(', ')}). Each can be combined with other languages.`);
    if (out.length > 5) throw new InputError('Pick at most 5 languages per run (more languages make OCR slower and less accurate).');
    return out;
}

function listOf(raw, keys) {
    const values = [];
    for (const key of keys) {
        const v = raw[key];
        if (v == null) continue;
        if (!Array.isArray(v)) throw new InputError(`"${key}" must be a list.`);
        for (const item of v) values.push(typeof item === 'object' && item ? item.url : item);
    }
    return values;
}

export function normalizeInput(raw = {}) {
    const values = listOf(raw, ['urls', 'startUrls', 'imageUrls']);
    if (values.length === 0) throw new InputError('Add at least one image URL to "urls".');

    const int = (name, d, min, max) => {
        const v = raw[name];
        if (v === undefined || v === null || v === '') return d;
        const n = Number(v);
        if (!Number.isInteger(n) || n < min || n > max) throw new InputError(`"${name}" must be a whole number from ${min} to ${max}.`);
        return n;
    };
    const bool = (v, d) => (v === undefined || v === null ? d : Boolean(v));

    const invalid = [];
    const urls = [];
    for (const value of values) {
        const url = toUrl(value);
        if (!url) invalid.push(String(value));
        else if (!urls.includes(url.href)) urls.push(url.href);
    }
    if (urls.length === 0) throw new InputError(`None of the values are web addresses: ${invalid.slice(0, 5).join(', ')}`);
    if (urls.length > MAX_URLS) throw new InputError(`At most ${MAX_URLS} images per run (got ${urls.length}). Split them into several runs.`);

    const layout = String(raw.layout ?? 'auto');
    if (!LAYOUTS[layout]) throw new InputError(`"layout" must be one of: ${Object.keys(LAYOUTS).join(', ')}.`);

    return {
        urls,
        invalid,
        languages: parseLanguages(raw.languages),
        layout,
        minLineConfidence: int('minLineConfidence', 50, 0, 100),
        includeLines: bool(raw.includeLines, true),
        includeWords: bool(raw.includeWords, false),
        upscaleSmallImages: bool(raw.upscaleSmallImages, true),
        maxFileSizeMb: int('maxFileSizeMb', 20, 1, 100),
        maxMegapixels: int('maxMegapixels', 40, 1, 100),
        maxConcurrency: int('maxConcurrency', 4, 1, 10),
    };
}
