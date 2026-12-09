// The crawl itself: a breadth-first queue over one or more websites with per-host politeness (robots.txt rules and
// Crawl-delay, at most 3 parallel requests per host), retries, and one callback per extracted page.
import { chunkMarkdown } from './chunk.js';
import { extractPage, needsJavaScript } from './extract.js';
import { FetchError, HostLimiter, bodyText, decodeHtml, fetchUrl, isHtmlResponse } from './fetch.js';
import { crawlDelayFor, isAllowed, parseRobots } from './robots.js';
import { collectSitemapUrls } from './sitemap.js';
import { looksLikeFile, matchesPatterns, normalizeUrl, sameSite, urlKey, withinStartPath } from './urls.js';

// The robots.txt user-agent token we obey (our User-Agent header contains it).
export const ROBOTS_AGENT = 'pampa-data-markdown-crawler';
const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_CRAWL_DELAY_S = 60;

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function newState() {
    return { queue: [], seen: new Set(), done: new Set(), saved: 0, attempts: 0 };
}

export function serializeState(state, inFlight = []) {
    return {
        queue: [...inFlight, ...state.queue],
        seen: [...state.seen],
        done: [...state.done],
        saved: state.saved,
        attempts: state.attempts,
    };
}

export function restoreState(saved) {
    return {
        queue: saved.queue ?? [],
        seen: new Set(saved.seen ?? []),
        done: new Set(saved.done ?? []),
        saved: saved.saved ?? 0,
        attempts: saved.attempts ?? 0,
        restored: true,
    };
}

/**
 * Runs the crawl. `onPage(item)` saves a page and may return { stop: true } (charge limit reached);
 * `onFailure(record)` collects pages that were not saved (not charged).
 */
export async function crawl(input, {
    fetchImpl = fetch, onPage, onFailure = () => {}, log = { info() {}, warning() {}, debug() {} },
    sleep = defaultSleep, state = newState(), inFlight = new Map(),
} = {}) {
    const robotsCache = new Map();
    const getRobots = (origin) => {
        if (!robotsCache.has(origin)) {
            robotsCache.set(origin, fetchUrl(`${origin}/robots.txt`, { fetchImpl, accept: 'text/plain,*/*;q=0.5', maxBytes: 512 * 1024, timeoutMs: 15000 })
                .then((res) => {
                    // A missing robots.txt allows everything; a server error or 401/403 there is treated the same way
                    // for the pages, which still answer for themselves.
                    const text = res.statusCode === 200 ? bodyText(res) : '';
                    return { text, parsed: parseRobots(text) };
                })
                .catch(() => ({ text: '', parsed: parseRobots('') })));
        }
        return robotsCache.get(origin);
    };

    const lastStart = new Map();
    const limiter = new HostLimiter(3);
    const delayWarned = new Set();
    const slowWarned = new Set();
    const throttled = new Set(); // Hosts that answered 429 get one request at a time from then on.

    async function politeFetch(url) {
        const { origin, host } = new URL(url);
        const robots = await getRobots(origin);
        let delay = crawlDelayFor(robots.parsed, ROBOTS_AGENT);
        if (delay > MAX_CRAWL_DELAY_S) delay = MAX_CRAWL_DELAY_S;
        if (delay && !delayWarned.has(host)) {
            delayWarned.add(host);
            log.info(`${host} asks for ${delay} s between requests (robots.txt Crawl-delay); pages of this site are fetched one at a time.`);
        }
        const run = async () => {
            for (let attempt = 0; ; attempt++) {
                if (delay) {
                    const wait = (lastStart.get(host) ?? 0) + delay * 1000 - Date.now();
                    if (wait > 0) await sleep(wait);
                    lastStart.set(host, Date.now());
                }
                try {
                    const res = await fetchUrl(url, { fetchImpl, timeoutMs: 30000 });
                    if (RETRY_STATUSES.has(res.statusCode) && attempt < 2) {
                        // Honour Retry-After (seconds) up to 60 s, else back off 2 s, 4 s.
                        const retryAfter = Number(res.headers['retry-after']);
                        const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 2000 * 2 ** attempt;
                        if (res.statusCode === 429) throttled.add(host);
                        if (!slowWarned.has(host)) {
                            slowWarned.add(host);
                            log.info(`${host} answered HTTP ${res.statusCode}; slowing down and retrying (we do not get around rate limits).`);
                        }
                        await sleep(wait);
                        continue;
                    }
                    return res;
                } catch (err) {
                    if (attempt < 1 && !/redirect/i.test(err.message)) {
                        await sleep(2000);
                        continue;
                    }
                    throw err;
                }
            }
        };
        // Hosts with a Crawl-delay, or that asked us to slow down, get one request at a time.
        return limiter.run(host, run, delay || throttled.has(host) ? 1 : 3);
    }

    const queueCap = Math.max(1000, input.maxPages * 3);
    const enqueue = (url, depth, referrerUrl, startUrl) => {
        const key = urlKey(url);
        if (state.seen.has(key) || state.queue.length >= queueCap) return;
        state.seen.add(key);
        state.queue.push({ url, depth, referrerUrl, startUrl });
    };

    // Seed the queue (unless the run resumed after a migration).
    if (!state.restored) {
        if (input.crawlMode === 'sitemap') {
            log.info(`Reading the sitemaps of ${input.startUrls.length} website(s)...`);
            const wanted = (raw) => {
                const url = normalizeUrl(raw);
                if (!url || looksLikeFile(url)) return false;
                if (input.stayWithinStartPath && !input.startUrls.some((s) => withinStartPath(url, s) || /sitemap|\.xml/i.test(new URL(s).pathname))) return false;
                return matchesPatterns(url, input.includeUrlPatterns, input.excludeUrlPatterns);
            };
            const { urls, errors } = await collectSitemapUrls(input.startUrls, {
                limit: Math.min(queueCap, input.maxPages * 2 + 100),
                filter: { test: wanted },
                getRobots,
                fetchImpl,
                log: (m) => log.info(m),
            });
            errors.forEach(onFailure);
            for (const raw of urls) {
                const url = normalizeUrl(raw);
                enqueue(url, 0, null, input.startUrls.find((s) => sameSite(s, url)) ?? input.startUrls[0]);
            }
            log.info(`Found ${state.queue.length} page(s) in the sitemaps.`);
        } else {
            for (const s of input.startUrls) enqueue(s, 0, null, s);
        }
    }

    const maxAttempts = input.maxPages * 3 + 50;
    let stop = false;

    async function processOne(req) {
        const { url, depth, referrerUrl, startUrl } = req;
        const fail = (error, extra = {}) => onFailure({ url, referrerUrl, error, ...extra });
        const robots = await getRobots(new URL(url).origin);
        if (!isAllowed(robots.parsed, url, ROBOTS_AGENT)) {
            fail('Disallowed by the website\'s robots.txt');
            return;
        }
        let response;
        try {
            response = await politeFetch(url);
        } catch (err) {
            fail(err.message, { statusCode: err.statusCode ?? null });
            return;
        }
        if (response.statusCode >= 400) {
            const blocked = [401, 403, 407, 429, 503, 999].includes(response.statusCode);
            fail(`HTTP ${response.statusCode}${blocked ? ' (blocked or temporarily unavailable)' : ''}`, { statusCode: response.statusCode });
            return;
        }
        if (!isHtmlResponse(response)) {
            fail(`Not an HTML page (${response.contentType.split(';')[0] || 'unknown type'})`, { statusCode: response.statusCode });
            return;
        }
        const finalUrl = normalizeUrl(response.url) ?? response.url;
        if (depth > 0 && !sameSite(finalUrl, startUrl)) {
            fail(`Redirected to another website (${finalUrl})`, { statusCode: response.statusCode });
            return;
        }
        const finalKey = urlKey(finalUrl);
        if (state.done.has(finalKey)) return; // Same page under another URL (redirect); already saved.
        state.done.add(finalKey);
        state.seen.add(finalKey);

        const html = decodeHtml(response);
        let page;
        try {
            page = extractPage(html, finalUrl, {
                mode: input.extractionMode,
                removeSelectors: input.removeSelectors,
                includeImages: input.includeImages,
                includeLinks: input.includeLinks,
                includeHtml: input.saveHtml,
            });
        } catch (err) {
            fail(`Could not parse the page: ${err.message}`, { statusCode: response.statusCode });
            return;
        }

        if (input.crawlMode === 'crawl' && depth < input.maxDepth) {
            for (const link of page.links) {
                if (!sameSite(link, startUrl) || looksLikeFile(link)) continue;
                if (input.stayWithinStartPath && !withinStartPath(link, startUrl)) continue;
                if (!matchesPatterns(link, input.includeUrlPatterns, input.excludeUrlPatterns)) continue;
                enqueue(link, depth + 1, finalUrl, startUrl);
            }
        }

        if (page.wordCount === 0 || (page.wordCount < 50 && needsJavaScript(html))) {
            fail(needsJavaScript(html)
                ? 'The page builds its content with JavaScript (this Actor reads plain HTML only)'
                : 'No text content found', { statusCode: response.statusCode });
            return;
        }

        const item = {
            url: finalUrl,
            requestedUrl: url,
            statusCode: response.statusCode,
            depth,
            referrerUrl,
            title: page.title,
            description: page.description,
            language: page.language,
            canonicalUrl: page.canonicalUrl,
            publishedAt: page.publishedAt,
            modifiedAt: page.modifiedAt,
            headings: page.headings,
            markdown: page.markdown,
            ...(input.saveText ? { text: page.text } : {}),
            ...(input.saveHtml ? { html: page.html } : {}),
            ...(input.chunkByHeading ? { chunks: chunkMarkdown(page.markdown, { maxTokens: input.maxChunkTokens }) } : {}),
            wordCount: page.wordCount,
            tokenEstimate: page.tokenEstimate,
            extraction: page.extraction,
            crawledAt: new Date().toISOString(),
        };
        if (stop || state.saved >= input.maxPages) return;
        state.saved++;
        const res = await onPage(item);
        if (res?.stop) stop = true;
    }

    while (!stop) {
        while (!stop && state.queue.length && inFlight.size < input.maxConcurrency
            && state.saved + inFlight.size < input.maxPages && state.attempts < maxAttempts) {
            const req = state.queue.shift();
            state.attempts++;
            const p = processOne(req)
                .catch((err) => onFailure({ url: req.url, error: `Unexpected error: ${err.message}` }))
                .finally(() => inFlight.delete(p));
            inFlight.set(p, req);
        }
        if (inFlight.size === 0) break;
        await Promise.race(inFlight.keys());
    }
    await Promise.all(inFlight.keys());
    return { saved: state.saved, queued: state.queue.length, stoppedByLimit: stop };
}

export { FetchError };
