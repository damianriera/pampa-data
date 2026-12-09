// Turns a Lighthouse result (LHR) into one flat, chart-friendly dataset row. Pure functions, tested on saved reports.

const CATEGORY_FIELDS = {
    performance: 'performanceScore',
    accessibility: 'accessibilityScore',
    'best-practices': 'bestPracticesScore',
    seo: 'seoScore',
};
const ISSUE_FIELDS = {
    accessibility: 'accessibilityIssues',
    'best-practices': 'bestPracticesIssues',
    seo: 'seoIssues',
};

// Lighthouse's runtime errors in plain words.
const PLAIN_ERRORS = {
    CHROME_INTERSTITIAL_ERROR: 'the page could not be opened (unknown host, certificate error or a browser warning page)',
    FAILED_DOCUMENT_REQUEST: 'the page could not be loaded (connection refused, reset or timed out)',
    NO_FCP: 'the page did not paint any content',
    NOT_HTML: 'the URL is not an HTML page',
    PAGE_HUNG: 'the page stopped responding',
};

const num = (audit) => (typeof audit?.numericValue === 'number' ? audit.numericValue : null);
const ms = (audit) => (num(audit) == null ? null : Math.round(num(audit)));
const pct = (score) => (typeof score === 'number' ? Math.round(score * 100) : null);
const round = (n, digits) => (n == null ? null : Math.round(n * 10 ** digits) / 10 ** digits);

/** HTTP status of the main document, from the network-requests audit. */
export function documentStatus(lhr) {
    const items = lhr.audits?.['network-requests']?.details?.items ?? [];
    const doc = items.find((r) => r.url === lhr.mainDocumentUrl && r.resourceType === 'Document')
        ?? items.find((r) => r.resourceType === 'Document');
    return doc?.statusCode ?? null;
}

/** Why an audit cannot be used (not charged), or null when it is fine. */
export function failureReason(lhr, categories) {
    if (lhr.runtimeError?.code) {
        const status = lhr.runtimeError.code === 'ERRORED_DOCUMENT_REQUEST' && /Status code: (\d+)/.exec(lhr.runtimeError.message ?? '');
        if (status) return `HTTP ${status[1]}`;
        const plain = PLAIN_ERRORS[lhr.runtimeError.code];
        return plain ? `${lhr.runtimeError.code}: ${plain}` : `${lhr.runtimeError.code}: ${lhr.runtimeError.message ?? ''}`.trim();
    }
    const status = documentStatus(lhr);
    if (status && status >= 400) return `HTTP ${status}`;
    const missing = categories.filter((c) => typeof lhr.categories?.[c]?.score !== 'number');
    if (missing.length) return `Lighthouse could not score: ${missing.join(', ')}`;
    return null;
}

/** Performance insights and diagnostics that failed, biggest estimated savings first. */
export function topPerformanceIssues(lhr, limit) {
    const perf = lhr.categories?.performance;
    if (!perf || limit === 0) return [];
    const issues = [];
    for (const ref of perf.auditRefs) {
        if (ref.group !== 'insights' && ref.group !== 'diagnostics') continue;
        const a = lhr.audits[ref.id];
        if (!a || typeof a.score !== 'number' || a.score >= 0.9) continue;
        if (!['metricSavings', 'numeric', 'binary'].includes(a.scoreDisplayMode)) continue;
        const savings = a.metricSavings ?? {};
        // Load-time savings (LCP/FCP) and download savings rank first. "Minimize main-thread work" and "Reduce
        // JavaScript execution time" report the whole TBT as their saving, so TBT only breaks ties.
        const savingsMs = Math.round(Math.max(savings.LCP ?? 0, savings.FCP ?? 0));
        const bytes = a.details?.overallSavingsBytes
            ?? (Array.isArray(a.details?.items) ? a.details.items : []).reduce((sum, item) => sum + (typeof item.wastedBytes === 'number' ? item.wastedBytes : 0), 0);
        issues.push({
            id: a.id,
            title: a.title,
            displayValue: a.displayValue ?? null,
            savingsMs,
            savingsKb: bytes ? Math.round(bytes / 1024) : 0,
            tbtSavingsMs: Math.round(savings.TBT ?? 0),
            cls: round(savings.CLS ?? 0, 3) || 0,
            score: a.score,
        });
    }
    issues.sort((x, y) => y.savingsMs - x.savingsMs || y.savingsKb - x.savingsKb || y.cls - x.cls || y.tbtSavingsMs - x.tbtSavingsMs || x.score - y.score);
    return issues.slice(0, limit).map(({ score, ...rest }) => rest);
}

/** Titles of failed checks in a scored category (accessibility, best practices, SEO). */
export function failedChecks(lhr, category) {
    const cat = lhr.categories?.[category];
    if (!cat) return [];
    return cat.auditRefs
        .filter((ref) => ref.weight > 0)
        .map((ref) => lhr.audits[ref.id])
        .filter((a) => a && typeof a.score === 'number' && a.score < 1 && a.scoreDisplayMode === 'binary')
        .map((a) => a.title);
}

/** One dataset row for a successful audit. */
export function summarize(lhr, { url, device, categories, topIssues }) {
    const a = lhr.audits;
    const row = {
        url,
        finalUrl: lhr.finalDisplayedUrl ?? lhr.finalUrl ?? url,
        device,
        statusCode: documentStatus(lhr),
    };
    for (const c of Object.keys(CATEGORY_FIELDS)) {
        if (categories.includes(c)) row[CATEGORY_FIELDS[c]] = pct(lhr.categories[c]?.score);
    }
    if (categories.includes('performance')) {
        Object.assign(row, {
            firstContentfulPaintMs: ms(a['first-contentful-paint']),
            largestContentfulPaintMs: ms(a['largest-contentful-paint']),
            totalBlockingTimeMs: ms(a['total-blocking-time']),
            cumulativeLayoutShift: round(num(a['cumulative-layout-shift']), 3),
            speedIndexMs: ms(a['speed-index']),
            timeToInteractiveMs: ms(a.interactive),
            serverResponseTimeMs: ms(a['server-response-time']),
            mainThreadWorkMs: ms(a['mainthread-work-breakdown']),
            javascriptExecutionMs: ms(a['bootup-time']),
            pageWeightKb: num(a['total-byte-weight']) == null ? null : Math.round(num(a['total-byte-weight']) / 1024),
            requestCount: a['network-requests']?.details?.items?.length ?? null,
            topIssues: topPerformanceIssues(lhr, topIssues),
        });
    }
    for (const c of Object.keys(ISSUE_FIELDS)) {
        if (categories.includes(c)) row[ISSUE_FIELDS[c]] = failedChecks(lhr, c);
    }
    Object.assign(row, {
        warnings: lhr.runWarnings ?? [],
        lighthouseVersion: lhr.lighthouseVersion,
        throttling: lhr.configSettings?.throttlingMethod === 'provided' ? 'none' : lhr.configSettings?.throttlingMethod,
        benchmarkIndex: lhr.environment?.benchmarkIndex ?? null,
        auditedAt: lhr.fetchTime,
    });
    return row;
}
