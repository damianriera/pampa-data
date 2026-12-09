import { readFileSync } from 'node:fs';

export const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

/** A fake http() that answers from fixtures by URL substring. */
export const fakeHttp = (routes) => async (url) => {
    const hit = Object.entries(routes).find(([part]) => url.includes(part));
    if (!hit) {
        const err = new Error(`HTTP 404 for ${url}`);
        err.status = 404;
        throw err;
    }
    return hit[1];
};
