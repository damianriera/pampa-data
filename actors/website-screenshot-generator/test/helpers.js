import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

export function fixture(name) {
    return readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
}

/** True when Playwright's Chromium is installed (local machines and the Docker image; not plain CI runners). */
export function hasChromium() {
    try {
        return existsSync(chromium.executablePath());
    } catch {
        return false;
    }
}

/** A local web server: path -> { file, status }. */
export async function startServer(routes) {
    const server = createServer((req, res) => {
        const r = routes[req.url.split('?')[0]];
        if (!r) {
            res.writeHead(404, { 'content-type': 'text/html' });
            res.end('<title>Not found</title>missing');
            return;
        }
        res.writeHead(r.status ?? 200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(fixture(r.file));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    return { base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

/** An in-memory store standing in for the key-value store. */
export function memoryStore() {
    const files = new Map();
    return {
        files,
        save: async (key, buffer, contentType) => {
            files.set(key, { buffer, contentType });
            return `https://api.apify.com/v2/key-value-stores/test/records/${key}`;
        },
    };
}
