// Streams one file to a temporary path: redirects followed by hand, size cap, SHA-256, web pages and filtered types
// refused after the first bytes (so they cost almost nothing and are not charged).
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { once } from 'node:events';

import { isHtml, matchesFilter, resolveExtension } from './filetype.js';

export const USER_AGENT = 'Mozilla/5.0 (compatible; pampa-data-bulk-file-downloader/0.1; +https://apify.com/pampa-data)';
const MAX_REDIRECTS = 10;
const HEAD_BYTES = 1024;

export class FetchError extends Error {
    constructor(message, { statusCode = null, retryable = false } = {}) {
        super(message);
        this.statusCode = statusCode;
        this.retryable = retryable;
    }
}

/** The run's own token is sent to api.apify.com only, so files in the user's Apify storages can be read. */
export function authHeaders(url, token) {
    const { hostname, protocol } = new URL(url);
    return token && protocol === 'https:' && hostname === 'api.apify.com' ? { authorization: `Bearer ${token}` } : {};
}

/** File name from Content-Disposition, else from the last URL path segment. */
export function fileNameOf(url, disposition) {
    if (disposition) {
        const star = /filename\*\s*=\s*(?:[\w-]+'[^']*')?([^;]+)/i.exec(disposition);
        if (star) {
            try {
                return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''));
            } catch { /* fall through */ }
        }
        const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(disposition);
        if (plain) return plain[1].trim();
    }
    const last = new URL(url).pathname.split('/').filter(Boolean).pop();
    if (!last) return null;
    try {
        return decodeURIComponent(last);
    } catch {
        return last;
    }
}

const mb = (bytes) => Math.round(bytes / 1048576);

async function openResponse(url, { fetchImpl, signal, token }) {
    let current = url;
    for (let hop = 0; ; hop++) {
        let res;
        try {
            res = await fetchImpl(current, {
                redirect: 'manual',
                signal,
                headers: { 'user-agent': USER_AGENT, accept: '*/*', ...authHeaders(current, token) },
            });
        } catch (err) {
            const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError';
            throw new FetchError(timedOut ? 'Timed out' : (err.cause?.code ?? err.cause?.message ?? err.message), { retryable: !timedOut });
        }
        const location = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && location) {
            res.body?.cancel?.().catch(() => {});
            if (hop + 1 > MAX_REDIRECTS) throw new FetchError('Too many redirects', { statusCode: res.status });
            try {
                current = new URL(location, current).href;
            } catch {
                throw new FetchError(`Invalid redirect location: ${location}`, { statusCode: res.status });
            }
            if (!/^https?:$/.test(new URL(current).protocol)) throw new FetchError(`Redirect to a non-web address: ${current}`, { statusCode: res.status });
            continue;
        }
        if (res.status >= 400) {
            res.body?.cancel?.().catch(() => {});
            const hint = res.status === 401 || res.status === 403 ? ' (access denied: the file is private or the site blocks automated downloads)' : '';
            throw new FetchError(`HTTP ${res.status}${hint}`, { statusCode: res.status, retryable: res.status === 429 || res.status >= 500 });
        }
        if (res.status !== 200 && res.status !== 203) {
            res.body?.cancel?.().catch(() => {});
            throw new FetchError(`Unexpected HTTP ${res.status} (no file in the response)`, { statusCode: res.status });
        }
        return { res, finalUrl: current };
    }
}

/**
 * Downloads `url` into `path`. Returns { finalUrl, statusCode, contentType, fileName, ext, bytes, sha256, declaredBytes }.
 * Throws FetchError (nothing is left on disk) for HTTP errors, web pages (skipHtml), filtered types and files over maxBytes.
 */
export async function downloadToFile(url, path, {
    fetchImpl = fetch, timeoutMs = 300000, maxBytes = 100 * 1048576, token, skipHtml = true, filter = null,
} = {}) {
    const signal = AbortSignal.timeout(timeoutMs);
    const { res, finalUrl } = await openResponse(url, { fetchImpl, signal, token });
    const contentType = res.headers.get('content-type') ?? '';
    const fileName = fileNameOf(finalUrl, res.headers.get('content-disposition'));
    // With Content-Encoding (gzip, br) fetch decompresses and Content-Length is the compressed size.
    const encoded = !/^(identity)?$/i.test((res.headers.get('content-encoding') ?? '').trim());
    const declared = encoded ? null : (Number(res.headers.get('content-length')) || null);
    const tooBig = `File is larger than ${mb(maxBytes)} MB (raise "Maximum file size" to download it)`;
    if (declared && declared > maxBytes) {
        res.body?.cancel?.().catch(() => {});
        throw new FetchError(tooBig, { statusCode: res.status });
    }
    if (!res.body) throw new FetchError('Empty response', { statusCode: res.status });

    const reader = res.body.getReader();
    const chunks = [];
    let headSize = 0;
    let finished = false;
    try {
        while (headSize < HEAD_BYTES) {
            const { done, value } = await reader.read();
            if (done) {
                finished = true;
                break;
            }
            chunks.push(value);
            headSize += value.length;
        }
    } catch (err) {
        throw new FetchError(err.name === 'TimeoutError' || err.name === 'AbortError' ? 'Timed out' : err.message, { retryable: true });
    }
    const head = Buffer.concat(chunks);
    if (head.length === 0) {
        reader.cancel().catch(() => {});
        throw new FetchError('Empty file (0 bytes)', { statusCode: res.status });
    }
    if (skipHtml && isHtml(head, contentType)) {
        reader.cancel().catch(() => {});
        throw new FetchError('A web page, not a file (turn off "Skip web pages" to save HTML pages too)', { statusCode: res.status });
    }
    const ext = isHtml(head, contentType) ? 'html' : resolveExtension({ head, contentType, fileName });
    if (!matchesFilter(filter, { ext, contentType })) {
        reader.cancel().catch(() => {});
        throw new FetchError(`File type "${ext}" (${contentType.split(';')[0] || 'no Content-Type'}) is not in "File types to keep"`, { statusCode: res.status });
    }

    const hash = createHash('sha256');
    const out = createWriteStream(path);
    let bytes = 0;
    const write = async (chunk) => {
        bytes += chunk.length;
        if (bytes > maxBytes) throw new FetchError(tooBig, { statusCode: res.status });
        hash.update(chunk);
        if (!out.write(chunk)) await once(out, 'drain');
    };
    try {
        for (const c of chunks) await write(c);
        while (!finished) {
            const { done, value } = await reader.read();
            if (done) break;
            await write(value);
        }
        out.end();
        await once(out, 'finish');
    } catch (err) {
        reader.cancel().catch(() => {});
        out.destroy();
        await rm(path, { force: true });
        if (err instanceof FetchError) throw err;
        const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError';
        throw new FetchError(timedOut ? `Timed out after ${mb(bytes)} MB` : `Download interrupted: ${err.message}`, { statusCode: res.status, retryable: !timedOut });
    }
    if (declared && bytes < declared) {
        await rm(path, { force: true });
        throw new FetchError(`Download incomplete: got ${bytes} of ${declared} bytes`, { statusCode: res.status, retryable: true });
    }
    return { finalUrl, statusCode: res.status, contentType, fileName, ext, bytes, sha256: hash.digest('hex'), declaredBytes: declared };
}

/** Short form of a data: URI for rows and logs. */
export function shortUri(uri) {
    return uri.startsWith('data:') && uri.length > 80 ? `${uri.slice(0, 60)}...(${uri.length} chars)` : uri;
}

/** Decodes a data: URI (inline SVG logos, base64 images) into `path`, with the same result shape as downloadToFile. */
export async function saveDataUri(uri, path, { maxBytes = 100 * 1048576, filter = null, skipHtml = true } = {}) {
    const m = /^data:([^,]*?)(;base64)?,(.*)$/is.exec(uri);
    if (!m) throw new FetchError('Invalid data: URI');
    let buffer;
    try {
        buffer = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
    } catch {
        throw new FetchError('Invalid data: URI encoding');
    }
    if (buffer.length === 0) throw new FetchError('Empty file (0 bytes)');
    if (buffer.length > maxBytes) throw new FetchError(`File is larger than ${mb(maxBytes)} MB (raise "Maximum file size" to download it)`);
    const contentType = m[1] || 'text/plain';
    const head = buffer.subarray(0, HEAD_BYTES);
    if (skipHtml && isHtml(head, contentType)) throw new FetchError('A web page, not a file (turn off "Skip web pages" to save HTML pages too)');
    const ext = isHtml(head, contentType) ? 'html' : resolveExtension({ head, contentType, fileName: null });
    if (!matchesFilter(filter, { ext, contentType })) throw new FetchError(`File type "${ext}" (${contentType.split(';')[0]}) is not in "File types to keep"`);
    await writeFile(path, buffer);
    return {
        finalUrl: null, statusCode: null, contentType, fileName: null, ext, bytes: buffer.length,
        sha256: createHash('sha256').update(buffer).digest('hex'), declaredBytes: null,
    };
}

/** downloadToFile with up to `retries` extra attempts on network errors, 429 and 5xx, with exponential backoff. */
export async function downloadWithRetries(url, path, options = {}, { retries = 2, baseDelayMs = 1500 } = {}) {
    for (let attempt = 0; ; attempt++) {
        try {
            return await downloadToFile(url, path, options);
        } catch (err) {
            if (!(err instanceof FetchError) || !err.retryable || attempt >= retries) throw err;
            await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
        }
    }
}
