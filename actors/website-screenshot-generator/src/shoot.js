import { contextOptions, DEVICES } from './devices.js';
import { encode, WEBP_MAX } from './image.js';
import { hideConsentLayers, isAdHost, pageCss } from './hide.js';

// Titles and markers of bot-protection pages. These are reported as failed and never bypassed.
const CHALLENGE_TITLE = /^(just a moment|attention required|access denied|verifying you are human|checking your browser|please verify you are a human|security check|ddos-guard|pardon our interruption)/i;
const CHALLENGE_SELECTOR = '#challenge-form, #cf-challenge-running, #challenge-stage, iframe[src*="challenges.cloudflare.com"], #px-captcha, #ddos-guard';

export const LOAD_CAP_MS = 10000;
export const NETWORKIDLE_CAP_MS = 20000;

/** Error text users can act on, without Playwright's call logs. */
export function cleanError(err) {
    const msg = String(err?.message ?? err).split('\n')[0].replace(/^[a-zA-Z.]+: /, '');
    if (/net::ERR_NAME_NOT_RESOLVED/.test(msg)) return 'Domain does not resolve (DNS error)';
    if (/net::ERR_CONNECTION_REFUSED/.test(msg)) return 'Connection refused';
    if (/net::ERR_CONNECTION_(RESET|CLOSED)|net::ERR_EMPTY_RESPONSE/.test(msg)) return 'Connection closed by the server';
    if (/net::ERR_NETWORK_CHANGED/.test(msg)) return 'Network error (ERR_NETWORK_CHANGED)';
    if (/net::ERR_CERT|SSL/.test(msg)) return 'TLS/SSL error';
    if (/net::ERR_TOO_MANY_REDIRECTS/.test(msg)) return 'Too many redirects';
    if (/net::ERR_ABORTED|Download is starting/.test(msg)) return 'The URL is a file download, not a web page';
    if (/Timeout .*exceeded/i.test(msg)) return 'Page did not respond in time';
    return msg.slice(0, 300);
}

/** Resolves to `fallback` if `promise` takes longer than `ms` (a busy page can block page.evaluate forever). */
export function within(promise, ms, fallback) {
    let timer;
    const late = new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), ms); });
    return Promise.race([Promise.resolve(promise).catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

/** Errors worth one retry: the network or the page process failed, not the site. */
export function isTransient(error) {
    return /ERR_NETWORK_CHANGED|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_RESET|Connection closed by the server|Page crashed|Target (page, context or browser )?(has been )?closed|browser has disconnected/i.test(String(error));
}

/** Scrolls down in viewport steps so lazy images load, then back to the top. */
async function scrollPage(page, maxHeight) {
    await page.evaluate(async (limit) => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const step = Math.max(200, Math.floor(window.innerHeight * 0.9));
        let y = 0;
        const started = Date.now();
        while (y < Math.min(document.documentElement.scrollHeight, limit) && Date.now() - started < 8000) {
            y += step;
            window.scrollTo(0, y);
            await sleep(120);
        }
        window.scrollTo(0, 0);
        await sleep(150);
    }, maxHeight);
}

async function pageHeight(page) {
    return page.evaluate(() => Math.max(
        document.documentElement.scrollHeight,
        document.body ? document.body.scrollHeight : 0,
        document.documentElement.clientHeight,
    ));
}

/**
 * Opens one URL on one device preset and saves the screenshot (or PDF).
 * Returns { row } on success or { failure } when nothing billable was made.
 */
export async function shoot(browser, url, device, input, { save, namer, now = () => new Date(), onContext }) {
    const started = Date.now();
    const budget = input.timeoutSecs * 1000;
    const left = () => Math.max(1000, budget - (Date.now() - started));
    const fail = (error, extra = {}) => ({ failure: { url, device, error, ...extra } });

    let context;
    try {
        context = await browser.newContext(contextOptions(device, input));
        onContext?.(context);
        const page = await context.newPage();
        page.setDefaultTimeout(budget);
        if (input.blockAds || input.blockVideos) {
            await page.route('**/*', (route) => {
                const request = route.request();
                if (input.blockVideos && request.resourceType() === 'media') return route.abort('blockedbyclient');
                let host = '';
                try {
                    host = new URL(request.url()).hostname;
                } catch { /* data: and blob: URLs */ }
                return input.blockAds && host && isAdHost(host) ? route.abort('blockedbyclient') : route.continue();
            });
        }

        let response;
        try {
            response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: budget });
        } catch (err) {
            return fail(cleanError(err));
        }
        let loadTimedOut = false;
        if (input.waitUntil !== 'domcontentloaded') {
            // Ads and trackers can hold the load event for a long time; after the cap the page is captured as it is.
            const cap = (input.waitUntil === 'networkidle' ? NETWORKIDLE_CAP_MS : LOAD_CAP_MS);
            await page.waitForLoadState(input.waitUntil, { timeout: Math.min(left(), cap) }).catch(() => { loadTimedOut = true; });
        }

        const statusCode = response?.status() ?? null;
        const title = String(await within(page.title(), 5000, '')).trim();
        const finalUrl = page.url();
        if (statusCode >= 400 && !input.captureErrorPages) {
            return fail(`HTTP ${statusCode}`, { statusCode, finalUrl });
        }
        if (CHALLENGE_TITLE.test(title) || await within(page.locator(CHALLENGE_SELECTOR).count(), 5000, 0)) {
            return fail('Blocked by the site\'s bot protection (not bypassed)', { statusCode, finalUrl });
        }

        if (input.waitForSelector) {
            try {
                await page.waitForSelector(input.waitForSelector, { state: 'visible', timeout: left() });
            } catch {
                return fail(`"${input.waitForSelector}" did not appear on the page`, { statusCode, finalUrl });
            }
        }
        if (input.fullPage && input.scrollToBottom && input.format !== 'pdf') await within(scrollPage(page, input.maxHeight), 12000);
        if (input.delayMs) await page.waitForTimeout(Math.min(input.delayMs, left()));
        if (input.hideCookieBanners) await within(page.evaluate(hideConsentLayers), 5000, 0);

        const css = pageCss(input);
        const viewport = page.viewportSize();
        let buffer;
        let fullHeight = null;
        let clipped = false;
        if (input.format === 'pdf') {
            if (css) await page.addStyleTag({ content: css }).catch(() => {});
            await page.emulateMedia({ media: 'screen' });
            buffer = await page.pdf({ printBackground: true, format: 'A4', timeout: left() });
        } else {
            const raw = input.format === 'jpeg' && !input.outputWidth ? 'jpeg' : 'png';
            const options = { type: raw, animations: 'disabled', caret: 'hide', style: css || undefined, timeout: left() };
            if (raw === 'jpeg') options.quality = input.quality;
            if (input.elementSelector) {
                const el = page.locator(input.elementSelector).first();
                if (!(await within(el.count(), 5000, 0))) return fail(`"${input.elementSelector}" was not found on the page`, { statusCode, finalUrl });
                buffer = await el.screenshot(options);
            } else {
                if (input.fullPage) {
                    fullHeight = await within(pageHeight(page), 5000, viewport.height);
                    options.fullPage = true;
                    // WebP images stop at 16,383 px, so on high-density presets the page is cut earlier.
                    const scale = DEVICES[device].deviceScaleFactor;
                    const limit = input.format === 'webp' ? Math.min(input.maxHeight, Math.floor(WEBP_MAX / scale)) : input.maxHeight;
                    if (fullHeight > limit) {
                        clipped = true;
                        options.clip = { x: 0, y: 0, width: viewport.width, height: limit };
                    }
                }
                buffer = await page.screenshot(options);
            }
        }

        const file = await encode(buffer, input);
        const key = namer.next(url, device, file.extension);
        const fileUrl = await save(key, file.buffer, file.contentType);
        return {
            row: {
                url,
                finalUrl,
                statusCode,
                title: title || null,
                screenshotUrl: fileUrl,
                key,
                device,
                deviceLabel: DEVICES[device].label,
                viewportWidth: viewport.width,
                viewportHeight: viewport.height,
                fullPage: input.fullPage && !input.elementSelector,
                pageHeight: fullHeight,
                clippedAtMaxHeight: clipped,
                format: file.format,
                width: file.width,
                height: file.height,
                bytes: file.buffer.length,
                loadTimedOut,
                loadTimeMs: Date.now() - started,
                takenAt: now().toISOString(),
            },
        };
    } catch (err) {
        return fail(cleanError(err));
    } finally {
        await context?.close().catch(() => {});
    }
}
