import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputError, normalizeInput, toUrl } from '../src/input.js';

test('normalizes URLs, drops duplicates, keeps invalid values for the FAILED record', () => {
    const input = normalizeInput({ urls: ['arxiv.org/pdf/1706.03762', 'https://arxiv.org/pdf/1706.03762', 'not a url', { url: '//cdn.example.com/a.zip' }] });
    assert.deepEqual([...input.urls.keys()], ['https://arxiv.org/pdf/1706.03762', 'https://cdn.example.com/a.zip']);
    assert.deepEqual(input.invalid, ['not a url']);
    assert.equal(input.saveAs, 'files');
    assert.equal(input.fileNameTemplate, '{name}.{ext}');
    assert.equal(input.maxFileSizeMb, 100);
    assert.equal(input.filter, null);
    assert.equal(input.skipHtml, true);
});

test('private and local addresses are refused', () => {
    assert.equal(toUrl('http://localhost/a.pdf'), null);
    assert.equal(toUrl('http://192.168.0.1/a.pdf'), null);
    assert.equal(toUrl('ftp://a.com/x'), null);
    assert.equal(toUrl('file:///etc/passwd'), null);
});

test('dataset mode needs a URL field; {field} needs a dataset', () => {
    assert.throws(() => normalizeInput({ datasetId: 'abc' }), /URL field/);
    const input = normalizeInput({ datasetId: 'abc', urlField: 'logoUrl, images.url', nameField: 'domain', fileNameTemplate: '{field}.{ext}' });
    assert.deepEqual(input.urlFields, ['logoUrl', 'images.url']);
    assert.equal(input.urls.size, 0);
    assert.throws(() => normalizeInput({ urls: ['a.com/x.pdf'], fileNameTemplate: '{field}.{ext}' }), /only when the URLs come from a dataset/);
});

test('validates the options', () => {
    assert.throws(() => normalizeInput({}), InputError);
    assert.throws(() => normalizeInput({ urls: ['a.com/x'], saveAs: 'tar' }), /saveAs/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x'], fileNameTemplate: '{title}' }), /unknown placeholder/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x'], maxFileSizeMb: 0 }), /maxFileSizeMb/);
    assert.throws(() => normalizeInput({ urls: ['a.com/x'], keyPrefix: 'a/b' }), /keyPrefix/);
    assert.equal(normalizeInput({ urls: ['a.com/x'], zipName: 'logos' }).zipName, 'logos.zip');
    assert.deepEqual([...normalizeInput({ urls: ['a.com/x'], fileTypes: ['pdf', 'images'] }).filter.exts].slice(0, 2), ['pdf', 'jpg']);
});

test('data: URIs are accepted as files', () => {
    const input = normalizeInput({ urls: ['data:image/svg+xml;base64,PHN2Zy8+', 'javascript:alert(1)'] });
    assert.deepEqual([...input.urls.keys()], ['data:image/svg+xml;base64,PHN2Zy8+']);
    assert.deepEqual(input.invalid, ['javascript:alert(1)']);
});
