import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createConverter, markdownToText, tidyMarkdown } from '../src/markdown.js';

const md = (html, opts) => tidyMarkdown(createConverter(opts).turndown(html));

test('tables become GFM tables, colspans padded, pipes escaped', () => {
    const out = md('<table><tr><th>Plan</th><th>Price</th></tr><tr><td>Pro | Team</td><td>$10</td></tr><tr><td colspan="2">Note</td></tr></table>');
    assert.equal(out, '| Plan | Price |\n| --- | --- |\n| Pro \\| Team | $10 |\n| Note |  |\n');
});

test('layout tables (one column or nested) become plain lines', () => {
    assert.equal(md('<table><tr><td>One</td></tr><tr><td>Two</td></tr></table>'), 'One\nTwo\n');
    assert.equal(md('<table><tr><td><table><tr><td>a</td><td>b</td></tr></table></td><td>c</td></tr></table>'), 'a b c\n');
});

test('fenced code keeps the language', () => {
    assert.equal(md('<pre><code class="language-python">print("hi")\n</code></pre>'), '```python\nprint("hi")\n```\n');
});

test('empty, in-page and javascript links are dropped or unwrapped; card links link the first line', () => {
    assert.equal(md('<h2>Setup<a href="#setup">#</a></h2>'), '## Setup\n');
    assert.equal(md('<p><a href="#x">see below</a> and <a href="javascript:void(0)">click</a></p>'), 'see below and click\n');
    assert.equal(md('<a href="https://a.com/x"><h4>Card title</h4><p>Card text</p></a>'), '#### [Card title](https://a.com/x)\n\nCard text\n');
    assert.equal(md('<p><a href="https://a.com/w (x)" title="T">w</a></p>'), '[w](https://a.com/w%20%28x%29)\n');
});

test('images only when asked, never data: URLs', () => {
    const html = '<p><img src="https://a.com/i.png" alt="Logo"><img src="data:image/png;base64,AAA"></p>';
    assert.equal(md(html), '');
    assert.equal(md(html, { includeImages: true }), '![Logo](https://a.com/i.png)\n');
});

test('markdownToText strips syntax and keeps words', () => {
    const text = markdownToText('# Title\n\nSome **bold** and _it_ text with a [link](https://a.com) and `code`.\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n```js\nlet x = 1;\n```');
    assert.equal(text, 'Title\n\nSome bold and it text with a link and code.\n\nA\tB\n\n1\t2\n\nlet x = 1;');
});
