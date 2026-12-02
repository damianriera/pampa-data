import { Actor, log } from 'apify';

import { InputError, LAYOUTS, normalizeInput } from './input.js';
import { HostLimiter } from './limiter.js';
import { OcrPool } from './ocr.js';
import { processUrl } from './process.js';

export const EXTRA_LANGUAGE_EVENT = 'extra-language';

await Actor.init();

let input;
try {
    input = normalizeInput((await Actor.getInput()) ?? {});
} catch (err) {
    if (err instanceof InputError) await Actor.fail(`Invalid input: ${err.message}`);
    throw err;
}

const failures = input.invalid.map((value) => ({ url: value, error: 'Not a valid public web address' }));
if (failures.length) log.warning(`Skipping ${failures.length} value(s) that are not web addresses: ${input.invalid.slice(0, 5).join(', ')}`);

// OCR is CPU-bound and Apify gives one CPU core per 4 GB of memory, so one worker per core (at least one).
const memoryMb = Number(process.env.ACTOR_MEMORY_MBYTES) || 1024;
const ocr = new OcrPool({ languages: input.languages, psm: LAYOUTS[input.layout], size: Math.max(1, Math.min(8, Math.floor(memoryMb / 4096))) });
const limiter = new HostLimiter(2);
const token = Actor.getEnv().token ?? process.env.APIFY_TOKEN;
let saved = 0;
let done = 0;
let stop = false;

async function handle(url) {
    if (stop) return;
    const { row, failure } = await processUrl(url, input, { limiter, token, ocr });
    if (failure) {
        log.warning(`${url}: ${failure.error}`);
        failures.push(failure);
        return;
    }
    if (stop) return;
    const res = await Actor.pushData(row);
    if (res?.eventChargeLimitReached) {
        if ((res.chargedCount ?? 1) > 0) saved++;
        if (!stop) log.warning('Reached the maximum cost you set for this run. Stopping early; the text read so far is kept.');
        stop = true;
        return;
    }
    saved++;
    // Each extra language makes OCR run one more model over the image, so it is a separate small charge.
    if (input.languages.length > 1) {
        const extra = await Actor.charge({ eventName: EXTRA_LANGUAGE_EVENT, count: input.languages.length - 1 });
        if (extra?.eventChargeLimitReached && !stop) {
            log.warning('Reached the maximum cost you set for this run. Stopping early; the text read so far is kept.');
            stop = true;
        }
    }
    log.info(`${url}: ${row.lineCount} line(s), ${row.wordCount} word(s), ${row.confidence}% confidence`);
}

log.info(`Reading text from ${input.urls.length} image(s), languages: ${input.languages.join('+')}, layout: ${input.layout}...`);
const queue = [...input.urls];
try {
    // Downloads run ahead of the OCR workers, so the CPU never waits for the network.
    await Promise.all(Array.from({ length: Math.min(input.maxConcurrency, queue.length) }, async () => {
        while (queue.length && !stop) {
            await handle(queue.shift());
            done++;
            if (done % 25 === 0) log.info(`Processed ${done}/${input.urls.length} images, ${saved} with text.`);
        }
    }));
} finally {
    await ocr.close();
}

if (failures.length) await Actor.setValue('FAILED', failures);
log.info(`Done: text read from ${saved} image(s); ${failures.length} skipped (not charged, see the FAILED record).`);
if (saved === 0) {
    await Actor.fail('No text could be read from any image. See the FAILED record for the reason per URL.');
}
await Actor.exit();
