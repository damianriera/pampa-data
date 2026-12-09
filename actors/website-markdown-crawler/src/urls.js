// URL helpers for the crawl: normalising, scope checks and include/exclude patterns.

// File types that are never web pages, so links to them are not followed.
const SKIP_EXTENSIONS = /\.(pdf|zip|gz|tgz|rar|7z|tar|exe|dmg|msi|apk|iso|bin|jpe?g|png|gif|webp|avif|svg|ico|bmp|tiff?|mp3|mp4|m4a|wav|ogg|webm|mov|avi|mkv|woff2?|ttf|otf|eot|css|js|mjs|json|xml|rss|atom|csv|xlsx?|docx?|pptx?|odt|ods|txt|md)$/i;

// Tracking parameters that create duplicate URLs for the same page.
const TRACKING_PARAMS = /^(utm_\w+|gclid|fbclid|msclkid|mc_cid|mc_eid|_hsenc|_hsmi|ref_src|igshid|yclid)$/i;

/** Absolute, crawlable URL without fragment and tracking parameters, or null. */
export function normalizeUrl(value, base) {
    let url;
    try {
        url = new URL(value, base);
    } catch {
        return null;
    }
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
        if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key);
    }
    url.search = url.searchParams.toString() ? `?${url.searchParams.toString()}` : '';
    return url.href;
}

/** Key used to avoid crawling the same page twice: no scheme, no www, no trailing slash. */
export function urlKey(href) {
    const u = new URL(href);
    const host = u.hostname.replace(/^www\./, '');
    const path = u.pathname.replace(/\/+$/, '') || '/';
    return `${host}${u.port ? `:${u.port}` : ''}${path}${u.search}`;
}

export function looksLikeFile(href) {
    return SKIP_EXTENSIONS.test(new URL(href).pathname);
}

/** Same website, ignoring a leading www. */
export function sameSite(a, b) {
    return new URL(a).hostname.replace(/^www\./, '') === new URL(b).hostname.replace(/^www\./, '');
}

/** The folder a start URL covers: https://example.com/docs/intro -> /docs/, https://example.com/docs/ -> /docs/. */
export function startPathOf(href) {
    const path = new URL(href).pathname;
    if (path.endsWith('/')) return path;
    const last = path.slice(path.lastIndexOf('/') + 1);
    // "/docs" (no dot in the last segment) is treated as the folder /docs/; "/docs/intro.html" as /docs/.
    return last.includes('.') ? path.slice(0, path.lastIndexOf('/') + 1) : `${path}/`;
}

/** Whether a URL is the start page itself or inside its folder. */
export function withinStartPath(href, startHref) {
    if (!sameSite(href, startHref)) return false;
    const folder = startPathOf(startHref);
    const path = new URL(href).pathname;
    return path === folder.replace(/\/$/, '') || path.startsWith(folder);
}

/** Glob to RegExp for the whole URL: * and ** match anything, ? one character. Text without wildcards matches anywhere. */
export function globToRegExp(glob) {
    const g = glob.trim();
    if (!/[*?]/.test(g)) return new RegExp(g.replace(/[.+?^${}()|[\]\\]/g, '\\$&'), 'i');
    let re = '';
    for (let i = 0; i < g.length; i++) {
        const ch = g[i];
        if (ch === '*') re += '.*';
        else if (ch === '?') re += '.';
        else re += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp(`^${re}$`, 'i');
}

/** Include patterns (any must match, if given) and exclude patterns (none may match). */
export function matchesPatterns(href, include = [], exclude = []) {
    if (include.length && !include.some((re) => re.test(href))) return false;
    return !exclude.some((re) => re.test(href));
}
