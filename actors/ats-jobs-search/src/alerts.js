import { createHash } from 'node:crypto';

/** Named key-value store in the user's own account that remembers which jobs earlier runs already returned. */
export const ALERTS_STORE = 'ats-jobs-search-alerts';
const KEEP_DAYS = 90;
const DAY = 86400000;

const FILTER_FIELDS = ['keywords', 'excludeKeywords', 'locations', 'departments', 'companies', 'atsSources', 'workplaceTypes',
    'salaryOnly', 'postedWithinDays', 'seniorityLevels', 'salaryCurrencies', 'minYearlySalary'];

/** Same filters give the same key, so a scheduled task keeps its memory; alertName lets users name and share one. */
export function alertKey(input) {
    if (input.alertName) return `alert-${input.alertName.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'default'}`;
    const filters = Object.fromEntries(FILTER_FIELDS.map((k) => {
        const v = input[k];
        return [k, Array.isArray(v) ? [...v].sort() : (v ?? null)];
    }));
    return `filters-${createHash('sha1').update(JSON.stringify(filters)).digest('hex').slice(0, 16)}`;
}

/** Job keys with the time they were first returned; entries older than 90 days are dropped. */
export class SeenJobs {
    constructor(record) {
        this.map = new Map(Object.entries(record?.jobs ?? {}));
        this.isFirstRun = !record;
    }

    has(key) {
        return this.map.has(key);
    }

    add(key, now = Date.now()) {
        if (!this.map.has(key)) this.map.set(key, now);
    }

    get size() {
        return this.map.size;
    }

    toRecord(now = Date.now()) {
        const minTime = now - KEEP_DAYS * DAY;
        const jobs = {};
        for (const [k, t] of this.map) if (t >= minTime) jobs[k] = t;
        return { updatedAt: new Date(now).toISOString(), jobs };
    }
}
