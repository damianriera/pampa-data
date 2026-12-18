import { access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Actor, log } from 'apify';

import { readDatasetLinks } from './dataset.js';
import { processVideo } from './extract.js';
import { InputError, MAX_VIDEOS, addUrls, normalizeInput } from './input.js';

const SCENE_EVENT = 'scene-detection-minute';
const FONT_CANDIDATES = [
    '/usr/share/fonts/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/TTF/DejaVuSans.ttf',
];

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = [...input.invalid];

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
    const room = Math.min(input.maxItems, MAX_VIDEOS - input.urls.size);
    const { links, itemsRead, itemsWithoutLink } = await readDatasetLinks(getPage, { urlFields: input.urlFields, maxLinks: room });
    const byValue = new Map(links.map((l) => [l.value, l]));
    const invalid = [];
    const added = addUrls(links.map((l) => l.value), input.urls, invalid, (value) => ({ source: 'dataset', ...byValue.get(value) }));
    failures.push(...invalid);
    log.info(`Dataset ${input.datasetId}: read ${itemsRead} item(s), found ${links.length} link(s) in "${input.urlFields.join('", "')}", ${added} new video URL(s).`
        + (itemsWithoutLink ? ` ${itemsWithoutLink} item(s) had no link in those fields.` : ''));
    if (input.urls.size === 0) {
        await Actor.setValue('FAILED', failures);
        await Actor.fail(`No usable video links found in the dataset field(s) "${input.urlFields.join('", "')}". Check the field name in the dataset's JSON view.`);
    }
}
for (const f of failures) log.warning(`Skipping ${f.url}: ${f.error}`);

const store = input.keyValueStoreName ? await Actor.openKeyValueStore(input.keyValueStoreName) : await Actor.openKeyValueStore();
const env = Actor.getEnv();
const token = env.token ?? process.env.APIFY_TOKEN;
const tmpDir = await mkdtemp(join(tmpdir(), 'frames-'));
let fontFile = null;
for (const f of FONT_CANDIDATES) {
    try {
        await access(f);
        fontFile = f;
        break;
    } catch { /* next */ }
}

let stop = false;
let frames = 0;
let videosOk = 0;
let sceneMinutes = 0;
const skippedTimes = [];
const charging = Actor.getChargingManager?.();

const deps = {
    tmpDir,
    token,
    fontFile,
    save: async (key, buffer, contentType) => {
        await store.setValue(key, buffer, { contentType });
        return store.getPublicUrl(key);
    },
    emit: async (row) => {
        const res = await Actor.pushData(row);
        frames++;
        if (res?.eventChargeLimitReached) stop = true;
        return { stop };
    },
    sceneBudget: () => {
        try {
            const n = charging?.calculateMaxEventChargeCountWithinLimit(SCENE_EVENT);
            return Number.isFinite(n) ? n : Infinity;
        } catch {
            return Infinity;
        }
    },
    chargeScenes: async (count) => {
        sceneMinutes += count;
        const res = await Actor.charge({ eventName: SCENE_EVENT, count });
        if (res?.eventChargeLimitReached) stop = true;
        return { stop };
    },
};

const total = input.urls.size;
const what = {
    interval: `a frame every ${input.intervalSeconds} s`,
    count: `${input.frameCount} evenly spaced frames`,
    timestamps: `${input.timestamps.length} chosen time(s)`,
    keyframes: 'every keyframe',
    scenes: `scene changes (threshold ${input.sceneThreshold}, ${input.scenePrecision})`,
}[input.mode];
log.info(`Extracting ${what} from ${total} video(s), up to ${input.maxFramesPerVideo} per video, as ${input.format.toUpperCase()}${input.width ? ` at most ${input.width} px wide` : ''}...`);

const queue = [...input.urls.entries()].map(([url, meta], i) => [url, { ...meta, index: i + 1 }]);
let done = 0;
await Promise.all(Array.from({ length: Math.min(input.maxConcurrency, queue.length) }, async () => {
    while (queue.length && !stop) {
        const [url, meta] = queue.shift();
        const started = Date.now();
        const res = await processVideo(url, meta, input, deps);
        done++;
        skippedTimes.push(...res.skipped);
        if (res.failure) {
            log.warning(`${url}: ${res.failure.error}`);
            failures.push(res.failure);
        } else {
            videosOk++;
            log.info(`[${done}/${total}] ${url}: ${res.saved} frame(s) in ${Math.round((Date.now() - started) / 100) / 10} s`
                + (res.skipped.length ? `, ${res.skipped.length} time(s) skipped` : ''));
        }
        if (res.stop) stop = true;
    }
}));
if (stop) log.warning('Reached the maximum cost you set for this run. Stopped early; the frames saved so far are kept.');
await rm(tmpDir, { recursive: true, force: true });

if (failures.length || skippedTimes.length) await Actor.setValue('FAILED', { videos: failures, skippedFrames: skippedTimes });
log.info(`Done: ${frames} frame(s) from ${videosOk} video(s)` + (sceneMinutes ? `, ${sceneMinutes} scene-detection minute(s)` : '')
    + (failures.length ? `; ${failures.length} video(s) failed (not charged, see the FAILED record).` : '.'));
if (frames === 0) {
    await Actor.fail('No frame could be extracted. See the FAILED record for the reason per video.');
}
await Actor.exit();
