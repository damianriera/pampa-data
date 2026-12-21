import { PAGE_SIZE, buildUrl } from './query.js';

// Stop scanning a state after this many source rows even if filters applied after the query (category, foreign,
// already seen) keep dropping rows, so one run cannot page through a whole register.
export const MAX_SCAN_ROWS = 300000;

/** Filters that the state APIs cannot apply for us: entity category, foreign entities, rows seen in earlier runs. */
export function keepItem(item, input, seen) {
    if (!item || !item.entityId || !item.name) return false;
    if (input.entityCategories.length && !input.entityCategories.includes(item.entityCategory)) return false;
    if (!input.includeForeign && item.foreign === true) return false;
    if (seen && seen.has(item.entityId)) return false;
    return true;
}

/**
 * Read one state register page by page (newest registrations first) and hand mapped company rows to `emit`.
 * `emit(items)` returns true when the run must stop (for example the user's maximum cost was reached).
 */
export async function collectState(state, input, { client, seen = null, emit, scrapedAt, maxScanRows = MAX_SCAN_ROWS, pageSize }) {
    // Small runs read small pages; filters applied after the query may need a few more pages.
    const size = pageSize ?? Math.min(PAGE_SIZE, Math.max(100, input.maxResultsPerState));
    const taken = new Set();
    let scanned = 0;
    let saved = 0;
    let pages = 0;
    let stopped = false;
    let exhausted = false;
    while (saved < input.maxResultsPerState && scanned < maxScanRows) {
        const rows = await client.getJson(buildUrl(state, input, scanned, size));
        pages++;
        scanned += rows.length;
        const items = [];
        for (const r of rows) {
            const item = state.map(r);
            if (!keepItem(item, input, seen) || taken.has(item.entityId)) continue;
            taken.add(item.entityId);
            items.push({ ...item, scrapedAt });
            if (saved + items.length >= input.maxResultsPerState) break;
        }
        if (items.length) {
            saved += items.length;
            if (await emit(items)) {
                stopped = true;
                break;
            }
        }
        if (rows.length < size) {
            exhausted = saved < input.maxResultsPerState;
            break;
        }
    }
    return { scanned, saved, pages, stopped, exhausted, ids: [...taken] };
}
