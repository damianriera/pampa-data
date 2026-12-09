// Main content of an HTML page as Markdown, text and clean HTML, with page metadata and the links to crawl next.
import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';

import { createConverter, markdownToText, tidyMarkdown } from './markdown.js';
import { normalizeUrl } from './urls.js';

// Always removed: never part of the readable content.
const JUNK = 'script, style, noscript, template, iframe, svg, canvas, object, embed, button, [role="button"], select, input, textarea, dialog, [hidden], [aria-hidden="true"]:not(img)';
// Menus, sidebars and dialogs: removed before any extraction.
const CHROME_ALWAYS = 'nav, aside, [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"], [role="search"], [role="dialog"], [aria-modal="true"]';
// Cookie banners, consent pop-ups, skip links and "edit" links, by common ids and classes.
const BANNERS = [
    '[id*="cookie" i]', '[class*="cookie-banner" i]', '[class*="cookie-consent" i]', '[class*="cookieconsent" i]',
    '[id*="consent" i]', '[class*="consent-banner" i]', '#onetrust-consent-sdk', '#CybotCookiebotDialog', '.cc-window',
    '[class*="newsletter-popup" i]', '.skip-link', '.skip-to-content', '.mw-editsection', '.visually-hidden', '.sr-only',
].join(', ');

const meta = (doc, ...names) => {
    for (const n of names) {
        const el = doc.querySelector(`meta[name="${n}" i], meta[property="${n}" i]`);
        const v = el?.getAttribute('content')?.trim();
        if (v) return v;
    }
    return null;
};

function jsonLdDate(doc) {
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
        const m = s.textContent.match(/"datePublished"\s*:\s*"([^"]+)"/);
        if (m) return m[1];
    }
    return null;
}

function toIsoDate(value) {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Page metadata from the head, before anything is removed. */
export function pageMetadata(doc, pageUrl) {
    const canonicalHref = doc.querySelector('link[rel~="canonical" i]')?.getAttribute('href');
    const title = doc.querySelector('title')?.textContent.replace(/\s+/g, ' ').trim()
        || meta(doc, 'og:title')
        || doc.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim()
        || null;
    return {
        title,
        description: meta(doc, 'description', 'og:description', 'twitter:description'),
        language: (doc.documentElement?.getAttribute('lang') || meta(doc, 'og:locale') || '').trim() || null,
        canonicalUrl: canonicalHref ? normalizeUrl(canonicalHref, pageUrl) : null,
        publishedAt: toIsoDate(meta(doc, 'article:published_time', 'date', 'dc.date', 'pubdate') ?? jsonLdDate(doc)),
        modifiedAt: toIsoDate(meta(doc, 'article:modified_time', 'og:updated_time', 'last-modified')),
        robotsNoindex: /noindex/i.test(meta(doc, 'robots') ?? ''),
    };
}

const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/** The page's H1 (inside the main content when there is one), else the title without the " | Site name" part. */
export function pageHeading(doc, title) {
    const h1 = doc.querySelector('main h1, [role="main"] h1, article h1') ?? doc.querySelector('h1');
    const fromH1 = clean(h1?.textContent);
    if (fromH1 && fromH1.length <= 200) return fromH1;
    if (!title) return null;
    const first = title.split(/\s+[|–—·•»:]\s+|\s+-\s+/)[0].trim();
    return first.length >= 3 ? first : title;
}

/** Every link on the page, absolute, without fragments. */
export function pageLinks(doc, pageUrl) {
    const links = new Set();
    for (const a of doc.querySelectorAll('a[href], link[rel="next"][href]')) {
        if (/nofollow/i.test(a.getAttribute('rel') ?? '') && a.nodeName === 'A') continue;
        const href = normalizeUrl(a.getAttribute('href'), pageUrl);
        if (href) links.add(href);
    }
    return [...links];
}

function removeAll(root, selector) {
    if (!selector) return;
    let nodes;
    try {
        nodes = root.querySelectorAll(selector);
    } catch {
        return;
    }
    for (const el of nodes) el.remove();
}

/** Relative links and image sources to absolute; lazy-loaded image sources picked up. */
function absolutize(doc, pageUrl) {
    const base = doc.querySelector('base[href]')?.getAttribute('href');
    const baseUrl = base ? (normalizeUrl(base, pageUrl) ?? pageUrl) : pageUrl;
    for (const a of doc.querySelectorAll('a[href]')) {
        const href = a.getAttribute('href').trim();
        if (href.startsWith('#') || /^(javascript|mailto|tel):/i.test(href)) continue;
        try {
            a.setAttribute('href', new URL(href, baseUrl).href);
        } catch { /* keep */ }
    }
    for (const img of doc.querySelectorAll('img')) {
        const src = img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || img.getAttribute('src');
        if (!src || src.startsWith('data:')) continue;
        try {
            img.setAttribute('src', new URL(src.trim(), baseUrl).href);
        } catch { /* keep */ }
    }
}

/** Code blocks drawn one element per line (Prism, Shiki, Docusaurus) lose their line breaks in textContent. */
function fixCodeLines(doc) {
    for (const pre of doc.querySelectorAll('pre')) {
        // Line-number gutters would end up inside the code.
        removeAll(pre, '.line-number, .linenumber, .lineno, .gutter, [aria-hidden="true"]');
        for (const br of pre.querySelectorAll('br')) br.replaceWith(doc.createTextNode('\n'));
        for (const line of pre.querySelectorAll('.line, .token-line, .code-line, [data-line], .cm-line')) {
            if (!line.textContent.endsWith('\n') && !line.nextSibling?.textContent?.startsWith('\n')) {
                line.appendChild(doc.createTextNode('\n'));
            }
        }
        // Flatten to <pre><code>text</code></pre>, so Readability cannot strip indentation inside highlighted spans.
        const classes = `${pre.getAttribute('class') ?? ''} ${pre.querySelector('code')?.getAttribute('class') ?? ''}`;
        const lang = classes.match(/(?:language|lang)-([\w+#-]+)/)?.[1] ?? pre.getAttribute('data-language') ?? '';
        const code = doc.createElement('code');
        if (lang) code.setAttribute('class', `language-${lang}`);
        code.textContent = pre.textContent;
        pre.replaceChildren(code);
    }
}

function cleanDocument(doc, pageUrl, removeSelectors) {
    removeAll(doc, JUNK);
    removeAll(doc, BANNERS);
    removeAll(doc, removeSelectors);
    absolutize(doc, pageUrl);
    fixCodeLines(doc);
}

/** Menus, sidebars and pop-ups; page headers and footers too, unless they sit inside the main content. */
function removeChrome(doc) {
    removeAll(doc, CHROME_ALWAYS);
    for (const el of doc.querySelectorAll('header, footer')) {
        if (!el.parentElement?.closest('main, article, [role="main"]')) el.remove();
    }
}

const fragment = (html) => parseHTML(`<!doctype html><html><head></head><body>${html ?? ''}</body></html>`).document;

const textLength = (s) => (s ?? '').replace(/\s+/g, ' ').trim().length;

function readability(document) {
    try {
        return new Readability(document, { keepClasses: true, charThreshold: 200 }).parse();
    } catch {
        return null;
    }
}

/** Signs that a page renders its content with JavaScript: an empty app root or a "please enable JavaScript" notice. */
export function needsJavaScript(html) {
    return /<div[^>]+id=["'](root|app|__next|__nuxt|svelte|q-app)["'][^>]*>\s*<\/div>/i.test(html)
        || /<noscript[^>]*>[^<]*(enable|turn on|activate)[^<]{0,40}javascript/i.test(html);
}

/**
 * Extracts one page.
 * mode: auto (Readability, falling back to the <main> element when Readability drops most of the text),
 * readability, mainElement or fullPage.
 */
export function extractPage(html, pageUrl, {
    mode = 'auto', removeSelectors = '', includeImages = false, includeLinks = true, includeHtml = false,
} = {}) {
    // One parse per page: metadata, links and the heading are read first, then the same document is cleaned.
    const { document: doc } = parseHTML(html);
    const metadata = pageMetadata(doc, pageUrl);
    const links = pageLinks(doc, pageUrl);
    const heading = pageHeading(doc, metadata.title);
    cleanDocument(doc, pageUrl, removeSelectors);

    let contentHtml = '';
    let extraction = mode;
    if (mode === 'fullPage') {
        removeAll(doc, 'nav, [role="navigation"], [role="dialog"], [aria-modal="true"]');
        contentHtml = doc.body?.innerHTML ?? '';
    } else {
        removeChrome(doc);
        const main = doc.querySelector('main, [role="main"], article, #content, #main-content, .main-content') ?? doc.body;
        const fromMain = main?.innerHTML ?? '';
        if (mode === 'mainElement') {
            contentHtml = fromMain;
        } else {
            const mainLength = textLength(main?.textContent);
            const article = readability(doc); // Changes the document, so the main element was read before.
            if (mode === 'readability') {
                contentHtml = article?.content ?? '';
            } else if (article && textLength(article.textContent) >= mainLength * 0.4) {
                // Readability keeps article-like pages clean but can drop most of a docs index or landing page.
                contentHtml = article.content;
                extraction = 'readability';
            } else {
                contentHtml = fromMain;
                extraction = 'mainElement';
            }
        }
    }

    const converter = createConverter({ includeImages, includeLinks });
    let markdown = tidyMarkdown(converter.turndown(contentHtml || ''));
    if (markdown.trim() && heading && !/^#\s/.test(markdown)) markdown = `# ${heading}\n\n${markdown}`;
    const text = markdownToText(markdown);
    const headings = [...markdown.matchAll(/^(#{1,6})\s+(.+)$/gm)]
        .filter((m) => !isInCodeBlock(markdown, m.index))
        .slice(0, 300)
        .map((m) => ({ level: m[1].length, text: markdownToText(m[2]) }));
    const wordCount = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

    return {
        ...metadata,
        headings,
        markdown,
        text,
        html: includeHtml ? cleanHtml(contentHtml) : undefined,
        wordCount,
        tokenEstimate: estimateTokens(markdown),
        extraction,
        links,
    };
}

function isInCodeBlock(md, index) {
    const before = md.slice(0, index).match(/^(```|~~~)/gm);
    return Boolean(before && before.length % 2 === 1);
}

/** Content HTML without classes, ids, styles and data attributes. */
export function cleanHtml(html) {
    const document = fragment(html);
    for (const el of document.body.querySelectorAll('*')) {
        for (const attr of [...el.attributes]) {
            const keep = ['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'lang'].includes(attr.name);
            if (!keep) el.removeAttribute(attr.name);
        }
    }
    return document.body.innerHTML.replace(/\n{3,}/g, '\n\n').trim();
}

/** Rough token count for LLM budgets: about 4 characters per token for English text. */
export function estimateTokens(s) {
    return Math.ceil((s ?? '').length / 4);
}
