// Performance budgets (pass/fail per row) and comparison with the previous audit of the same page. Pure functions.
import { createHash } from 'node:crypto';

/** Budget keys users can set, the row field they read, and whether the value is a minimum or a maximum. */
export const BUDGET_FIELDS = {
    performanceScore: 'min',
    accessibilityScore: 'min',
    bestPracticesScore: 'min',
    seoScore: 'min',
    largestContentfulPaintMs: 'max',
    cumulativeLayoutShift: 'max',
    totalBlockingTimeMs: 'max',
    firstContentfulPaintMs: 'max',
    speedIndexMs: 'max',
    timeToInteractiveMs: 'max',
    serverResponseTimeMs: 'max',
    pageWeightKb: 'max',
    requestCount: 'max',
};

// Short names people type, mapped to the row fields.
const ALIASES = {
    performance: 'performanceScore', accessibility: 'accessibilityScore', bestpractices: 'bestPracticesScore',
    'best-practices': 'bestPracticesScore', seo: 'seoScore', lcp: 'largestContentfulPaintMs', cls: 'cumulativeLayoutShift',
    tbt: 'totalBlockingTimeMs', fcp: 'firstContentfulPaintMs', si: 'speedIndexMs', speedindex: 'speedIndexMs',
    tti: 'timeToInteractiveMs', ttfb: 'serverResponseTimeMs', pageweight: 'pageWeightKb', pageweightkb: 'pageWeightKb',
    requests: 'requestCount',
};

/** Validates the budgets object; returns { field: limit } or throws a message for the input error. */
export function normalizeBudgets(raw) {
    if (raw == null || raw === '') return {};
    if (typeof raw !== 'object' || Array.isArray(raw)) throw new Error('"budgets" must be an object like {"performanceScore": 80, "largestContentfulPaintMs": 2500}.');
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
        const field = BUDGET_FIELDS[key] ? key : ALIASES[key.toLowerCase()];
        if (!field) throw new Error(`"budgets" has an unknown metric "${key}". Use ${Object.keys(BUDGET_FIELDS).join(', ')}.`);
        const n = Number(value);
        if (value === null || value === '' || !Number.isFinite(n) || n < 0) throw new Error(`"budgets.${key}" must be a positive number.`);
        out[field] = n;
    }
    return out;
}

/** { budgetPassed, budgetFailures: [{ metric, value, limit, type }] } for a dataset row. */
export function checkBudgets(row, budgets) {
    const failures = [];
    for (const [metric, limit] of Object.entries(budgets)) {
        const value = row[metric];
        if (typeof value !== 'number') continue;
        const type = BUDGET_FIELDS[metric];
        if ((type === 'min' && value < limit) || (type === 'max' && value > limit)) failures.push({ metric, value, limit, type });
    }
    return { budgetPassed: failures.length === 0, budgetFailures: failures };
}

/** Named key-value store in the user's own account that keeps the last audit of each page and device. */
export const HISTORY_STORE = 'bulk-lighthouse-audit-history';

export const COMPARED = ['performanceScore', 'accessibilityScore', 'bestPracticesScore', 'seoScore', 'largestContentfulPaintMs',
    'cumulativeLayoutShift', 'totalBlockingTimeMs', 'firstContentfulPaintMs', 'speedIndexMs', 'pageWeightKb', 'requestCount'];

/** Record key per URL and device (key-value store keys allow only a limited character set). */
export function historyKey(url, device) {
    return `${device}-${createHash('sha1').update(url).digest('hex').slice(0, 24)}`;
}

/** The part of a row worth keeping for the next comparison. */
export function snapshot(row) {
    const out = { url: row.url, device: row.device, auditedAt: row.auditedAt };
    for (const k of COMPARED) if (typeof row[k] === 'number') out[k] = row[k];
    return out;
}

/**
 * Differences against the previous snapshot. A page "regressed" when its performance score dropped by at least
 * `threshold` points, or a Core Web Vital crossed from good to not good.
 */
export function compareWithPrevious(row, previous, threshold = 10) {
    if (!previous) return { previousAuditedAt: null, changes: null, regressed: false };
    const changes = {};
    for (const k of COMPARED) {
        if (typeof row[k] === 'number' && typeof previous[k] === 'number') {
            changes[k] = k === 'cumulativeLayoutShift' ? Math.round((row[k] - previous[k]) * 1000) / 1000 : Math.round(row[k] - previous[k]);
        }
    }
    const crossed = (k, good) => typeof previous[k] === 'number' && typeof row[k] === 'number' && previous[k] <= good && row[k] > good;
    const regressed = (changes.performanceScore ?? 0) <= -threshold
        || crossed('largestContentfulPaintMs', 2500)
        || crossed('cumulativeLayoutShift', 0.1);
    return { previousAuditedAt: previous.auditedAt ?? null, changes, regressed };
}
