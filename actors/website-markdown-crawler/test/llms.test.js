import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FullTextBuilder, buildLlmsTxt } from '../src/llms.js';

test('llms.txt lists pages per site and hides a description repeated on every page', () => {
    const txt = buildLlmsTxt([
        { url: 'https://ex.com/', title: 'Home', description: 'Site default' },
        { url: 'https://ex.com/a', title: 'A', description: 'Site default' },
        { url: 'https://ex.com/b', title: 'B', description: 'About B' },
        { url: 'https://other.org/x', title: 'X', description: null },
    ]);
    assert.equal(txt, '# ex.com\n\n> Site default\n\n## Pages\n\n- [Home](https://ex.com/): Site default\n- [A](https://ex.com/a)\n- [B](https://ex.com/b): About B\n\n# other.org\n\n## Pages\n\n- [X](https://other.org/x)\n');
});

test('llms-full.txt stops at the size limit', () => {
    const b = new FullTextBuilder(120);
    assert.equal(b.add({ url: 'https://ex.com/a', markdown: '# A\n\nText a' }), true);
    assert.equal(b.add({ url: 'https://ex.com/b', markdown: `# B\n\n${'x'.repeat(200)}` }), false);
    assert.equal(b.truncated, true);
    assert.equal(b.toString(), '# A\n\nText a\n\nSource: https://ex.com/a\n');
});
