import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reportKey } from '../src/keys.js';
import { lighthouseOptions } from '../src/lighthouse.js';
import { normalizeInput } from '../src/input.js';

test('report keys are unique, readable and valid key-value store keys', () => {
    assert.equal(reportKey(0, 'https://www.example.com/', 'mobile', 'html'), 'report-001-example.com-mobile.html');
    assert.equal(reportKey(41, 'https://shop.example.com/a_b/c?x=1', 'desktop', 'json'), 'report-042-shop.example.com-a-b-c-desktop.json');
    assert.match(reportKey(9, `https://example.com/${'x'.repeat(500)}`, 'mobile', 'html'), /^[a-zA-Z0-9!\-_.'()]{1,250}$/);
});

test('lighthouse options follow the input', () => {
    const input = normalizeInput({ urls: ['a.com'], categories: ['seo'], throttling: 'none', saveHtmlReport: false, timeoutSecs: 60 });
    const { flags, config } = lighthouseOptions('desktop', input);
    assert.equal(flags.output, 'json');
    assert.deepEqual(flags.onlyCategories, ['seo']);
    assert.equal(flags.throttlingMethod, 'provided');
    assert.equal(flags.maxWaitForLoad, 60000);
    assert.equal(flags.disableFullPageScreenshot, true);
    assert.ok(flags.skipAudits.includes('bf-cache'));
    assert.equal(config.settings.formFactor, 'desktop');
    assert.equal(lighthouseOptions('mobile', normalizeInput({ urls: ['a.com'] })).config, undefined);
});
