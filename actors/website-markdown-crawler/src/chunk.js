// Splits page Markdown into chunks for RAG: at H1 to H3 headings, then at paragraph breaks when a section is longer
// than the token budget. Code blocks are never split at a heading-looking line.
import { estimateTokens } from './extract.js';

function sections(markdown) {
    const out = [];
    const path = [];
    let current = { headingPath: [], lines: [] };
    let fence = null;
    for (const line of markdown.split('\n')) {
        const f = line.match(/^(```|~~~)/);
        if (f) fence = fence === f[1] ? null : (fence ?? f[1]);
        const h = !fence && line.match(/^(#{1,3})\s+(.+)$/);
        if (h) {
            if (current.lines.some((l) => l.trim())) out.push(current);
            const level = h[1].length;
            path.length = level - 1;
            path[level - 1] = h[2].trim();
            current = { headingPath: path.filter(Boolean), lines: [line] };
        } else {
            current.lines.push(line);
        }
    }
    if (current.lines.some((l) => l.trim())) out.push(current);
    return out.map((s) => ({ headingPath: s.headingPath, markdown: s.lines.join('\n').trim() }));
}

/** Splits text at blank lines (outside code blocks) into pieces of at most maxTokens; long paragraphs are cut by size. */
function splitBySize(markdown, maxTokens) {
    const maxChars = maxTokens * 4;
    const blocks = [];
    let buf = [];
    let fence = null;
    for (const line of markdown.split('\n')) {
        const f = line.match(/^(```|~~~)/);
        if (f) fence = fence === f[1] ? null : (fence ?? f[1]);
        if (!fence && !line.trim() && buf.length) {
            blocks.push(buf.join('\n'));
            buf = [];
        } else buf.push(line);
    }
    if (buf.length) blocks.push(buf.join('\n'));

    const pieces = [];
    let piece = '';
    for (const block of blocks.filter((b) => b.trim())) {
        if (block.length > maxChars) {
            if (piece) pieces.push(piece);
            piece = '';
            for (let i = 0; i < block.length; i += maxChars) pieces.push(block.slice(i, i + maxChars));
            continue;
        }
        if (piece && piece.length + block.length + 2 > maxChars) {
            pieces.push(piece);
            piece = block;
        } else piece = piece ? `${piece}\n\n${block}` : block;
    }
    if (piece) pieces.push(piece);
    return pieces;
}

/**
 * [{ index, headingPath, markdown, tokenEstimate }]. Sections smaller than about a tenth of the budget are joined
 * with the next one under the same top heading, so there are no chunks with just a heading and one line.
 */
export function chunkMarkdown(markdown, { maxTokens = 800 } = {}) {
    const merged = [];
    for (const s of sections(markdown)) {
        const last = merged[merged.length - 1];
        const small = last && estimateTokens(last.markdown) < maxTokens / 10;
        if (small && last.headingPath[0] === s.headingPath[0] && estimateTokens(last.markdown + s.markdown) <= maxTokens) {
            last.markdown = `${last.markdown}\n\n${s.markdown}`;
            last.headingPath = s.headingPath.length < last.headingPath.length ? s.headingPath : last.headingPath;
        } else merged.push({ ...s });
    }
    const chunks = [];
    for (const s of merged) {
        for (const piece of splitBySize(s.markdown, maxTokens)) {
            chunks.push({ index: chunks.length, headingPath: s.headingPath, markdown: piece, tokenEstimate: estimateTokens(piece) });
        }
    }
    return chunks;
}
