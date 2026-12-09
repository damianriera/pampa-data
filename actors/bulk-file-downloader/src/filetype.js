// File type detection from the first bytes, the Content-Type header and the file name, plus the type filter.

const MIME_TO_EXT = {
    'application/pdf': 'pdf',
    'application/zip': 'zip',
    'application/x-zip-compressed': 'zip',
    'application/gzip': 'gz',
    'application/x-gzip': 'gz',
    'application/x-7z-compressed': '7z',
    'application/vnd.rar': 'rar',
    'application/x-rar-compressed': 'rar',
    'application/x-tar': 'tar',
    'application/json': 'json',
    'application/xml': 'xml',
    'text/xml': 'xml',
    'application/rss+xml': 'xml',
    'application/atom+xml': 'xml',
    'text/csv': 'csv',
    'text/tab-separated-values': 'tsv',
    'text/plain': 'txt',
    'text/markdown': 'md',
    'text/calendar': 'ics',
    'application/msword': 'doc',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
    'application/vnd.oasis.opendocument.text': 'odt',
    'application/vnd.oasis.opendocument.spreadsheet': 'ods',
    'application/epub+zip': 'epub',
    'application/rtf': 'rtf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/heic': 'heic',
    'image/tiff': 'tif',
    'image/bmp': 'bmp',
    'image/svg+xml': 'svg',
    'image/x-icon': 'ico',
    'image/vnd.microsoft.icon': 'ico',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/ogg': 'ogg',
    'audio/flac': 'flac',
    'font/woff': 'woff',
    'font/woff2': 'woff2',
    'font/ttf': 'ttf',
    'font/otf': 'otf',
};

const EXT_TO_MIME = Object.fromEntries(Object.entries(MIME_TO_EXT).reverse().map(([m, e]) => [e, m]));
Object.assign(EXT_TO_MIME, { jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff', ico: 'image/x-icon', zip: 'application/zip', gz: 'application/gzip', xml: 'application/xml', rar: 'application/vnd.rar', bin: 'application/octet-stream' });

/** Containers that are really ZIP files; the name or Content-Type tells which. */
const ZIP_FAMILY = new Set(['zip', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'epub', 'jar', 'apk', 'xpi', 'kmz', 'ipa', 'whl', 'nupkg']);

export const GROUPS = {
    image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'heic', 'tif', 'tiff', 'bmp', 'svg', 'ico'],
    video: ['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v'],
    audio: ['mp3', 'm4a', 'wav', 'ogg', 'flac', 'aac', 'opus'],
    document: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'rtf', 'txt', 'csv', 'tsv', 'md', 'epub'],
    archive: ['zip', 'gz', 'tgz', '7z', 'rar', 'tar', 'bz2', 'xz'],
    data: ['csv', 'tsv', 'json', 'xml', 'xlsx', 'xls', 'ndjson', 'jsonl', 'parquet'],
    font: ['woff', 'woff2', 'ttf', 'otf'],
};

/** Already compressed formats are stored in the ZIP without recompressing (faster, same size). */
const COMPRESSIBLE = new Set(['txt', 'csv', 'tsv', 'json', 'jsonl', 'ndjson', 'xml', 'svg', 'md', 'html', 'htm', 'log', 'bmp', 'tif', 'tiff', 'ics', 'rtf', 'doc', 'xls', 'ppt', 'wav', 'tar', 'ttf', 'otf', 'bin', 'sql', 'js', 'css', 'yaml', 'yml']);

export function isCompressible(ext) {
    return COMPRESSIBLE.has(ext);
}

/** Type from the first bytes, or null. */
export function sniff(buf) {
    if (!buf || buf.length < 4) return null;
    const ascii = (a, b) => buf.toString('latin1', a, b);
    if (ascii(0, 5) === '%PDF-') return 'pdf';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
    if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
    if (ascii(0, 4) === 'GIF8') return 'gif';
    if (ascii(0, 4) === 'RIFF' && buf.length >= 12) {
        const sub = ascii(8, 12);
        if (sub === 'WEBP') return 'webp';
        if (sub === 'WAVE') return 'wav';
        if (sub === 'AVI ') return 'avi';
    }
    if (ascii(0, 4) === 'II*\0' || ascii(0, 4) === 'MM\0*') return 'tif';
    if (ascii(0, 2) === 'BM' && buf.length > 26) return 'bmp';
    if (buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) return 'ico';
    if (buf.length >= 12 && ascii(4, 8) === 'ftyp') {
        const brands = ascii(8, Math.min(buf.length, 64));
        if (/avi[fs]/.test(brands)) return 'avif';
        if (/hei[cxms]|hev[cx]|mif1/.test(brands)) return 'heic';
        if (/^qt /.test(brands)) return 'mov';
        if (/^M4A /.test(brands)) return 'm4a';
        return 'mp4';
    }
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return /webm/.test(ascii(0, 64)) ? 'webm' : 'mkv';
    if (buf[0] === 0x50 && buf[1] === 0x4b && ((buf[2] === 3 && buf[3] === 4) || (buf[2] === 5 && buf[3] === 6))) return 'zip';
    if (buf[0] === 0x1f && buf[1] === 0x8b) return 'gz';
    if (buf[0] === 0x37 && buf[1] === 0x7a && buf[2] === 0xbc && buf[3] === 0xaf && buf[4] === 0x27 && buf[5] === 0x1c) return '7z';
    if (ascii(0, 4) === 'Rar!') return 'rar';
    if (ascii(0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'mp3';
    if (ascii(0, 4) === 'OggS') return 'ogg';
    if (ascii(0, 4) === 'fLaC') return 'flac';
    if (ascii(0, 4) === 'wOFF') return 'woff';
    if (ascii(0, 4) === 'wOF2') return 'woff2';
    if (ascii(0, 4) === 'OTTO') return 'otf';
    if (buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0) return 'ole';
    if (ascii(0, 5) === '{\\rtf') return 'rtf';
    const text = buf.toString('utf8', 0, Math.min(buf.length, 1024)).replace(/^\uFEFF/, '');
    if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(text)) return 'svg';
    return null;
}

/** True for an HTML page (by Content-Type or by its first bytes). */
export function isHtml(head, contentType = '') {
    const ct = contentType.split(';')[0].trim().toLowerCase();
    if (ct === 'text/html' || ct === 'application/xhtml+xml') return true;
    const text = (head ?? Buffer.alloc(0)).toString('utf8', 0, 1024).replace(/^\uFEFF/, '').trimStart().toLowerCase();
    return /^(<!--[\s\S]*?-->\s*)*(<!doctype html|<html[\s>]|<head[\s>])/.test(text);
}

export function extOfName(name) {
    const m = /\.([a-z0-9]{1,8})$/i.exec(name ?? '');
    return m ? m[1].toLowerCase() : null;
}

function mimeOf(contentType) {
    return (contentType ?? '').split(';')[0].trim().toLowerCase();
}

/** The best extension for a downloaded file. */
export function resolveExtension({ head, contentType, fileName }) {
    const sniffed = sniff(head);
    const fromName = extOfName(fileName);
    const fromType = MIME_TO_EXT[mimeOf(contentType)] ?? null;
    if (sniffed === 'zip') return ZIP_FAMILY.has(fromName) ? fromName : (ZIP_FAMILY.has(fromType) ? fromType : 'zip');
    if (sniffed === 'ole') return ['doc', 'xls', 'ppt', 'msg', 'msi'].includes(fromName) ? fromName : (fromType ?? fromName ?? 'bin');
    if (sniffed === 'jpg' && fromName === 'jpeg') return 'jpeg';
    if (sniffed === 'tif' && fromName === 'tiff') return 'tiff';
    if (sniffed === 'gz' && fromName === 'tgz') return 'tgz';
    if (sniffed === 'mp4' && ['m4v', 'm4a', '3gp'].includes(fromName)) return fromName;
    if (sniffed) return sniffed;
    if (fromName && fromName !== 'php' && fromName !== 'aspx' && fromName !== 'asp' && fromName !== 'cgi') return fromName;
    return fromType ?? 'bin';
}

/** Content-Type to store the file with: the server's own unless it is missing or generic. */
export function storedContentType(contentType, ext) {
    const mime = mimeOf(contentType);
    if (mime && mime !== 'application/octet-stream' && mime !== 'binary/octet-stream' && mime !== 'application/force-download') {
        const charset = /;\s*charset=("?)([\w.:-]+)\1/i.exec(contentType);
        return charset ? `${mime}; charset=${charset[2].toLowerCase()}` : mime;
    }
    return EXT_TO_MIME[ext] ?? 'application/octet-stream';
}

/**
 * Parses the "fileTypes" input: extensions ("pdf", ".jpg"), MIME types ("image/png", "image/*") and groups ("images").
 * Returns null when no filter is set.
 */
export function parseTypeFilter(list) {
    if (!list || list.length === 0) return null;
    const exts = new Set();
    const mimes = [];
    for (const raw of list) {
        const s = String(raw).trim().toLowerCase().replace(/^\*?\./, '');
        if (!s) continue;
        const group = GROUPS[s] ?? GROUPS[s.replace(/s$/, '')];
        if (group) group.forEach((e) => exts.add(e));
        else if (s.includes('/')) mimes.push(s);
        else exts.add(s === 'jpeg' ? 'jpg' : s === 'tiff' ? 'tif' : s);
    }
    if (exts.has('jpg')) exts.add('jpeg');
    if (exts.has('tif')) exts.add('tiff');
    return { exts, mimes };
}

/** Does a file pass the filter? Matches the resolved extension or the Content-Type. */
export function matchesFilter(filter, { ext, contentType }) {
    if (!filter) return true;
    if (filter.exts.has(ext)) return true;
    const mime = mimeOf(contentType) || EXT_TO_MIME[ext] || '';
    return filter.mimes.some((m) => (m.endsWith('/*') ? mime.startsWith(m.slice(0, -1)) : mime === m));
}
