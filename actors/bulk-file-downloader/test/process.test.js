import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { storedContentType } from '../src/filetype.js';
import { normalizeInput } from '../src/input.js';
import { Namer } from '../src/naming.js';
import { processUrl, sizeBlocks } from '../src/process.js';
import { ZipBuilder } from '../src/zip.js';
import { fetchStub, fixture, memoryStore } from './helpers.js';

const fetchImpl = fetchStub({
    'https://a.com/docs/report': { body: fixture('dummy.pdf'), headers: { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="Q3 report.pdf"' } },
    'https://b.com/logo.png': { body: fixture('logo.png'), headers: { 'content-type': 'image/png' } },
    'https://b.com/codes.csv': { body: fixture('data.csv'), headers: { 'content-type': 'text/plain' } },
    'https://b.com/': { body: fixture('page.html'), headers: { 'content-type': 'text/html' } },
});

function setup(raw, { zip = false } = {}) {
    const input = normalizeInput({ urls: ['https://a.com/docs/report'], ...raw });
    input.indexWidth = 2;
    const tmpDir = mkdtempSync(join(tmpdir(), 'bfd-proc-'));
    const store = memoryStore();
    const deps = {
        tmpDir, fetchImpl, namer: new Namer(input.keyPrefix), save: store.save, contentTypeOf: storedContentType,
        zip: zip ? new ZipBuilder(join(tmpDir, 'archive.zip')) : null, zipUrl: 'https://api.apify.com/v2/key-value-stores/test/records/files.zip',
        budget: { remaining: input.maxTotalSizeMb * 1048576 },
    };
    return { input, deps, store, tmpDir };
}

test('sizeBlocks: first 5 MB included, then one per started 5 MB', () => {
    assert.equal(sizeBlocks(0), 0);
    assert.equal(sizeBlocks(5 * 1048576), 0);
    assert.equal(sizeBlocks(5 * 1048576 + 1), 1);
    assert.equal(sizeBlocks(12 * 1048576), 2);
    assert.equal(sizeBlocks(100 * 1048576), 19);
});

test('a file becomes one row with a link, its real type and a hash; temp file removed', async () => {
    const { input, deps, store, tmpDir } = setup({ fileNameTemplate: '{index}-{name}.{ext}' });
    const { row, failure } = await processUrl('https://a.com/docs/report', { index: 3, source: 'input' }, input, deps);
    assert.equal(failure, undefined);
    assert.equal(row.key, '03-Q3-report.pdf');
    assert.equal(row.extension, 'pdf');
    assert.equal(row.contentType, 'application/pdf');
    assert.equal(row.bytes, fixture('dummy.pdf').length);
    assert.match(row.sha256, /^[0-9a-f]{64}$/);
    assert.equal(row.downloadUrl, 'https://api.apify.com/v2/key-value-stores/test/records/03-Q3-report.pdf');
    assert.equal(row.zipPath, null);
    assert.equal(store.files.get('03-Q3-report.pdf').contentType, 'application/pdf');
    assert.deepEqual(readdirSync(tmpDir), []);
});

test('web pages and filtered types are failures (not charged)', async () => {
    const { input, deps } = setup({ fileTypes: ['pdf', 'png'] });
    const page = await processUrl('https://b.com/', { index: 1, source: 'input' }, input, deps);
    assert.match(page.failure.error, /web page/);
    const csv = await processUrl('https://b.com/codes.csv', { index: 2, source: 'dataset', itemIndex: 9, field: 'file' }, input, deps);
    assert.match(csv.failure.error, /"csv".*not in/);
    assert.equal(csv.failure.datasetItemIndex, 9);
});

test('ZIP mode: rows point into one ZIP with folders, which unzips to the original bytes', async () => {
    const { input, deps, store, tmpDir } = setup({ saveAs: 'zip', fileNameTemplate: '{host}/{name}.{ext}' }, { zip: true });
    const urls = ['https://a.com/docs/report', 'https://b.com/logo.png', 'https://b.com/codes.csv'];
    const rows = [];
    for (const [i, url] of urls.entries()) rows.push((await processUrl(url, { index: i + 1, source: 'input' }, input, deps)).row);
    assert.deepEqual(rows.map((r) => r.zipPath), ['a.com/Q3-report.pdf', 'b.com/logo.png', 'b.com/codes.csv']);
    assert.equal(rows[0].key, null);
    assert.equal(rows[0].downloadUrl, null);
    assert.equal(store.files.size, 0);
    await deps.zip.finish();
    const out = join(tmpDir, 'out');
    execFileSync('unzip', ['-q', deps.zip.path, '-d', out]);
    assert.deepEqual(execFileSync('sha256sum', [join(out, 'b.com/logo.png')]).toString().split(' ')[0], rows[1].sha256);
    assert.equal(existsSync(join(out, 'b.com/codes.csv')), true);
});

test('maximum total size stops further downloads', async () => {
    const { input, deps } = setup({});
    deps.budget.remaining = 20000;
    const ok = await processUrl('https://a.com/docs/report', { index: 1, source: 'input' }, input, deps);
    assert.ok(ok.row);
    const over = await processUrl('https://b.com/logo.png', { index: 2, source: 'input' }, input, deps);
    assert.match(over.failure.error, /over "Maximum total size"/);
});
