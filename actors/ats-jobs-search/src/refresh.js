import { fetchAshby } from './ats/ashby.js';
import { fetchGreenhouse } from './ats/greenhouse.js';
import { fetchLever } from './ats/lever.js';
import { fetchWorkable } from './ats/workable.js';

export const FETCHERS = { greenhouse: fetchGreenhouse, lever: fetchLever, ashby: fetchAshby, workable: fetchWorkable };

/**
 * Polite crawl settings per ATS: parallel workers and the minimum gap between two request starts.
 * Lever's robots.txt asks for one request per second; Workable answers 429 when pushed; the others are official
 * public APIs that handle a few parallel requests.
 */
export const CRAWL = {
    greenhouse: { workers: 4, intervalMs: 0 },
    ashby: { workers: 3, intervalMs: 0 },
    // Workable rate-limits datacenter IPs hard, so each daily run refreshes a slice of its boards.
    workable: { workers: 2, intervalMs: 1000, maxBoardsPerRun: 1500 },
    lever: { workers: 3, intervalMs: 1000 },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch every board once. Each ATS has its own queue so a slow ATS does not hold back the others.
 * onBoard(board, jobs) is called for each board that answered; failed boards are returned with the error.
 */
export async function crawlBoards(boardsByAts, { onBoard, onGone, fetchers = FETCHERS, crawl = CRAWL, sleepImpl = sleep, log = () => {} }) {
    const stats = {};
    const failed = [];
    await Promise.all(Object.entries(boardsByAts).map(async ([ats, slugs]) => {
        const fetcher = fetchers[ats];
        if (!fetcher) return;
        const { workers, intervalMs } = crawl[ats] ?? { workers: 1, intervalMs: 0 };
        let nextStart = 0;
        // Reserve the next start slot before awaiting, so parallel workers never start closer than intervalMs.
        const waitTurn = async () => {
            if (!intervalMs) return;
            const now = Date.now();
            const at = Math.max(now, nextStart);
            nextStart = at + intervalMs;
            if (at > now) await sleepImpl(at - now);
        };
        const queue = [...slugs];
        const s = stats[ats] = { boards: slugs.length, active: 0, empty: 0, failed: 0, jobs: 0 };
        await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async () => {
            while (queue.length) {
                const slug = queue.shift();
                await waitTurn();
                try {
                    const jobs = await fetcher({ slug }, { includeDescription: false });
                    if (jobs.length) s.active++; else s.empty++;
                    s.jobs += jobs.length;
                    await onBoard({ ats, slug }, jobs);
                } catch (err) {
                    s.failed++;
                    failed.push({ ats, slug, status: err.status ?? null, error: err.message });
                    // A board that is gone (404) counts as answered with no jobs; other errors keep its old jobs.
                    if (err.status === 404) await onGone?.({ ats, slug });
                }
                const done = s.active + s.empty + s.failed;
                if (done % 500 === 0) log(`${ats}: ${done}/${s.boards} boards, ${s.jobs} jobs`);
            }
        }));
    }));
    return { stats, failed };
}

/** Compact a job for the index: drop empty values so the shards stay small. */
export function compactJob(job) {
    const out = {};
    for (const [k, v] of Object.entries(job)) {
        if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
        if (k === 'locations' && v.length === 1 && v[0] === job.location) continue;
        if (k === 'applyUrl' && v === job.url) continue;
        out[k] = v;
    }
    return out;
}

/**
 * Boards to crawl in this run. An ATS with a per-run limit is crawled in a rolling slice that starts where the last
 * run stopped, so every board is still visited every few days without hitting the source's rate limit.
 */
export function pickBoards(boardsByAts, rotation = {}, limits = {}) {
    const picked = {};
    const nextRotation = {};
    for (const [ats, slugs] of Object.entries(boardsByAts)) {
        const limit = limits[ats];
        if (!limit || slugs.length <= limit) {
            picked[ats] = slugs;
            continue;
        }
        const start = (rotation[ats] ?? 0) % slugs.length;
        picked[ats] = [...slugs.slice(start, start + limit), ...slugs.slice(0, Math.max(0, start + limit - slugs.length))];
        nextRotation[ats] = (start + limit) % slugs.length;
    }
    return { picked, nextRotation };
}

const DAY = 86400000;

/**
 * Decides if a job from the previous index is kept: its board was not answered in this run (not in the slice, or a
 * temporary error), the board is still in the list, and the job was seen in the last maxAgeDays.
 */
export function keepPrevious(row, { answered, listed, now, maxAgeDays = 7 }) {
    const key = `${row.ats}:${row.boardSlug}`;
    if (answered.has(key) || !listed.has(key)) return false;
    const seen = Date.parse(row.seenAt ?? '');
    return seen >= now - maxAgeDays * DAY;
}
