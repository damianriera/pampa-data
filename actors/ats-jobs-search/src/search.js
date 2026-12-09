import { seniorityOf, yearlySalary } from './enrich.js';

const DAY = 86400000;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A term matches words that start with it: "engineer" finds "Engineer" and "Engineering" but not "Reengineer". */
export function wordRegex(terms) {
    if (!terms.length) return null;
    return new RegExp(terms.map((t) => `(?:^|[^\\p{L}\\p{N}])${escapeRe(t)}`).join('|'), 'iu');
}

/** Pre-compile the user's filters once; returns a predicate over index rows. */
export function buildMatcher(f, now = Date.now()) {
    const kw = wordRegex(f.keywords);
    const ex = wordRegex(f.excludeKeywords);
    const loc = f.locations.map((l) => l.toLowerCase());
    const dep = f.departments.map((d) => d.toLowerCase());
    const companies = new Set(f.companies);
    const ats = new Set(f.atsSources);
    const wp = new Set(f.workplaceTypes);
    const minTime = f.postedWithinDays ? now - f.postedWithinDays * DAY : null;
    const levels = new Set(f.seniorityLevels ?? []);
    const currencies = new Set(f.salaryCurrencies ?? []);
    const minYearly = f.minYearlySalary ?? null;
    return (j) => {
        if (ats.size && !ats.has(j.ats)) return false;
        if (companies.size && !companies.has(String(j.boardSlug).toLowerCase()) && !companies.has(String(j.company ?? '').toLowerCase())) return false;
        if (kw && !kw.test(j.title ?? '')) return false;
        if (ex && ex.test(j.title ?? '')) return false;
        if (wp.size) {
            const type = j.workplaceType ?? (j.isRemote ? 'remote' : null);
            if (!wp.has(type)) return false;
        }
        if (loc.length) {
            const text = [j.location, ...(j.locations ?? []), j.country].filter(Boolean).join(' | ').toLowerCase();
            if (!loc.some((l) => text.includes(l))) return false;
        }
        if (dep.length) {
            const text = `${j.department ?? ''} | ${j.team ?? ''}`.toLowerCase();
            if (!dep.some((d) => text.includes(d))) return false;
        }
        if (f.salaryOnly && j.salaryMin == null && !j.salaryText) return false;
        if (currencies.size && !currencies.has(String(j.salaryCurrency ?? '').toUpperCase())) return false;
        if (minYearly !== null) {
            const y = yearlySalary(j);
            const top = y.max ?? y.min;
            if (top === null || top < minYearly) return false;
        }
        if (levels.size && !levels.has(seniorityOf(j.title))) return false;
        if (minTime !== null) {
            const t = Date.parse(j.postedAt ?? '');
            if (!(t >= minTime)) return false;
        }
        return true;
    };
}

const postedTime = (j) => {
    const t = Date.parse(j.postedAt ?? '');
    return Number.isNaN(t) ? -Infinity : t;
};

/** Keeps the newest `limit` rows without holding every match in memory. */
export class NewestFirst {
    constructor(limit) {
        this.limit = limit;
        this.rows = [];
        this.matched = 0;
    }

    add(row) {
        this.matched++;
        this.rows.push(row);
        if (this.rows.length >= this.limit * 2 + 1000) this.trim();
    }

    trim() {
        this.rows.sort((a, b) => postedTime(b) - postedTime(a) || String(a.jobId).localeCompare(String(b.jobId)));
        if (this.rows.length > this.limit) this.rows.length = this.limit;
    }

    result() {
        this.trim();
        return this.rows;
    }
}

const FIELDS = ['company', 'ats', 'boardSlug', 'jobId', 'title', 'department', 'team', 'location', 'locations', 'country',
    'workplaceType', 'isRemote', 'employmentType', 'salaryMin', 'salaryMax', 'salaryCurrency', 'salaryInterval', 'salaryText',
    'postedAt', 'updatedAt', 'url', 'applyUrl', 'requisitionId'];

/** Stable id of a job across runs and index refreshes. */
export const jobKey = (j) => `${j.ats}:${String(j.boardSlug).toLowerCase()}:${j.jobId}`;

/** Index rows are compacted; results always have every field, in the same order. */
export function expandJob(row, indexedAt) {
    const out = {};
    for (const k of FIELDS) out[k] = row[k] ?? null;
    out.locations = row.locations ?? (row.location ? [row.location] : []);
    out.isRemote = row.isRemote === true;
    out.applyUrl = row.applyUrl ?? row.url ?? null;
    const yearly = yearlySalary(out);
    out.salaryYearlyMin = yearly.min;
    out.salaryYearlyMax = yearly.max;
    out.seniority = seniorityOf(out.title);
    out.indexedAt = row.seenAt ?? indexedAt;
    return out;
}
