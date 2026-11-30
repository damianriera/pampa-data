import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hideCss, isAdHost, pageCss } from '../src/hide.js';

test('page CSS includes banners, user selectors and custom CSS', () => {
    const css = pageCss({ hideCookieBanners: true, hideSelectors: ['.chat'], customCss: 'body{zoom:1}' });
    assert.match(css, /#onetrust-banner-sdk \{ display: none !important/);
    assert.match(css, /\.chat \{ display: none/);
    assert.match(css, /body\{zoom:1\}/);
    assert.equal(pageCss({ hideCookieBanners: false, hideSelectors: [], customCss: '' }), '');
    assert.equal(hideCss(['a', 'b']).split('\n').length, 2);
});

test('ad hosts', () => {
    assert.equal(isAdHost('securepubads.g.doubleclick.net'), true);
    assert.equal(isAdHost('doubleclick.net'), true);
    assert.equal(isAdHost('notdoubleclick.net'), false);
    assert.equal(isAdHost('example.com'), false);
});
