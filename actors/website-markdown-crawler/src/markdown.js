// HTML to Markdown (Turndown, MIT) with rules tuned for LLM input: simple GFM tables, fenced code with the language,
// no empty or in-page anchor links, optional images.
import TurndownService from 'turndown';

const clean = (s) => s.replace(/\s+/g, ' ').trim();

const escapeUrl = (u) => u.replace(/[()\s]/g, (c) => ({ '(': '%28', ')': '%29' }[c] ?? '%20'));

const BLOCKS = new Set(['TD', 'TH', 'TR', 'P', 'DIV', 'LI', 'UL', 'OL', 'BR', 'TABLE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'PRE', 'DD', 'DT']);

/** Text of a node with a space at block boundaries, so "<li>a</li><li>b</li>" reads "a b", not "ab". */
function spacedText(node) {
    if (node.nodeType === 3) return node.nodeValue;
    let out = '';
    for (const child of node.childNodes ?? []) {
        const block = BLOCKS.has(child.nodeName);
        out += `${block ? ' ' : ''}${spacedText(child)}${block ? ' ' : ''}`;
    }
    return out;
}

const cellText = (cell) => clean(spacedText(cell)).replace(/\|/g, '\\|');

function directRows(table) {
    const rows = [];
    const walk = (node) => {
        for (const child of node.childNodes) {
            const name = child.nodeName;
            if (name === 'TR') rows.push(child);
            else if (name === 'THEAD' || name === 'TBODY' || name === 'TFOOT') walk(child);
        }
    };
    walk(table);
    return rows.map((tr) => [...tr.childNodes].filter((c) => c.nodeName === 'TD' || c.nodeName === 'TH'));
}

/** A table as GFM Markdown; layout tables (one column, nested tables) become plain lines. */
export function tableToMarkdown(table) {
    const rows = directRows(table).filter((r) => r.length);
    if (!rows.length) return '';
    const caption = [...table.childNodes].find((c) => c.nodeName === 'CAPTION');
    const width = Math.max(...rows.map((r) => r.reduce((n, c) => n + Math.max(1, Number(c.getAttribute('colspan')) || 1), 0)));
    const nested = table.querySelector('table');
    const title = caption ? `${cellText(caption)}\n\n` : '';
    if (width < 2 || nested) {
        const lines = rows.map((r) => r.map(cellText).filter(Boolean).join(' ')).filter(Boolean);
        return `\n\n${title}${lines.join('\n')}\n\n`;
    }
    const grid = rows.map((r) => {
        const out = [];
        for (const c of r) {
            out.push(cellText(c));
            const span = Math.min(width, Math.max(1, Number(c.getAttribute('colspan')) || 1));
            for (let i = 1; i < span; i++) out.push('');
        }
        while (out.length < width) out.push('');
        return out.slice(0, width);
    });
    const line = (cells) => `| ${cells.join(' | ')} |`;
    const [head, ...body] = grid;
    return `\n\n${title}${[line(head), line(head.map(() => '---')), ...body.map(line)].join('\n')}\n\n`;
}

function codeLanguage(node) {
    const classes = `${node.getAttribute?.('class') ?? ''} ${node.firstChild?.getAttribute?.('class') ?? ''}`;
    return classes.match(/(?:language|lang)-([\w+#-]+)/)?.[1] ?? node.getAttribute?.('data-language') ?? '';
}

export function createConverter({ includeImages = false, includeLinks = true } = {}) {
    const td = new TurndownService({
        headingStyle: 'atx',
        codeBlockStyle: 'fenced',
        bulletListMarker: '-',
        emDelimiter: '_',
        hr: '---',
    });
    td.remove(['script', 'style', 'noscript', 'template', 'button', 'select', 'input', 'textarea', 'iframe', 'svg', 'canvas', 'object', 'embed']);
    td.addRule('table', { filter: 'table', replacement: (_content, node) => tableToMarkdown(node) });
    td.addRule('pre', {
        filter: (node) => node.nodeName === 'PRE',
        replacement: (_content, node) => {
            const code = node.textContent.replace(/\n+$/, '');
            if (!code.trim()) return '';
            const fence = code.includes('```') ? '~~~' : '```';
            return `\n\n${fence}${codeLanguage(node)}\n${code}\n${fence}\n\n`;
        },
    });
    td.addRule('link', {
        filter: (node) => node.nodeName === 'A' && node.getAttribute('href'),
        replacement: (content, node) => {
            const href = node.getAttribute('href');
            const text = clean(content);
            if (!text || /^[#¶§​\s]*$/.test(text)) return '';
            if (!includeLinks || href.startsWith('#') || /^(javascript|mailto|tel):/i.test(href)) return content;
            const target = escapeUrl(href);
            // A link around a whole card (heading plus text): link the first line and keep the rest as it is.
            if (/\n/.test(content.trim())) {
                const [first, ...rest] = content.trim().split(/\n+/);
                const m = first.match(/^(#{1,6}\s+)?(.*)$/);
                return `\n\n${m[1] ?? ''}[${m[2].trim()}](${target})\n\n${rest.join('\n\n')}\n\n`;
            }
            return `[${text}](${target})`;
        },
    });
    td.addRule('image', {
        filter: 'img',
        replacement: (_content, node) => {
            const src = node.getAttribute('src') ?? '';
            if (!includeImages || !src || src.startsWith('data:')) return '';
            const alt = (node.getAttribute('alt') ?? '').replace(/\s+/g, ' ').trim();
            return `![${alt}](${escapeUrl(src)})`;
        },
    });
    return td;
}

/** Collapse runs of blank lines and trailing spaces. */
export function tidyMarkdown(md) {
    if (!md.trim()) return '';
    return md
        .replace(/[ \t]+$/gm, '')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/^\s+|\s+$/g, '')
        .concat('\n');
}

/** Markdown to plain text: no link targets, images, emphasis or heading marks; code and table cells kept. */
export function markdownToText(md) {
    return md
        .replace(/^(```|~~~)[^\n]*$/gm, '')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]*)\]\((?:[^()]|\([^)]*\))*\)/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/^\|?\s*-{3,}.*$/gm, '')
        .replace(/^\|\s?|\s?\|$/gm, '')
        .replace(/\s\|\s/g, '\t')
        .replace(/(\*\*|__)(.+?)\1/g, '$2')
        .replace(/(^|\W)[_*](\S.*?\S|\S)[_*](?=\W|$)/g, '$1$2')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^>\s?/gm, '')
        .replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, '$1')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
