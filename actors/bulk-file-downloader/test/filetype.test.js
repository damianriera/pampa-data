import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isHtml, matchesFilter, parseTypeFilter, resolveExtension, sniff, storedContentType } from '../src/filetype.js';
import { fixture } from './helpers.js';

test('sniff recognises real files by their first bytes', () => {
    assert.equal(sniff(fixture('dummy.pdf')), 'pdf');
    assert.equal(sniff(fixture('logo.png')), 'png');
    assert.equal(sniff(fixture('docx-head.bin')), 'zip');
    assert.equal(sniff(fixture('data.csv')), null);
    assert.equal(sniff(fixture('page.html')), null);
    assert.equal(sniff(Buffer.from('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>')), 'svg');
    assert.equal(sniff(Buffer.from([0x1f, 0x8b, 8, 0, 0, 0])), 'gz');
});

test('isHtml by Content-Type or by content', () => {
    assert.equal(isHtml(fixture('page.html'), ''), true);
    assert.equal(isHtml(Buffer.from('x'), 'text/html; charset=utf-8'), true);
    assert.equal(isHtml(fixture('data.csv'), 'text/plain'), false);
    assert.equal(isHtml(fixture('dummy.pdf'), 'application/pdf'), false);
});

test('resolveExtension prefers the bytes, keeps Office names for ZIP containers', () => {
    assert.equal(resolveExtension({ head: fixture('docx-head.bin'), contentType: 'application/octet-stream', fileName: 'report.docx' }), 'docx');
    assert.equal(resolveExtension({ head: fixture('docx-head.bin'), contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', fileName: 'download' }), 'docx');
    assert.equal(resolveExtension({ head: fixture('docx-head.bin'), contentType: '', fileName: 'x' }), 'zip');
    assert.equal(resolveExtension({ head: fixture('dummy.pdf'), contentType: 'application/octet-stream', fileName: 'get.php' }), 'pdf');
    assert.equal(resolveExtension({ head: fixture('logo.png'), contentType: 'image/png', fileName: 'logo.jpg' }), 'png');
    assert.equal(resolveExtension({ head: fixture('data.csv'), contentType: 'text/csv', fileName: 'export' }), 'csv');
    assert.equal(resolveExtension({ head: fixture('data.csv'), contentType: 'text/plain', fileName: 'codes.csv' }), 'csv');
    assert.equal(resolveExtension({ head: Buffer.from('abc'), contentType: '', fileName: 'download.php' }), 'bin');
});

test('storedContentType replaces generic types', () => {
    assert.equal(storedContentType('application/octet-stream', 'pdf'), 'application/pdf');
    assert.equal(storedContentType('', 'docx'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    assert.equal(storedContentType('text/csv; charset=UTF-8', 'csv'), 'text/csv; charset=utf-8');
    assert.equal(storedContentType('application/pdf; qs=0.001', 'pdf'), 'application/pdf');
});

test('type filter: extensions, MIME wildcards and groups', () => {
    assert.equal(parseTypeFilter([]), null);
    const f = parseTypeFilter(['.PDF', 'image/*', 'archives']);
    assert.equal(matchesFilter(f, { ext: 'pdf', contentType: 'application/pdf' }), true);
    assert.equal(matchesFilter(f, { ext: 'png', contentType: '' }), true);
    assert.equal(matchesFilter(f, { ext: '7z', contentType: '' }), true);
    assert.equal(matchesFilter(f, { ext: 'csv', contentType: 'text/csv' }), false);
    const g = parseTypeFilter(['jpeg', 'documents']);
    assert.equal(matchesFilter(g, { ext: 'jpg', contentType: 'image/jpeg' }), true);
    assert.equal(matchesFilter(g, { ext: 'docx', contentType: '' }), true);
    assert.equal(matchesFilter(g, { ext: 'mp4', contentType: 'video/mp4' }), false);
});
