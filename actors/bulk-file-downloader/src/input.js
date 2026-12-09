import { parseTypeFilter } from './filetype.js';
import { checkTemplate } from './naming.js';

export class InputError extends Error {}

export const MAX_URLS = 10000;
export const SAVE_MODES = ['files', 'zip', 'both'];

/** "example.com/a.pdf" -> URL. Returns null for values that are not public web addresses. */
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

/** Adds valid, new URLs to `urls` (a Map url -> meta) and invalid values to `invalid`. Returns how many were added. */
export function addUrls(values, urls, invalid, meta = () => ({})) {
    let added = 0;
    for (const value of values) {
        if (typeof value === 'string' && /^data:[^,]{0,200},/i.test(value.trim())) {
            const uri = value.trim();
            if (!urls.has(uri)) {
                urls.set(uri, meta(value));
                added++;
            }
            continue;
        }
        const url = toUrl(value);
        if (!url) {
            if (value != null && String(value).trim()) invalid.push(String(value).slice(0, 300));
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
    const bool = (v, d) => (v === undefined || v === null ? d : Boolean(v));

    const datasetId = raw.datasetId == null ? '' : String(raw.datasetId).trim();
    const urlFields = String(raw.urlField ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (datasetId && urlFields.length === 0) throw new InputError('Set "URL field" to the dataset field that holds the file links, for example "url" or "images".');
    if (urlFields.some((f) => !/^[\w$-]+(\.[\w$-]+)*$/.test(f))) throw new InputError('"URL field" must be field names like "url", "files" or "media.downloadUrl", separated by commas.');

    const values = listOf(raw, ['urls', 'startUrls']);
    if (values.length === 0 && !datasetId) throw new InputError('Add at least one file URL to "urls", or pick a dataset to read the URLs from.');

    const urls = new Map();
    const invalid = [];
    addUrls(values, urls, invalid, () => ({ source: 'input' }));
    if (urls.size > MAX_URLS) throw new InputError(`At most ${MAX_URLS} files per run (got ${urls.size}). Split them into several runs.`);
    if (urls.size === 0 && !datasetId) throw new InputError(`None of the values are web addresses: ${invalid.slice(0, 5).join(', ')}`);

    const saveAs = String(raw.saveAs ?? 'files').toLowerCase();
    if (!SAVE_MODES.includes(saveAs)) throw new InputError(`"saveAs" must be one of: ${SAVE_MODES.join(', ')}.`);

    const fileNameTemplate = String(raw.fileNameTemplate ?? '').trim() || '{name}.{ext}';
    const templateError = checkTemplate(fileNameTemplate);
    if (templateError) throw new InputError(`"fileNameTemplate": ${templateError}.`);
    if (fileNameTemplate.includes('{field}') && !datasetId) throw new InputError('"fileNameTemplate": {field} works only when the URLs come from a dataset (set "Name field").');
    const nameField = String(raw.nameField ?? '').trim();
    if (nameField && !/^[\w$-]+(\.[\w$-]+)*$/.test(nameField)) throw new InputError('"Name field" must be a field name like "title" or "app.name".');

    let zipName = cleanKey(raw.zipName, 'zipName', 200) || 'files.zip';
    if (!/\.zip$/i.test(zipName)) zipName += '.zip';

    const storeName = raw.keyValueStoreName == null ? '' : String(raw.keyValueStoreName).trim();
    if (storeName && !/^[a-zA-Z0-9-]{1,63}$/.test(storeName)) {
        throw new InputError('"keyValueStoreName" may only use letters, digits and "-", up to 63 characters.');
    }

    const fileTypes = Array.isArray(raw.fileTypes) ? raw.fileTypes : (raw.fileTypes ? String(raw.fileTypes).split(/[\s,]+/) : []);

    return {
        urls,
        invalid,
        datasetId,
        urlFields,
        nameField,
        maxItems: int('maxItems', MAX_URLS, 1, MAX_URLS),
        saveAs,
        zipName,
        fileNameTemplate,
        keyPrefix: cleanKey(raw.keyPrefix, 'keyPrefix'),
        keyValueStoreName: storeName,
        filter: parseTypeFilter(fileTypes.filter((s) => String(s).trim())),
        skipHtml: bool(raw.skipHtml, true),
        maxFileSizeMb: int('maxFileSizeMb', 100, 1, 2000),
        maxTotalSizeMb: int('maxTotalSizeMb', 5000, 1, 100000),
        maxConcurrency: int('maxConcurrency', 5, 1, 20),
        timeoutSecs: int('timeoutSecs', 300, 10, 3600),
    };
}
