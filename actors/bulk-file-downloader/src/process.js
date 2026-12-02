// One URL -> { row } (a dataset item, charged) or { failure } (FAILED record, not charged).
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { downloadWithRetries, saveDataUri, shortUri } from './fetch.js';
import { renderTemplate } from './naming.js';

const MB = 1048576;

/** Extra size events for one file: one per started 5 MB after the first 5 MB. */
export function sizeBlocks(bytes) {
    return Math.max(0, Math.ceil(bytes / (5 * MB)) - 1);
}

/**
 * deps: { tmpDir, namer, save(key, path, contentType, bytes) -> url, zip (ZipBuilder or null), limiter, fetchImpl,
 *         token, budget: { remaining } (bytes left under maxTotalSizeMb), zipUrl }
 * meta: { index, source, itemIndex, field, name }
 */
export async function processUrl(url, meta, input, deps) {
    const { tmpDir, namer, save, zip, limiter, fetchImpl, token, budget } = deps;
    const path = join(tmpDir, `f${meta.index}`);
    const maxBytes = Math.min(input.maxFileSizeMb * MB, budget ? budget.remaining : Infinity);
    if (maxBytes <= 0) return { failure: { url: shortUri(url), error: 'Skipped: the run reached "Maximum total size"' } };
    let file;
    try {
        const download = () => downloadWithRetries(url, path, {
            fetchImpl,
            token,
            maxBytes,
            timeoutMs: input.timeoutSecs * 1000,
            skipHtml: input.skipHtml,
            filter: input.filter,
        });
        if (url.startsWith('data:')) file = await saveDataUri(url, path, { maxBytes, filter: input.filter, skipHtml: input.skipHtml });
        else file = limiter ? await limiter.run(new URL(url).host, download) : await download();
    } catch (err) {
        let error = err.message;
        if (budget && maxBytes < input.maxFileSizeMb * MB && /larger than/.test(error)) error = 'Skipped: the file would go over "Maximum total size"';
        return { failure: { url: shortUri(url), statusCode: err.statusCode ?? null, error, ...sourceOf(meta) } };
    }
    if (budget) budget.remaining -= file.bytes;

    const name = renderTemplate(input.fileNameTemplate, {
        fileName: file.fileName,
        ext: file.ext,
        index: meta.index,
        indexWidth: input.indexWidth,
        host: file.finalUrl ? new URL(file.finalUrl).hostname.replace(/^www\./, '') : 'inline',
        sha256: file.sha256,
        field: meta.name,
    });
    const { key, zipPath } = namer.next(name);
    const contentType = deps.contentTypeOf(file.contentType, file.ext);
    let downloadUrl = null;
    try {
        if (input.saveAs !== 'zip') downloadUrl = await save(key, path, contentType, file.bytes);
    } catch (err) {
        await rm(path, { force: true });
        if (budget) budget.remaining += file.bytes;
        return { failure: { url: shortUri(url), finalUrl: file.finalUrl, error: `Could not save the file: ${err.message}`, ...sourceOf(meta) } };
    }
    if (zip) zip.add(path, zipPath, file.ext);
    else await rm(path, { force: true });

    return {
        row: {
            url: shortUri(url),
            finalUrl: file.finalUrl,
            fileName: file.fileName,
            key: input.saveAs === 'zip' ? null : key,
            downloadUrl,
            zipPath: zip ? zipPath : null,
            zipUrl: zip ? deps.zipUrl : null,
            extension: file.ext,
            contentType,
            bytes: file.bytes,
            sizeMb: Math.round((file.bytes / MB) * 1000) / 1000,
            sha256: file.sha256,
            statusCode: file.statusCode,
            ...sourceOf(meta),
            downloadedAt: new Date().toISOString(),
        },
    };
}

function sourceOf(meta) {
    if (meta.source !== 'dataset') return {};
    return { datasetItemIndex: meta.itemIndex, datasetField: meta.field };
}
