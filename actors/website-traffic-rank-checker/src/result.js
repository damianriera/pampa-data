import { bucketFromCode, bucketLabel, formatVisits, monthLabel, visitsRange } from './crux.js';

const BIG_COUNTRY = 100000;
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export function countryName(cc) {
    try {
        return regionNames.of(cc.toUpperCase()) ?? cc.toUpperCase();
    } catch {
        return cc.toUpperCase();
    }
}

/**
 * Compares the newest month with the first month of the window.
 * Buckets are compared by code (1 = top 1K ... 7 = top 1M, 0 = not in the top 1M).
 */
export function trendOf(first, latest) {
    if (!first && !latest) return null;
    if (!first) return 'new';
    if (!latest) return 'dropped';
    if (latest < first) return 'up';
    if (latest > first) return 'down';
    return 'stable';
}

/**
 * One dataset item for a domain. `rec` is the parsed index line (or null when only Tranco knows the
 * domain), `meta` the index META, `tranco` { createdOn, ranks } or null.
 */
export function buildItem(target, rec, meta, opts, tranco) {
    const months = meta.months;
    const n = Math.min(opts.historyMonths, months.length);
    const codes = rec ? [...rec.history].map(Number) : [];
    const window = [];
    for (let i = months.length - n; i < months.length; i++) window.push({ month: months[i], code: codes[i] || 0 });
    const latest = window[window.length - 1];
    const first = window[0];
    const bucket = bucketFromCode(latest.code);

    let peak = null;
    for (const w of window) if (w.code && (!peak || w.code <= peak.code)) peak = w; // ties: the most recent month

    const sizes = meta.countrySizes ?? {};
    const allCountries = Object.entries(rec?.countries ?? {})
        .map(([cc, b]) => ({ country: cc, countryName: countryName(cc), rankBucket: b, rank: bucketLabel(b) }))
        // Same bucket: bigger countries first (being top 1K among 1 million sites beats top 1K among 5,000).
        .sort((a, b) => a.rankBucket - b.rankBucket || (sizes[b.country] ?? 0) - (sizes[a.country] ?? 0) || a.country.localeCompare(b.country));
    // Small countries have short lists (Andorra about 4,000 sites), so the best country is picked among
    // countries whose list has at least 100,000 sites when the site ranks in any of them.
    const best = allCountries.find((c) => (sizes[c.country] ?? 0) >= BIG_COUNTRY) ?? allCountries[0];
    let countryRanks;
    if (opts.allCountries) countryRanks = allCountries;
    else if (opts.countries.length) {
        countryRanks = opts.countries.map((cc) => {
            const b = rec?.countries?.[cc] ?? null;
            return { country: cc, countryName: countryName(cc), rankBucket: b, rank: b ? bucketLabel(b) : 'Below top list' };
        });
    }

    const visits = visitsRange(bucket);
    const item = {
        domain: target.domain,
        input: target.input,
        rankBucket: bucket,
        rank: bucketLabel(bucket),
        month: monthLabel(latest.month),
        estimatedMonthlyVisits: visits ? formatVisits(visits) : null,
        estimatedMonthlyVisitsMin: visits?.min ?? null,
        estimatedMonthlyVisitsMax: visits?.max ?? null,
        trend: trendOf(first.code, latest.code),
        rankBucketMonthsAgo: n > 1 ? bucketFromCode(first.code) : undefined,
        peakRankBucket: peak ? bucketFromCode(peak.code) : null,
        peakMonth: peak ? monthLabel(peak.month) : null,
        monthsInTop1M: window.filter((w) => w.code).length,
        history: [...window].reverse().map((w) => ({
            month: monthLabel(w.month),
            rankBucket: bucketFromCode(w.code),
            rank: bucketLabel(bucketFromCode(w.code)),
        })),
        bestCountry: best?.country ?? null,
        bestCountryName: best?.countryName ?? null,
        bestCountryRankBucket: best?.rankBucket ?? null,
        countriesRanked: allCountries.length,
        countryRanks,
        countryMonth: meta.countryMonth ? monthLabel(meta.countryMonth) : undefined,
    };
    if (n <= 1) delete item.rankBucketMonthsAgo;
    if (!countryRanks) delete item.countryRanks;
    if (opts.includeOrigins) {
        item.originsInTop1M = rec?.originCount ?? 0;
        item.topOrigins = (rec?.origins ?? []).map((o) => ({ origin: o.origin, rankBucket: o.bucket, rank: bucketLabel(o.bucket) }));
    }
    if (tranco) {
        item.trancoRank = tranco.ranks.get(target.domain) ?? null;
        item.trancoListDate = tranco.createdOn;
    }
    return item;
}

/** True when the item carries any ranking at all (otherwise it is reported in NOT_FOUND and not charged). */
export function hasData(item) {
    return Boolean(item.monthsInTop1M || item.countriesRanked || item.trancoRank);
}
