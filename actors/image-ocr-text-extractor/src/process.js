// One URL -> { row } (a dataset item, charged) or { failure } (FAILED record, not charged).
import { extractText } from './extract.js';
import { downloadImage } from './fetch.js';
import { PrepareError, prepareImage } from './prepare.js';

const UNSUPPORTED = { svg: 'SVG', heic: 'HEIC' };

/** deps.ocr is an OcrPool (or anything with recognize(buffer) -> tesseract data); deps.limiter limits downloads per host. */
export async function processUrl(url, input, { fetchImpl, limiter, token, ocr } = {}) {
    let file;
    try {
        const download = () => downloadImage(url, { fetchImpl, token, maxBytes: input.maxFileSizeMb * 1048576 });
        file = limiter ? await limiter.run(new URL(url).host, download) : await download();
    } catch (err) {
        return { failure: { url, statusCode: err.statusCode ?? null, error: err.message } };
    }
    if (UNSUPPORTED[file.type]) {
        return { failure: { url, finalUrl: file.url, error: `Unsupported image type: ${UNSUPPORTED[file.type]} (supported: JPEG, PNG, WebP, AVIF, GIF, TIFF)` } };
    }
    return processBuffer(file, input, { ocr, url });
}

/** file: { url, fileName, buffer } from downloadImage. Exported for tests with saved images. */
export async function processBuffer(file, input, { ocr, url = file.url }) {
    let image;
    try {
        image = await prepareImage(file.buffer, { maxMegapixels: input.maxMegapixels, upscale: input.upscaleSmallImages });
    } catch (err) {
        const error = err instanceof PrepareError ? err.message : `Could not read the image: ${err.message}`;
        return { failure: { url, finalUrl: file.url, error } };
    }
    const inputBytes = file.buffer.length;
    file.buffer = null;
    let data;
    try {
        data = await ocr.recognize(image.buffer);
    } catch (err) {
        return { failure: { url, finalUrl: file.url, error: `OCR failed: ${err.message}` } };
    }
    image.buffer = null;
    const result = extractText(data, { minLineConfidence: input.minLineConfidence, scale: image.scale, includeWords: input.includeWords });
    if (!result.text) {
        return { failure: { url, finalUrl: file.url, error: `No text found (no line reached ${input.minLineConfidence}% confidence)` } };
    }
    const row = {
        url,
        finalUrl: file.url,
        fileName: file.fileName ?? null,
        text: result.text,
        confidence: result.confidence,
        lineCount: result.lineCount,
        wordCount: result.wordCount,
        charCount: result.charCount,
        languages: input.languages,
        imageFormat: image.format,
        imageWidth: image.width,
        imageHeight: image.height,
        imageBytes: inputBytes,
    };
    if (input.includeLines) row.lines = result.lines;
    if (input.includeWords) row.words = result.words;
    row.processedAt = new Date().toISOString();
    return { row };
}
