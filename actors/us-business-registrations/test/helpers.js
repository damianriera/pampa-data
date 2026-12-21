import { readFileSync } from 'node:fs';
import { createClient } from '../src/http.js';

export const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));

/** A client that answers every call with `pages[i]` (arrays of rows), or { status } objects. */
export function fakeClient(pages, calls = []) {
    let i = 0;
    return createClient({
        intervalMs: 0,
        backoffMs: 0,
        sleepImpl: async () => {},
        getImpl: async (url) => {
            calls.push(url);
            const page = pages[Math.min(i++, pages.length - 1)];
            if (Array.isArray(page)) return { status: 200, body: JSON.stringify(page) };
            return { status: page.status, body: page.body ?? '' };
        },
    });
}
