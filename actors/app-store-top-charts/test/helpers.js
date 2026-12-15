import { readFileSync } from 'node:fs';
import { createClient } from '../src/http.js';

export const fixtureText = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

/** A client that answers from fixtures: `routes` maps a URL substring to a fixture name, { status } or a function. */
export function fakeClient(routes, calls = []) {
    return createClient({
        intervalMs: 0,
        backoffMs: 0,
        sleepImpl: async () => {},
        getImpl: async (url) => {
            calls.push(url);
            const key = Object.keys(routes).find((k) => url.includes(k));
            if (!key) return { status: 404, body: '' };
            let r = routes[key];
            if (typeof r === 'function') r = r(url);
            if (typeof r === 'string') return { status: 200, body: fixtureText(r) };
            return { status: r.status, body: r.body ?? '' };
        },
    });
}
