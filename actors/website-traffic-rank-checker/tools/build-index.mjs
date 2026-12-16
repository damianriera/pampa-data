#!/usr/bin/env node
// Builds the Website Traffic Rank Checker lookup index from the CrUX top lists mirror
// (https://github.com/zakird/crux-top-lists) and uploads it to the Apify key-value store
// "website-traffic-rank-index" (readable by anyone with its id).
//
// The index has one line per registrable domain (format in src/crux.js): the global rank bucket for every
// month since 2022-06, the bucket in each of ~238 countries for the newest month, and the domain's best
// origins. Lines are split into 4,096 gzipped shards by md5(domain), so a run reads only the shards it needs.
//
// Usage:
//   node tools/build-index.mjs [--workdir /tmp/crux-index] [--months 202206-202611] [--countries us,ar]
//                              [--skip-if-current] [--upload]
// Needs APIFY_TOKEN for --upload and --skip-if-current. Runs monthly in .github/workflows/website-traffic-rank-index.yml.

import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createGunzip, gzipSync } from 'node:zlib';

import {
    FIRST_MONTH, MAX_ORIGINS, MIRROR, SHARD_BITS, bucketCode, domainOfHost, encodeLine, monthRange, shardKey,
} from '../src/crux.js';

export const STORE_NAME = 'website-traffic-rank-index';
const API = 'https://api.apify.com/v2';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, d) => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? d : args[i + 1];
};
const token = process.env.APIFY_TOKEN || process.env.KEY;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetry(fn, what) {
    for (let attempt = 0; ; attempt++) {
        try {
            return await fn();
        } catch (err) {
            if (attempt >= 5 || (err.status && err.status < 500 && err.status !== 429)) throw err;
            console.log(`  retry ${what}: ${err.message}`);
            await sleep(2000 * 2 ** attempt);
        }
    }
}

async function exists(url) {
    return withRetry(async () => {
        const res = await fetch(url, { method: 'HEAD' });
        if (res.status === 404) return false;
        if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} for ${url}`), { status: res.status });
        return true;
    }, url);
}

async function api(method, path, body, contentType = 'application/json') {
    return withRetry(async () => {
        const res = await fetch(`${API}${path}`, {
            method,
            headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
            body,
        });
        if (res.status === 404) return null;
        if (!res.ok) throw Object.assign(new Error(`Apify API ${method} ${path}: HTTP ${res.status}`), { status: res.status });
        const text = await res.text();
        return text ? JSON.parse(text) : null;
    }, `${method} ${path}`);
}

/** Global months available in the mirror, oldest first. */
async function availableMonths() {
    const now = new Date();
    const thisMonth = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const months = [];
    for (const m of monthRange(FIRST_MONTH, thisMonth)) {
        if (await exists(`${MIRROR}/global/${m}.csv.gz`)) months.push(m);
    }
    return months;
}

/** Two-letter region codes that have a country list for `month`. */
async function availableCountries(month) {
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    const codes = [];
    for (let a = 97; a <= 122; a++) {
        for (let b = 97; b <= 122; b++) {
            const cc = String.fromCharCode(a, b);
            const name = names.of(cc.toUpperCase());
            if (name && name.toLowerCase() !== cc) codes.push(cc);
        }
    }
    const found = [];
    const queue = [...codes];
    await Promise.all(Array.from({ length: 16 }, async () => {
        while (queue.length) {
            const cc = queue.shift();
            if (await exists(`${MIRROR}/country/${cc}/${month}.csv.gz`)) found.push(cc);
        }
    }));
    return found.sort();
}

/** Streams one "origin,rank" CSV and calls onRow(origin, host, code) for each row. */
async function readList(url, onRow) {
    const res = await withRetry(async () => {
        const r = await fetch(url);
        if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} for ${url}`), { status: r.status });
        return r;
    }, url);
    const lines = createInterface({ input: Readable.fromWeb(res.body).pipe(createGunzip()), crlfDelay: Infinity });
    let rows = 0;
    for await (const line of lines) {
        const comma = line.lastIndexOf(',');
        if (comma < 1) continue;
        const code = bucketCode(line.slice(comma + 1));
        if (!code) continue;
        const origin = line.slice(0, comma);
        const slash = origin.indexOf('://');
        if (slash < 0) continue;
        let host = origin.slice(slash + 3);
        const colon = host.indexOf(':');
        if (colon >= 0) host = host.slice(0, colon);
        onRow(origin, host.toLowerCase(), code);
        rows++;
    }
    return rows;
}

/**
 * Two passes, so memory stays small however many domains there are (about 13 million with all countries):
 * 1. stream every list and append one short line per row to the temporary file of the domain's shard;
 * 2. read each temporary shard file, merge its rows per domain and write the gzipped shard.
 */
async function build(workdir, months, countries) {
    const tmpDir = join(workdir, 'tmp');
    const shardsDir = join(workdir, 'shards');
    for (const d of [tmpDir, shardsDir]) {
        rmSync(d, { recursive: true, force: true });
        mkdirSync(d, { recursive: true });
    }
    const hostCache = new Map();
    const domainOf = (host) => {
        let d = hostCache.get(host);
        if (d === undefined) {
            d = domainOfHost(host);
            if (hostCache.size > 2_000_000) hostCache.clear();
            hostCache.set(host, d);
        }
        return d;
    };
    const keyCache = new Map();
    const keyOf = (d) => {
        let k = keyCache.get(d);
        if (k === undefined) {
            k = shardKey(d, SHARD_BITS);
            if (keyCache.size > 2_000_000) keyCache.clear();
            keyCache.set(d, k);
        }
        return k;
    };
    const buffers = new Map();
    const flush = (key) => {
        const b = buffers.get(key);
        if (b?.length) appendFileSync(join(tmpDir, key), b.join(''));
        buffers.set(key, []);
    };
    const emit = (d, line) => {
        const key = keyOf(d);
        let b = buffers.get(key);
        if (!b) {
            b = [];
            buffers.set(key, b);
        }
        b.push(line);
        if (b.length >= 2000) flush(key);
    };

    const M = months.length;
    const last = M - 1;
    const t0 = Date.now();
    for (let i = 0; i < M; i++) {
        const rows = await readList(`${MIRROR}/global/${months[i]}.csv.gz`, (origin, host, code) => {
            const d = domainOf(host);
            if (d) emit(d, i === last ? `${d}\tg\t${i}\t${code}\t${origin}\n` : `${d}\tg\t${i}\t${code}\n`);
        });
        console.log(`global ${months[i]}: ${rows} origins (${Math.round((Date.now() - t0) / 1000)}s)`);
    }
    const countryMonth = months[last];
    const countrySizes = {};
    for (const cc of countries) {
        const rows = await readList(`${MIRROR}/country/${cc}/${countryMonth}.csv.gz`, (origin, host, code) => {
            const d = domainOf(host);
            if (d) emit(d, `${d}\tc\t${cc}\t${code}\n`);
        });
        countrySizes[cc] = rows;
        console.log(`country ${cc} ${countryMonth}: ${rows} origins (${Math.round((Date.now() - t0) / 1000)}s)`);
    }
    for (const key of buffers.keys()) flush(key);
    buffers.clear();
    hostCache.clear();
    keyCache.clear();

    let bytes = 0;
    let total = 0;
    const keys = (await readdir(tmpDir)).sort();
    for (const key of keys) {
        const domains = new Map();
        const text = await readFile(join(tmpDir, key), 'utf8');
        for (const line of text.split('\n')) {
            if (!line) continue;
            const f = line.split('\t');
            let r = domains.get(f[0]);
            if (!r) {
                r = { h: new Uint8Array(M), c: null, n: 0, o: null };
                domains.set(f[0], r);
            }
            const code = Number(f[3]);
            if (f[1] === 'g') {
                const i = Number(f[2]);
                if (!r.h[i] || code < r.h[i]) r.h[i] = code;
                if (f[4]) {
                    r.n++;
                    if (!r.o) r.o = [];
                    r.o.push([f[4], code]);
                }
            } else {
                if (!r.c) r.c = new Map();
                const prev = r.c.get(f[2]);
                if (!prev || code < prev) r.c.set(f[2], code);
            }
        }
        const lines = [];
        for (const [d, r] of domains) {
            if (r.o) r.o = r.o.sort((a, b) => a[1] - b[1] || a[0].length - b[0].length).slice(0, MAX_ORIGINS);
            if (r.c) r.c = new Map([...r.c].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])));
            lines.push(encodeLine(d, { ...r, h: r.h.join('') }));
        }
        lines.sort();
        const gz = gzipSync(`${lines.join('\n')}\n`, { level: 9 });
        writeFileSync(join(shardsDir, key), gz);
        rmSync(join(tmpDir, key));
        bytes += gz.length;
        total += domains.size;
    }
    rmSync(tmpDir, { recursive: true, force: true });
    const meta = {
        source: 'Chrome UX Report (CrUX) top lists via github.com/zakird/crux-top-lists, CC BY 4.0',
        firstMonth: months[0],
        lastMonth: months[last],
        months,
        countryMonth,
        countries,
        // Origins in each country's list: small countries have short lists, so a bucket there means less.
        countrySizes,
        domains: total,
        shardBits: SHARD_BITS,
        shards: keys.length,
        bytes,
        builtAt: new Date().toISOString(),
    };
    writeFileSync(join(workdir, 'META.json'), JSON.stringify(meta, null, 2));
    console.log(`Wrote ${keys.length} shards, ${(bytes / 1e6).toFixed(0)} MB gzipped, ${total} domains (${Math.round((Date.now() - t0) / 1000)}s).`);
}

async function getStore() {
    return (await api('POST', `/key-value-stores?name=${STORE_NAME}`, ''))?.data;
}

async function upload(workdir) {
    const store = await getStore();
    await api('PUT', `/key-value-stores/${store.id}`, JSON.stringify({ generalAccess: 'ANYONE_WITH_ID_CAN_READ' }));
    const names = (await readdir(join(workdir, 'shards'))).sort();
    console.log(`Uploading ${names.length} shards to ${STORE_NAME} (${store.id})...`);
    const queue = [...names];
    let done = 0;
    await Promise.all(Array.from({ length: 16 }, async () => {
        while (queue.length) {
            const name = queue.shift();
            await api('PUT', `/key-value-stores/${store.id}/records/${name}`, await readFile(join(workdir, 'shards', name)), 'application/gzip');
            if (++done % 500 === 0) console.log(`  ${done}/${names.length}`);
        }
    }));
    // META goes last, so a reader never sees a new month before all its shards are there.
    await api('PUT', `/key-value-stores/${store.id}/records/META`, await readFile(join(workdir, 'META.json')));
    console.log(`Done. Store id: ${store.id}`);
}

const workdir = opt('workdir', '/tmp/crux-index');
mkdirSync(workdir, { recursive: true });

if (flag('upload')) {
    if (!token) throw new Error('Set APIFY_TOKEN to upload.');
    await upload(workdir);
} else {
    let months;
    const range = opt('months');
    if (range) {
        const [from, to] = range.split('-');
        months = monthRange(from, to ?? from);
    } else {
        months = await availableMonths();
    }
    const newest = months[months.length - 1];
    console.log(`Global months: ${months[0]} to ${newest} (${months.length})`);
    if (flag('skip-if-current') && token) {
        const store = await getStore();
        const res = await fetch(`${API}/key-value-stores/${store.id}/records/META`, { headers: { authorization: `Bearer ${token}` } });
        const current = res.ok ? (await res.json()).lastMonth : null;
        if (current === newest) {
            console.log(`The uploaded index already has ${newest}; nothing to do.`);
            if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'skip=true\n');
            process.exit(0);
        }
    }
    const countries = opt('countries') ? opt('countries').split(',') : await availableCountries(newest);
    console.log(`Countries with a ${newest} list: ${countries.length}`);
    await build(workdir, months, countries);
}
