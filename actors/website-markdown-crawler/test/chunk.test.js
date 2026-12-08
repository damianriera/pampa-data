import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkMarkdown } from '../src/chunk.js';
import { extractPage } from '../src/extract.js';
import { html } from './helpers.js';

test('splits at headings with the heading path, never inside code blocks', () => {
    const md = '# Guide\n\nIntro text that is long enough to stand alone as a chunk of its own here.\n\n## Install\n\n```sh\n# not a heading\nnpm i x\n```\n\n## Use\n\n### Options\n\nSet them.';
    const chunks = chunkMarkdown(md, { maxTokens: 100 });
    assert.deepEqual(chunks.map((c) => c.headingPath), [['Guide'], ['Guide', 'Install'], ['Guide', 'Use']]);
    assert.match(chunks[1].markdown, /# not a heading\nnpm i x/);
    assert.equal(chunks[2].markdown, '## Use\n\n### Options\n\nSet them.', 'a heading with no text is joined with the next section');
    chunks.forEach((c, i) => assert.equal(c.index, i));
});

test('long sections are split at paragraphs within the token budget', () => {
    const page = extractPage(html('wikipedia_markdown'), 'https://en.wikipedia.org/wiki/Markdown');
    const chunks = chunkMarkdown(page.markdown, { maxTokens: 300 });
    assert.ok(chunks.length > 20);
    for (const c of chunks) assert.ok(c.tokenEstimate <= 300, `chunk ${c.index} has ${c.tokenEstimate} tokens`);
    assert.ok(chunks.some((c) => c.headingPath.join(' > ') === 'Markdown > CommonMark > Standardization'));
    const joined = chunks.map((c) => c.markdown).join('\n\n');
    assert.ok(joined.length >= page.markdown.trim().length * 0.98, 'no text is lost');
});
