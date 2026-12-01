// A small pool of tesseract.js workers using the language data bundled in node_modules (nothing is downloaded).
import { mkdtempSync, symlinkSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createWorker, OEM } from 'tesseract.js';

const require = createRequire(import.meta.url);

export class OcrTimeoutError extends Error {}

/** tesseract.js reads every language from one folder, so link the bundled best_int files of each language into one. */
export function languageFolder(languages) {
    const dir = mkdtempSync(path.join(tmpdir(), 'tessdata-'));
    for (const lang of languages) {
        const pkg = path.dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`));
        const file = path.join(pkg, '4.0.0_best_int', `${lang}.traineddata.gz`);
        if (!existsSync(file)) throw new Error(`Language data for ${lang} is missing (${file})`);
        symlinkSync(file, path.join(dir, `${lang}.traineddata.gz`));
    }
    return dir;
}

export class OcrPool {
    constructor({ languages = ['eng'], psm = '3', size = 1, timeoutMs = 180000 } = {}) {
        this.languages = languages;
        this.psm = psm;
        this.size = size;
        this.timeoutMs = timeoutMs;
        this.langPath = languageFolder(languages);
        this.idle = [];
        this.waiting = [];
        this.created = 0;
    }

    async newWorker() {
        const worker = await createWorker(this.languages, OEM.LSTM_ONLY, {
            langPath: this.langPath,
            cacheMethod: 'none',
            gzip: true,
        });
        // debug_file keeps Tesseract's own notes ("Estimating resolution as ...") out of the run log.
        await worker.setParameters({ tessedit_pageseg_mode: this.psm, preserve_interword_spaces: '1', debug_file: '/dev/null' });
        return worker;
    }

    async acquire() {
        if (this.idle.length) return this.idle.pop();
        if (this.created < this.size) {
            this.created++;
            try {
                return await this.newWorker();
            } catch (err) {
                this.created--;
                throw err;
            }
        }
        // A waiter gets null when a broken worker could not be replaced; it then tries again (and may create one).
        const worker = await new Promise((resolve) => this.waiting.push(resolve));
        return worker ?? this.acquire();
    }

    release(worker) {
        const next = this.waiting.shift();
        if (next) next(worker);
        else this.idle.push(worker);
    }

    /** OCR one image buffer. A job that runs past the timeout kills its worker, and a fresh one takes its place. */
    async recognize(buffer) {
        const worker = await this.acquire();
        let timer;
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new OcrTimeoutError(`OCR took longer than ${Math.round(this.timeoutMs / 1000)} s`)), this.timeoutMs);
        });
        try {
            const job = worker.recognize(buffer, {}, { text: true, blocks: true });
            job.catch(() => {}); // after a timeout the job rejects when its worker is terminated
            const res = await Promise.race([job, timeout]);
            this.release(worker);
            return res.data;
        } catch (err) {
            await worker.terminate().catch(() => {});
            let replacement = null;
            try {
                replacement = await this.newWorker();
            } catch {
                this.created--;
            }
            if (replacement) this.release(replacement);
            else this.waiting.shift()?.(null);
            throw err;
        } finally {
            clearTimeout(timer);
        }
    }

    async close() {
        await Promise.all(this.idle.map((w) => w.terminate().catch(() => {})));
        this.idle = [];
    }
}
