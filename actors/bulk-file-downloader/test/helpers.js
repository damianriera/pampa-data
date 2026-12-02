import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

/** A saved real file from test/fixtures. */
export function fixture(name) {
    return readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
}

/** A fetch stub: each URL answers with { body, status, headers } or a redirect ({ redirectTo }); others get 404. */
export function fetchStub(byUrl, calls = []) {
    return async (url, init) => {
        calls.push({ url, headers: init?.headers ?? {} });
        const r = typeof byUrl[url] === 'function' ? byUrl[url]() : byUrl[url];
        if (!r) return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
        if (r.throw) throw r.throw;
        if (r.redirectTo) return new Response(null, { status: r.status ?? 302, headers: { location: r.redirectTo } });
        return new Response(r.body, { status: r.status ?? 200, headers: r.headers ?? { 'content-type': 'application/octet-stream' } });
    };
}

/** An in-memory stand-in for the key-value store saver. */
export function memoryStore() {
    const files = new Map();
    return {
        files,
        save: async (key, path, contentType) => {
            files.set(key, { buffer: await readFile(path), contentType });
            return `https://api.apify.com/v2/key-value-stores/test/records/${key}`;
        },
    };
}
