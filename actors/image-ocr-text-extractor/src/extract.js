// Pure functions that turn Tesseract's block tree into clean text, lines and words in original image pixels.

const HAS_CHAR = /[\p{L}\p{N}]/u;

const round1 = (n) => Math.round(n * 10) / 10;

/**
 * Textures in photos come out as lines of one- and two-letter fragments with middling confidence, such as
 * ") O UD) ED GD) RD ND". Real text that OCR is unsure about still has longer words.
 */
export function looksLikeNoise(text, confidence) {
    if (confidence >= 70) return false;
    const words = text.split(' ');
    const letters = words.reduce((n, w) => n + (w.match(/[\p{L}\p{N}]/gu)?.length ?? 0), 0);
    return letters / words.length < 2.5;
}

export function scaleBox(bbox, scale) {
    const f = (v) => Math.round(v / scale);
    return { x0: f(bbox.x0), y0: f(bbox.y0), x1: f(bbox.x1), y1: f(bbox.y1) };
}

/**
 * data: tesseract.js recognize() data with blocks. Lines below minLineConfidence, without any letter or digit, or
 * that look like texture noise are dropped (minLineConfidence 0 keeps all but empty lines). Paragraphs are separated by a blank line.
 */
export function extractText(data, { minLineConfidence = 50, scale = 1, includeWords = false } = {}) {
    const paragraphs = [];
    const lines = [];
    const words = [];
    let wordConfSum = 0;
    let wordCount = 0;
    for (const block of data.blocks ?? []) {
        for (const para of block.paragraphs ?? []) {
            const kept = [];
            for (const line of para.lines ?? []) {
                const text = (line.text ?? '').replace(/\s+/g, ' ').trim();
                if (!text || !HAS_CHAR.test(text) || line.confidence < minLineConfidence) continue;
                if (minLineConfidence > 0 && looksLikeNoise(text, line.confidence)) continue;
                kept.push(text);
                const lineWords = (line.words ?? []).filter((w) => (w.text ?? '').trim());
                lines.push({ text, confidence: round1(line.confidence), bbox: scaleBox(line.bbox, scale) });
                for (const w of lineWords) {
                    wordConfSum += w.confidence;
                    wordCount++;
                    if (includeWords) words.push({ text: w.text.trim(), confidence: round1(w.confidence), bbox: scaleBox(w.bbox, scale) });
                }
            }
            if (kept.length) paragraphs.push(kept.join('\n'));
        }
    }
    const text = paragraphs.join('\n\n');
    return {
        text,
        confidence: wordCount ? round1(wordConfSum / wordCount) : 0,
        lineCount: lines.length,
        wordCount,
        charCount: text.replace(/\s/g, '').length,
        lines,
        words: includeWords ? words : undefined,
    };
}
