import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { chromium } from 'playwright';

const CHROME_FLAGS = [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--mute-audio',
    '--disable-extensions', '--no-first-run', '--disable-background-networking',
    // Keep cross-site iframes (ads, embeds) in the page's renderer: far less memory on heavy pages, and Lighthouse's
    // simulated metrics are computed from the network and CPU trace the same way.
    '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process',
];

export const SKIPPED_AUDITS = ['bf-cache', 'unused-css-rules', 'valid-source-maps', 'script-treemap-data'];

/** One Chrome per worker; Lighthouse opens a fresh tab for every audit. */
export async function launchChrome() {
    return chromeLauncher.launch({
        chromePath: process.env.CHROME_PATH || chromium.executablePath(),
        chromeFlags: CHROME_FLAGS,
        logLevel: 'silent',
    });
}

/** Lighthouse flags and config for one audit. */
export function lighthouseOptions(device, input) {
    const flags = {
        output: input.saveHtmlReport ? 'html' : 'json',
        logLevel: input.debugLog ? 'info' : 'error',
        onlyCategories: input.categories,
        maxWaitForLoad: input.timeoutSecs * 1000,
        maxWaitForFcp: Math.min(30000, input.timeoutSecs * 1000),
        // CPU is what an audit costs. These steps add 30 to 40% to a heavy page and change no score or metric:
        // the full-page screenshot (element thumbnails in the HTML report), the CSS coverage pass of "Reduce unused
        // CSS" (unweighted), the back/forward cache test (reloads the page), and source-map based treemap data.
        disableFullPageScreenshot: true,
        skipAudits: SKIPPED_AUDITS,
    };
    if (input.throttling === 'none') {
        flags.throttlingMethod = 'provided';
    }
    // Lighthouse's own desktop preset (1350x940, desktop throttling). Mobile is the default config (Moto G Power, slow 4G).
    return { flags, config: device === 'desktop' ? desktopConfig : undefined };
}

/** Runs one audit. Returns { lhr, html } (html only when requested). */
export async function runLighthouse(port, url, device, input) {
    const { flags, config } = lighthouseOptions(device, input);
    const result = await lighthouse(url, { ...flags, port }, config);
    if (!result?.lhr) throw new Error('Lighthouse returned no result');
    return { lhr: result.lhr, html: input.saveHtmlReport ? result.report : null };
}
