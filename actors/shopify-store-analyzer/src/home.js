// Store home page: Shopify markers, theme, locale and currency, title and description.
const NAMED = { ndash: '–', mdash: '—', nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', trade: '™', reg: '®', copy: '©', eacute: 'é' };

const decodeOnce = (s) => s
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => NAMED[name.toLowerCase()] ?? m);

// Shopify themes often escape twice ("&amp;ndash;"), so decode two rounds.
const decodeEntities = (s) => decodeOnce(decodeOnce(s));

const clean = (s) => (s == null ? null : decodeEntities(String(s)).replace(/\s+/g, ' ').trim() || null);

function jsonAfter(html, re) {
    const m = html.match(re);
    if (!m) return null;
    try {
        return JSON.parse(m[1]);
    } catch {
        return null;
    }
}

function metaContent(html, attr, name) {
    const re = new RegExp(`<meta\\b[^>]*\\b${attr}\\s*=\\s*["']${name}["'][^>]*>`, 'i');
    const tag = html.match(re)?.[0];
    if (!tag) return null;
    return clean(tag.match(/\bcontent\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/\bcontent\s*=\s*'([^']*)'/i)?.[1]);
}

/** True when the HTML carries Shopify storefront markers. */
export function hasShopifyMarkers(html = '') {
    return /\bShopify\.shop\s*=|window\.Shopify\s*=|shopify-digital-wallet|cdn\.shopify\.com\/s\/files|\/cdn\/shop\/(files|t)\//.test(html);
}

export function parseHome(html = '', finalUrl = '') {
    const theme = jsonAfter(html, /Shopify\.theme\s*=\s*(\{[^;]*?\})\s*;/);
    const currency = jsonAfter(html, /Shopify\.currency\s*=\s*(\{[^;]*?\})\s*;/);
    let path = '';
    try {
        path = new URL(finalUrl).pathname;
    } catch { /* keep empty */ }
    return {
        isShopify: hasShopifyMarkers(html),
        passwordProtected: /^\/password\/?$/.test(path) || /<form[^>]+action=["'][^"']*\/password["']/i.test(html),
        myshopifyDomain: html.match(/\bShopify\.shop\s*=\s*["']([a-z0-9-]+\.myshopify\.com)["']/i)?.[1]?.toLowerCase() ?? null,
        locale: html.match(/\bShopify\.locale\s*=\s*["']([A-Za-z-]+)["']/)?.[1] ?? null,
        country: html.match(/\bShopify\.country\s*=\s*["']([A-Z]{2})["']/)?.[1] ?? null,
        currency: typeof currency?.active === 'string' ? currency.active : null,
        theme: theme && typeof theme === 'object' ? {
            name: clean(theme.name),
            schemaName: clean(theme.schema_name),
            version: clean(theme.schema_version),
            themeStoreId: Number.isInteger(theme.theme_store_id) ? theme.theme_store_id : null,
            id: Number.isInteger(theme.id) ? theme.id : null,
        } : null,
        title: clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.slice(0, 500)),
        metaDescription: metaContent(html, 'name', 'description'),
        siteName: metaContent(html, 'property', 'og:site_name'),
        language: html.match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i)?.[1] ?? null,
    };
}
