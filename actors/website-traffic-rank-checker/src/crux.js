// Chrome UX Report (CrUX) popularity data, as mirrored monthly in CSV by
// https://github.com/zakird/crux-top-lists (a cache of Google's public CrUX BigQuery dataset, CC BY 4.0).
// CrUX does not publish exact ranks: every origin is put in a rank bucket (top 1K, 5K, 10K, 50K, 100K,
// 500K or 1M), ordered by completed page loads in Chrome.
//
// This module holds the shared index format: one line per registrable domain,
//   domain \t globalHistory \t countries \t originCount \t origins
// globalHistory: one character per month from META.firstMonth to META.lastMonth ('0' = not in the top 1M,
//   '1'..'7' = bucket code, best bucket among the domain's origins).
// countries: "us3,ar1" = best bucket code per country in META.countryMonth.
// originCount: origins of the domain in the global top 1M of META.lastMonth.
// origins: up to MAX_ORIGINS of them, best first, as "https://www.example.com 3|https://example.com 5".

import { createHash } from 'node:crypto';
import { parse } from 'tldts';

export const MIRROR = 'https://raw.githubusercontent.com/zakird/crux-top-lists/main/data';
export const FIRST_MONTH = '202206';
export const MAX_ORIGINS = 10;
export const SHARD_BITS = 12;

/** Bucket code -> rank bucket ("in the top N origins"). */
export const BUCKETS = [null, 1000, 5000, 10000, 50000, 100000, 500000, 1000000];
const CODE_BY_BUCKET = new Map(BUCKETS.map((b, i) => [b, i]).filter(([b]) => b));

export function bucketCode(rank) {
    return CODE_BY_BUCKET.get(Number(rank)) ?? 0;
}

export function bucketFromCode(code) {
    return BUCKETS[Number(code)] ?? null;
}

const LABELS = {
    1000: 'Top 1K',
    5000: 'Top 5K',
    10000: 'Top 10K',
    50000: 'Top 50K',
    100000: 'Top 100K',
    500000: 'Top 500K',
    1000000: 'Top 1M',
};

export function bucketLabel(bucket) {
    return bucket ? LABELS[bucket] : 'Below top 1M';
}

/**
 * A rough range of monthly visits (all browsers, all countries) for a global rank bucket, from the
 * share of page loads that each CrUX bucket covers (top 1K about 50%, 10K about 70%, 100K about 87%,
 * 1M about 95%) and public traffic figures of known sites. Order of magnitude only: two sites in the same
 * bucket can differ several times.
 */
export const VISIT_RANGES = {
    1000: [50_000_000, null],
    5000: [10_000_000, 50_000_000],
    10000: [5_000_000, 10_000_000],
    50000: [1_000_000, 5_000_000],
    100000: [500_000, 1_000_000],
    500000: [100_000, 500_000],
    1000000: [30_000, 100_000],
};

export function visitsRange(bucket) {
    const r = VISIT_RANGES[bucket];
    return r ? { min: r[0], max: r[1] } : null;
}

export function formatVisits({ min, max }) {
    const f = (n) => (n >= 1e6 ? `${n / 1e6}M` : `${n / 1e3}K`);
    return max ? `${f(min)}-${f(max)}` : `${f(min)}+`;
}

/** "202611" -> "2026-11". */
export const monthLabel = (m) => `${m.slice(0, 4)}-${m.slice(4, 6)}`;

/** Months "YYYYMM" from `from` to `to`, both included. */
export function monthRange(from, to) {
    const out = [];
    let y = Number(from.slice(0, 4));
    let mo = Number(from.slice(4, 6));
    for (;;) {
        const m = `${y}${String(mo).padStart(2, '0')}`;
        if (m > to) break;
        out.push(m);
        if (++mo > 12) {
            mo = 1;
            y++;
        }
    }
    return out;
}

/**
 * Registrable domain of a host, with private suffixes (user.github.io stays separate from github.io).
 * A host that is itself a private suffix (github.io, hatenablog.jp) keeps its ICANN registrable domain.
 */
export function domainOfHost(host) {
    const info = parse(host, { allowPrivateDomains: true });
    if (info.isIp) return null;
    return info.domain || parse(host).domain || null;
}

export function shardKey(domain, bits = SHARD_BITS) {
    const top16 = parseInt(createHash('md5').update(domain).digest('hex').slice(0, 4), 16);
    return `shard-${String(top16 >> (16 - bits)).padStart(4, '0')}`;
}

export function encodeLine(domain, rec) {
    const countries = rec.c ? [...rec.c].map(([cc, code]) => `${cc}${code}`).join(',') : '';
    const origins = (rec.o ?? []).map(([o, code]) => `${o} ${code}`).join('|');
    return `${domain}\t${rec.h}\t${countries}\t${rec.n ?? 0}\t${origins}`;
}

export function parseLine(line) {
    const f = line.split('\t');
    if (f.length < 5) return null;
    const countries = {};
    for (const part of f[2] ? f[2].split(',') : []) countries[part.slice(0, 2)] = bucketFromCode(part.slice(2));
    const origins = (f[4] ? f[4].split('|') : []).map((s) => {
        const sp = s.lastIndexOf(' ');
        return { origin: s.slice(0, sp), bucket: bucketFromCode(s.slice(sp + 1)) };
    });
    return { domain: f[0], history: f[1], countries, originCount: Number(f[3]), origins };
}
