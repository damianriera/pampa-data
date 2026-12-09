import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/** A saved real response from fetchUrl, with its body back as a Buffer. */
export function fixture(name) {
    const saved = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
    const raw = Buffer.from(saved.body, 'base64');
    return { ...saved, buffer: saved.gzip ? gunzipSync(raw) : raw };
}

export const html = (name) => fixture(name).buffer.toString('utf8');

/** A fetch stub that answers each URL with a saved response (or 404). Redirect hops are answered as 301s. */
export function fetchFromFixtures(byUrl) {
    const calls = [];
    const impl = async (url) => {
        calls.push(url);
        const saved = byUrl[url];
        if (!saved) return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
        if (saved.redirectTo) return new Response(null, { status: 301, headers: { location: saved.redirectTo } });
        return new Response(saved.buffer, { status: saved.statusCode, headers: saved.headers });
    };
    impl.calls = calls;
    return impl;
}
