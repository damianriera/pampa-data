import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractPage, needsJavaScript, pageHeading } from '../src/extract.js';
import { decodeHtml, isHtmlResponse } from '../src/fetch.js';
import { fixture, html } from './helpers.js';
import { parseHTML } from 'linkedom';

test('docs page: metadata, H1 heading, clean Markdown without heading anchors', () => {
    const page = extractPage(html('crawlee_intro'), 'https://crawlee.dev/js/docs/introduction');
    assert.equal(page.extraction, 'readability');
    assert.match(page.title, /^Introduction \| Crawlee/);
    assert.equal(page.description, 'Your first steps into the world of scraping with Crawlee');
    assert.equal(page.language, 'en');
    assert.equal(page.canonicalUrl, 'https://crawlee.dev/js/docs/introduction');
    assert.ok(page.markdown.startsWith('# Introduction\n\n'));
    assert.match(page.markdown, /\*\*build reliable scrapers\. Fast\.\*\*/);
    assert.match(page.markdown, /^### 👾 HTTP crawling$/m, 'heading kept without the "Direct link" anchor');
    assert.doesNotMatch(page.markdown, /Direct link/);
    assert.ok(page.wordCount > 200);
    assert.equal(page.tokenEstimate, Math.ceil(page.markdown.length / 4));
    assert.ok(page.links.includes('https://crawlee.dev/js/docs/introduction/setting-up'));
    assert.equal(page.html, undefined);
});

test('code blocks keep their lines and indentation (highlighted one element per line)', () => {
    const page = extractPage(html('react_learn'), 'https://react.dev/learn');
    assert.match(page.markdown, /```\nfunction MyButton\(\) \{\n {2}return \(\n {4}<button>I'm a button<\/button>\n {2}\);\n\}\n```/);
    assert.ok(page.headings.some((h) => h.level === 2 && h.text === 'Creating and nesting components'));
    assert.ok(!page.headings.some((h) => h.text.startsWith('function')));
});

test('Wikipedia: GFM tables, links with parentheses escaped, no link titles', () => {
    const page = extractPage(html('wikipedia_markdown'), 'https://en.wikipedia.org/wiki/Markdown');
    assert.ok(page.markdown.startsWith('# Markdown\n'));
    assert.match(page.markdown, /^\| Filename extensions \| \.md, \.markdown\[1\]\[2\] \|$/m);
    assert.match(page.markdown, /\[conventions\]\(https:\/\/en\.wikipedia\.org\/wiki\/Convention_%28norm%29\)/);
    assert.doesNotMatch(page.markdown, /\]\(https:\/\/en\.wikipedia\.org\/[^)\s]+ "/, 'no "title" parts in links');
    assert.doesNotMatch(page.markdown, /<table|<div/);
    assert.equal(page.publishedAt, '2005-08-09T19:56:00.000Z');
});

test('auto mode falls back to the <main> element when Readability keeps only a sidebar', () => {
    const auto = extractPage(html('python_about'), 'https://www.python.org/about/');
    const readability = extractPage(html('python_about'), 'https://www.python.org/about/', { mode: 'readability' });
    assert.equal(auto.extraction, 'mainElement');
    assert.ok(auto.wordCount > readability.wordCount * 2);
    assert.match(auto.markdown, /## Getting Started/);
});

test('fullPage mode keeps more than mainElement; images only on request; clean HTML on request', () => {
    const url = 'https://www.python.org/about/';
    const full = extractPage(html('python_about'), url, { mode: 'fullPage' });
    const main = extractPage(html('python_about'), url, { mode: 'mainElement', includeImages: true, includeHtml: true });
    assert.ok(full.wordCount > main.wordCount);
    assert.doesNotMatch(full.markdown, /!\[/);
    assert.doesNotMatch(main.html, /class=|style=|<script/);
    const noLinks = extractPage(html('python_about'), url, { mode: 'mainElement', includeLinks: false });
    assert.doesNotMatch(noLinks.markdown, /\]\(http/);
    assert.match(noLinks.markdown, /Beginner's Guide, Programmers/);
});

test('removeSelectors drops extra elements', () => {
    const page = extractPage(html('python_about'), 'https://www.python.org/about/', { mode: 'mainElement', removeSelectors: 'ul' });
    assert.doesNotMatch(page.markdown, /Beginner's Guide, Programmers/);
});

test('JavaScript-only app shells are detected', () => {
    assert.equal(needsJavaScript(html('excalidraw')), true);
    assert.equal(needsJavaScript(html('crawlee_intro')), false);
    assert.ok(extractPage(html('excalidraw'), 'https://excalidraw.com/').wordCount < 50);
});

test('pageHeading falls back to the title without the site name', () => {
    const { document } = parseHTML('<html><head><title>Pricing | Acme Inc</title></head><body><p>x</p></body></html>');
    assert.equal(pageHeading(document, 'Pricing | Acme Inc'), 'Pricing');
});

test('decodeHtml honours a non-UTF-8 charset; isHtmlResponse checks type and body', () => {
    const latin = Buffer.from('<html><body>Caf\xe9</body></html>', 'latin1');
    assert.match(decodeHtml({ buffer: latin, contentType: 'text/html; charset=ISO-8859-1' }), /Café/);
    const meta = Buffer.concat([Buffer.from('<html><head><meta charset="windows-1252"></head><body>'), Buffer.from([0x93, 0x41, 0x94]), Buffer.from('</body></html>')]);
    assert.match(decodeHtml({ buffer: meta, contentType: 'text/html' }), /“A”/);
    assert.equal(isHtmlResponse(fixture('crawlee_intro')), true);
    assert.equal(isHtmlResponse({ contentType: 'application/pdf', buffer: Buffer.from('%PDF') }), false);
    assert.equal(isHtmlResponse({ contentType: '', buffer: Buffer.from('<!DOCTYPE html><html>') }), true);
});
