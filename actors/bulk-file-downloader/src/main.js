import { mkdtemp, rm, stat, statfs } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Actor, log } from 'apify';

import { readDatasetLinks } from './dataset.js';
import { storedContentType } from './filetype.js';
import { InputError, MAX_URLS, addUrls, normalizeInput } from './input.js';
import { HostLimiter } from './limiter.js';
import { Namer } from './naming.js';
import { processUrl, sizeBlocks } from './process.js';
import { makeSaver } from './storage.js';
import { ZipBuilder } from './zip.js';

const SIZE_EVENT = 'extra-5-mb';
const MB = 1048576;

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = input.invalid.map((value) => ({ url: value, error: 'Not a valid public web address' }));

if (input.datasetId) {
    let getPage;
    if (Actor.isAtHome()) {
        const client = Actor.newClient();
        const info = await client.dataset(input.datasetId).get().catch((err) => {
            log.warning(`Could not open the dataset: ${err.message}`);
            return null;
        });
        if (!info) await Actor.fail(`Dataset "${input.datasetId}" was not found or this run may not read it. Pick it with the dataset picker, or use its ID.`);
        getPage = async (offset, limit) => client.dataset(input.datasetId).listItems({ offset, limit, clean: true });
    } else {
        const ds = await Actor.openDataset(input.datasetId);
        getPage = async (offset, limit) => ds.getData({ offset, limit, clean: true });
    }
    const room = Math.min(input.maxItems, MAX_URLS - input.urls.size);
    const { links, itemsRead, itemsWithoutLink } = await readDatasetLinks(getPage, {
        urlFields: input.urlFields, nameField: input.nameField, maxLinks: room,
    });
    const byValue = new Map(links.map((l) => [l.value, l]));
    const added = addUrls(links.map((l) => l.value), input.urls, input.invalid, (value) => ({ source: 'dataset', ...byValue.get(value) }));
    log.info(`Dataset ${input.datasetId}: read ${itemsRead} item(s), found ${links.length} link(s) in "${input.urlFields.join('", "')}", ${added} new file URL(s).`
        + (itemsWithoutLink ? ` ${itemsWithoutLink} item(s) had no link in those fields.` : ''));
    for (const value of input.invalid.slice(failures.length)) failures.push({ url: value, error: 'Not a valid public web address' });
    if (input.urls.size === 0) {
        await Actor.setValue('FAILED', failures);
        await Actor.fail(`No file URLs found in the dataset field(s) "${input.urlFields.join('", "')}". Check the field name in the dataset's JSON view.`);
    }
}
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not web addresses: ${failures.slice(0, 3).map((f) => f.url).join(', ')}`);

const store = input.keyValueStoreName ? await Actor.openKeyValueStore(input.keyValueStoreName) : await Actor.openKeyValueStore();
const env = Actor.getEnv();
const token = env.token ?? process.env.APIFY_TOKEN;
// Same internal API address as the SDK (an explicit public URL would make uploads count as external data transfer).
const streamClient = Actor.isAtHome() ? Actor.newClient({ maxRetries: 0 }) : null;
const save = makeSaver(store, streamClient);
const tmpDir = await mkdtemp(join(tmpdir(), 'files-'));
try {
    const fsInfo = await statfs(tmpDir);
    log.info(`Free disk space: ${Math.round((fsInfo.bavail * fsInfo.bsize) / MB)} MB.`);
} catch { /* not critical */ }

const zip = input.saveAs === 'files' ? null : new ZipBuilder(join(tmpDir, 'archive.zip'));
const zipUrl = zip ? store.getPublicUrl(input.zipName) : null;
input.indexWidth = String(input.urls.size).length;
const deps = {
    tmpDir,
    namer: new Namer(input.keyPrefix),
    save,
    zip,
    zipUrl,
    limiter: new HostLimiter(3),
    token,
    budget: { remaining: input.maxTotalSizeMb * MB },
    contentTypeOf: storedContentType,
};

let saved = 0;
let done = 0;
let totalBytes = 0;
let stop = false;

async function handle(url, meta) {
    if (stop) return;
    const { row, failure } = await processUrl(url, meta, input, deps);
    if (failure) {
        log.warning(`${failure.url}: ${failure.error}`);
        failures.push(failure);
        return;
    }
    const res = await Actor.pushData(row);
    saved++;
    totalBytes += row.bytes;
    log.info(`${row.url}: ${row.extension}, ${row.sizeMb} MB -> ${row.key ?? row.zipPath}`);
    if (res?.eventChargeLimitReached) {
        stop = true;
        return;
    }
    // Every started 5 MB after the first 5 MB; "both" stores the data twice.
    const blocks = sizeBlocks(row.bytes) * (input.saveAs === 'both' ? 2 : 1);
    if (blocks > 0) {
        const charged = await Actor.charge({ eventName: SIZE_EVENT, count: blocks });
        if (charged?.eventChargeLimitReached) stop = true;
    }
}

const total = input.urls.size;
log.info(`Downloading ${total} file(s) (${input.saveAs === 'files' ? 'one record per file' : input.saveAs === 'zip' ? `into ${input.zipName}` : `one record per file and ${input.zipName}`})...`);
const queue = [...input.urls.entries()].map(([url, meta], i) => [url, { ...meta, index: i + 1 }]);
await Promise.all(Array.from({ length: Math.min(input.maxConcurrency, queue.length) }, async () => {
    while (queue.length && !stop) {
        const [url, meta] = queue.shift();
        await handle(url, meta);
        done++;
        if (done % 50 === 0) log.info(`Processed ${done}/${total} URLs, ${saved} file(s) saved.`);
    }
}));
if (stop) log.warning('Reached the maximum cost you set for this run. Stopped early; the files downloaded so far are kept.');

if (zip && zip.count > 0) {
    await zip.finish();
    const { size } = await stat(zip.path);
    log.info(`Uploading ${input.zipName} (${zip.count} file(s), ${Math.round((size / MB) * 10) / 10} MB)...`);
    try {
        await save(input.zipName, zip.path, 'application/zip', size);
        log.info(`ZIP ready: ${zipUrl}`);
    } catch (err) {
        await rm(tmpDir, { recursive: true, force: true });
        if (failures.length) await Actor.setValue('FAILED', failures);
        await Actor.fail(`Could not save the ZIP file: ${err.message}`);
    }
}
await rm(tmpDir, { recursive: true, force: true });

if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: ${saved} file(s) saved (${Math.round((totalBytes / MB) * 10) / 10} MB)` + (failures.length ? `; ${failures.length} skipped (not charged, see the FAILED record).` : '.'));
if (saved === 0) {
    await Actor.fail('No file could be downloaded. See the FAILED record for the reason per URL.');
}
await Actor.exit();
