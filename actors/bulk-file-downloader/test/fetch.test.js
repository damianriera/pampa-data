import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { authHeaders, downloadToFile, downloadWithRetries, fileNameOf, saveDataUri, shortUri } from '../src/fetch.js';
import { parseTypeFilter } from '../src/filetype.js';
import { fetchStub, fixture } from './helpers.js';

const dir = mkdtempSync(join(tmpdir(), 'bfd-test-'));
let n = 0;
const tmp = () => join(dir, `t${n++}`);

test('streams a file to disk with size and SHA-256, following redirects', async () => {
    const pdf = fixture('dummy.pdf');
    const fetchImpl = fetchStub({
        'https://a.com/get?id=1': { redirectTo: '/files/Annual%20Report.pdf' },
        'https://a.com/files/Annual%20Report.pdf': { body: pdf, headers: { 'content-type': 'application/pdf', 'content-length': String(pdf.length) } },
    });
    const path = tmp();
    const file = await downloadToFile('https://a.com/get?id=1', path, { fetchImpl });
    assert.equal(file.finalUrl, 'https://a.com/files/Annual%20Report.pdf');
    assert.equal(file.fileName, 'Annual Report.pdf');
    assert.equal(file.ext, 'pdf');
    assert.equal(file.bytes, pdf.length);
    assert.equal(file.sha256, createHash('sha256').update(pdf).digest('hex'));
    assert.deepEqual(readFileSync(path), pdf);
});

test('web pages are refused unless skipHtml is off', async () => {
    const fetchImpl = fetchStub({ 'https://a.com/': { body: fixture('page.html'), headers: { 'content-type': 'text/html; charset=UTF-8' } } });
    const path = tmp();
    await assert.rejects(downloadToFile('https://a.com/', path, { fetchImpl }), /web page, not a file/);
    assert.equal(existsSync(path), false);
    const file = await downloadToFile('https://a.com/', tmp(), { fetchImpl, skipHtml: false });
    assert.equal(file.ext, 'html');
});

test('the type filter stops a download after the first bytes', async () => {
    const fetchImpl = fetchStub({ 'https://a.com/x.png': { body: fixture('logo.png'), headers: { 'content-type': 'image/png' } } });
    await assert.rejects(downloadToFile('https://a.com/x.png', tmp(), { fetchImpl, filter: parseTypeFilter(['pdf']) }), /"png".*not in "File types to keep"/);
});

test('files over the cap are refused, declared or not, and nothing stays on disk', async () => {
    const png = fixture('logo.png');
    const fetchImpl = fetchStub({
        'https://a.com/declared.png': { body: png, headers: { 'content-type': 'image/png', 'content-length': String(png.length) } },
        'https://a.com/chunked.png': { body: png, headers: { 'content-type': 'image/png' } },
    });
    await assert.rejects(downloadToFile('https://a.com/declared.png', tmp(), { fetchImpl, maxBytes: 50000 }), /larger than/);
    const path = tmp();
    await assert.rejects(downloadToFile('https://a.com/chunked.png', path, { fetchImpl, maxBytes: 50000 }), /larger than/);
    assert.equal(existsSync(path), false);
});

test('HTTP errors, empty files and odd statuses', async () => {
    const fetchImpl = fetchStub({
        'https://a.com/private.pdf': { status: 403, body: 'no' },
        'https://a.com/empty.bin': { body: '' },
        'https://a.com/partial': { status: 206, body: 'abc' },
    });
    await assert.rejects(downloadToFile('https://a.com/private.pdf', tmp(), { fetchImpl }), /HTTP 403 \(access denied/);
    await assert.rejects(downloadToFile('https://a.com/missing.pdf', tmp(), { fetchImpl }), /HTTP 404/);
    await assert.rejects(downloadToFile('https://a.com/empty.bin', tmp(), { fetchImpl }), /Empty file/);
    await assert.rejects(downloadToFile('https://a.com/partial', tmp(), { fetchImpl }), /Unexpected HTTP 206/);
});

test('retries 503 and network errors, not 404', async () => {
    let calls = 0;
    const pdf = fixture('dummy.pdf');
    const fetchImpl = fetchStub({
        'https://a.com/flaky.pdf': () => (++calls < 3 ? { status: 503, body: 'busy' } : { body: pdf, headers: { 'content-type': 'application/pdf' } }),
    });
    const file = await downloadWithRetries('https://a.com/flaky.pdf', tmp(), { fetchImpl }, { baseDelayMs: 1 });
    assert.equal(file.bytes, pdf.length);
    assert.equal(calls, 3);
    const seen = [];
    await assert.rejects(downloadWithRetries('https://a.com/none.pdf', tmp(), { fetchImpl: fetchStub({}, seen) }, { baseDelayMs: 1 }), /HTTP 404/);
    assert.equal(seen.length, 1);
});

test('the token goes to api.apify.com only', async () => {
    assert.deepEqual(authHeaders('https://api.apify.com/v2/key-value-stores/x/records/a', 't'), { authorization: 'Bearer t' });
    assert.deepEqual(authHeaders('https://example.com/a.pdf', 't'), {});
    assert.deepEqual(authHeaders('http://api.apify.com/a', 't'), {});
});

test('fileNameOf reads Content-Disposition', () => {
    assert.equal(fileNameOf('https://a.com/x', 'attachment; filename="report.pdf"'), 'report.pdf');
    assert.equal(fileNameOf('https://a.com/x', "attachment; filename*=UTF-8''caf%C3%A9.csv"), 'café.csv');
    assert.equal(fileNameOf('https://a.com/', null), null);
});

test('compressed responses are not checked against Content-Length', async () => {
    const png = fixture('logo.png');
    const fetchImpl = async () => new Response(png, { headers: { 'content-type': 'image/x-icon', 'content-length': String(png.length + 5), 'content-encoding': 'br' } });
    const file = await downloadToFile('https://shop.example.com/favicon.ico', tmp(), { fetchImpl });
    assert.equal(file.bytes, png.length);
    assert.equal(file.ext, 'png');
});

test('data: URIs (inline SVG logos, base64 images) are saved without a request', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const b64 = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    const path = tmp();
    const file = await saveDataUri(b64, path);
    assert.equal(file.ext, 'svg');
    assert.equal(file.bytes, svg.length);
    assert.equal(readFileSync(path, 'utf8'), svg);
    const plain = await saveDataUri(`data:image/svg+xml,${encodeURIComponent(svg)}`, tmp());
    assert.equal(plain.bytes, svg.length);
    await assert.rejects(saveDataUri(b64, tmp(), { filter: parseTypeFilter(['png']) }), /"svg".*not in/);
    assert.match(shortUri(b64), /^data:image\/svg\+xml;base64,.{20,}\.\.\.\(\d+ chars\)$/);
    assert.equal(shortUri('https://a.com/' + 'x'.repeat(100)), 'https://a.com/' + 'x'.repeat(100));
});
