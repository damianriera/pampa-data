// CSS that hides cookie and consent banners from the common consent platforms, plus the user's own selectors.
// Hiding happens only in our screenshot; nothing is clicked or accepted.

export const COOKIE_BANNER_SELECTORS = [
    '#onetrust-consent-sdk', '#onetrust-banner-sdk', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay',
    '#usercentrics-root', '#usercentrics-cmp-ui', '#didomi-host', '.didomi-popup-open', '#truste-consent-track',
    '#consent_blackbar', '.truste_overlay', '.truste_box_overlay', '.qc-cmp2-container', '#qc-cmp2-container',
    '[id^="sp_message_container"]', '.fc-consent-root', '.cky-consent-container', '.cky-overlay',
    '#cookie-law-info-bar', '#cookie-law-info-again', '#cmplz-cookiebanner-container', '.cmplz-cookiebanner',
    '.osano-cm-window', '.osano-cm-dialog', '#iubenda-cs-banner', '.iubenda-cs-container', '#termly-code-snippet-support',
    '#hs-eu-cookie-confirmation', '.cc-window', '.cc-banner', '.cookie-notice-container', '#cookie-notice',
    '#moove_gdpr_cookie_info_bar', '#BorlabsCookieBox', '#borlabs-cookie', '.borlabs-cookie', '#cookiescript_injected',
    '#ccc', '#ccc-overlay', '.cookiefirst-root', '#axeptio_overlay', '#tarteaucitronRoot', '#klaro', '.klaro',
    '#gdpr-cookie-message', '.gdpr-cookie-notice', '#cookieConsent', '#cookie-consent', '.cookie-consent',
    '#cookie-banner', '.cookie-banner', '#cookieBanner', '.cookiebanner', '[aria-label="cookieconsent"]',
    '[aria-label="Cookie banner"]', '[data-testid="cookie-policy-manage-dialog"]', '#consent-banner', '.consent-banner',
];

/** Makes a stylesheet from selectors. Each selector gets its own rule so one invalid selector does not break the rest. */
export function hideCss(selectors) {
    return selectors.map((s) => `${s} { display: none !important; visibility: hidden !important; }`).join('\n');
}

/** Everything injected into the page before the screenshot. */
export function pageCss(input) {
    const parts = [];
    if (input.hideCookieBanners) {
        parts.push(hideCss(COOKIE_BANNER_SELECTORS));
        // Consent platforms often lock scrolling on <html>/<body>; undo that so full-page shots are complete.
        parts.push('html, body { overflow: auto !important; }');
    }
    if (input.hideSelectors.length) parts.push(hideCss(input.hideSelectors));
    if (input.customCss.trim()) parts.push(input.customCss);
    return parts.join('\n');
}

// Ad and tracker hosts blocked when "blockAds" is on: faster pages, fewer layout shifts.
export const AD_HOSTS = [
    'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com', 'amazon-adsystem.com',
    'adnxs.com', 'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com', 'rubiconproject.com', 'pubmatic.com',
    'openx.net', 'casalemedia.com', 'moatads.com', 'adsrvr.org', 'scorecardresearch.com', 'quantserve.com',
    'hotjar.com', 'facebook.net', 'ads-twitter.com', 'teads.tv', 'yieldmo.com', 'sharethrough.com', 'smartadserver.com',
    // Analytics and session-recording scripts: invisible in a screenshot but they cost CPU time.
    'google-analytics.com', 'googletagmanager.com', 'analytics.google.com', 'clarity.ms', 'segment.com', 'segment.io',
    'mixpanel.com', 'amplitude.com', 'heapanalytics.com', 'fullstory.com', 'mouseflow.com', 'crazyegg.com',
    'snap.licdn.com', 'px.ads.linkedin.com', 'bat.bing.com', 'analytics.tiktok.com', 'static.ads-twitter.com',
    'newrelic.com', 'nr-data.net', 'quantcount.com', 'chartbeat.com', 'parsely.com', 'adroll.com', 'demdex.net',
    'omtrdc.net', 'everesttech.net', 'bluekai.com', 'krxd.net', 'rlcdn.com', 'pardot.com', 'hs-analytics.net',
    'hsadspixel.net', 'mktoresp.com', 'licdn.com',
];

export function isAdHost(hostname) {
    const h = hostname.toLowerCase();
    return AD_HOSTS.some((d) => h === d || h.endsWith(`.${d}`));
}

/**
 * Runs in the page: hides fixed or sticky layers that talk about cookies or consent (custom banners that the
 * selector list misses), plus the empty dark overlays that come with them. Returns how many layers were hidden.
 */
export function hideConsentLayers() {
    const words = /cookie|consent|gdpr|rgpd|dsgvo|datenschutz|privacidad|confidentialit|tracking technologies/i;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const layers = [];
    for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
        if (cs.display === 'none' || cs.visibility === 'hidden' || el.offsetHeight === 0) continue;
        layers.push(el);
    }
    let hidden = 0;
    const hide = (el) => {
        el.style.setProperty('display', 'none', 'important');
        hidden++;
    };
    for (const el of layers) {
        const text = (el.innerText || '').slice(0, 5000);
        // A sticky site header mentioning "privacy" in a menu is short on these words; a banner is mostly about them.
        if (text && text.length < 5000 && words.test(text) && (el.querySelector('button, a[role="button"], [role="button"], input[type="button"]') || text.length < 600)) hide(el);
    }
    if (hidden) {
        for (const el of layers) {
            if (el.style.display === 'none') continue;
            const r = el.getBoundingClientRect();
            if (!(el.innerText || '').trim() && r.width >= vw * 0.8 && r.height >= vh * 0.8) hide(el);
        }
    }
    return hidden;
}
