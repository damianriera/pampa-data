// One store: home page + /meta.json + /products.json pages -> one store-level row.
import { detectApps } from './apps.js';
import { FetchError, fetchRobots, get, getJson } from './fetch.js';
import { parseHome } from './home.js';
import { CatalogStats } from './products.js';
import { isAllowed, parseRobots } from './robots.js';
import { socialLinks } from './socials.js';

export class NotShopifyError extends Error {}
export class NoStoreDataError extends Error {}

export const PAGE_SIZE = 250;
export const INCLUDED_PRODUCTS = 1000;
export const EXTRA_PRODUCTS_EVENT = 'extra-1000-products';

/** Started blocks of 1,000 products read beyond the 1,000 included in the store price. */
export const extraProductBlocks = (scanned) => Math.max(0, Math.ceil((scanned - INCLUDED_PRODUCTS) / 1000));
const ROBOTS_AGENT = 'pampa-data-shopify-analyzer';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const int = (v) => (Number.isInteger(v) ? v : null);

/** Meta.json is a Shopify store's public summary; anything else at that path is ignored. */
export function parseMeta(meta) {
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return null;
    if (!str(meta.myshopify_domain) && !str(meta.money_format) && !Number.isInteger(meta.published_products_count)) return null;
    const ships = Array.isArray(meta.ships_to_countries) ? meta.ships_to_countries.filter((c) => typeof c === 'string') : [];
    return {
        shopId: int(meta.id),
        name: str(meta.name),
        description: str(meta.description),
        city: str(meta.city),
        province: str(meta.province),
        country: str(meta.country),
        currency: str(meta.currency),
        primaryDomain: str(meta.domain),
        myshopifyDomain: str(meta.myshopify_domain)?.toLowerCase() ?? null,
        shipsToCountries: ships,
        productCount: int(meta.published_products_count),
        collectionCount: int(meta.published_collections_count),
        cardBrands: Array.isArray(meta.shopify_pay_enabled_card_brands) ? meta.shopify_pay_enabled_card_brands.filter((c) => typeof c === 'string') : [],
        shopPayInstallments: typeof meta.offers_shop_pay_installments === 'boolean' ? meta.offers_shop_pay_installments : null,
    };
}

const isProductList = (data) => data && typeof data === 'object' && Array.isArray(data.products);

export async function analyzeStore(target, opts, { fetchImpl = fetch, retryDelayMs = 2000, pageDelayMs = 300, now = Date.now() } = {}) {
    const http = { fetchImpl, retryDelayMs };
    const { origin } = target;

    let home = null;
    let homeError = null;
    try {
        home = await get(`${origin}/`, http);
    } catch (err) {
        if (!(err instanceof FetchError)) throw err;
        homeError = err;
    }
    const homeInfo = home ? parseHome(home.text, home.url) : null;

    const robots = opts.respectRobotsTxt ? parseRobots(await fetchRobots(origin, { fetchImpl })) : null;
    const allowed = (path) => !robots || isAllowed(robots, `${origin}${path}`, ROBOTS_AGENT);

    const metaRes = allowed('/meta.json') ? await getJson(`${origin}/meta.json`, http) : { error: new FetchError('Disallowed by robots.txt') };
    const meta = parseMeta(metaRes.data);

    // Page 1 is asked without "&page=1": that is the canonical URL (some robots.txt files disallow "*page=1$" duplicates).
    const firstPath = `/products.json?limit=${PAGE_SIZE}`;
    const firstAllowed = allowed(firstPath);
    const wantProducts = opts.maxProductsPerStore > 0 && firstAllowed;
    // A store without meta.json or Shopify markers is still Shopify when its catalogue answers in Shopify's shape.
    let firstPage = null;
    let firstError = firstAllowed ? null : 'Disallowed by robots.txt';
    if (wantProducts || (!meta && firstAllowed)) {
        const r = await getJson(`${origin}${firstPath}`, http);
        if (isProductList(r.data)) firstPage = r.data.products;
        else firstError = r.error?.message ?? 'Unexpected products.json answer';
    }

    if (!meta && !firstPage) {
        if (homeInfo?.isShopify) {
            // Headless storefronts (Hydrogen and custom front ends) run on Shopify but publish no store data.
            throw new NoStoreDataError('Shopify store without public meta.json or products.json (headless storefront)');
        }
        if (homeError) throw homeError;
        throw new NotShopifyError('Not a Shopify store (no Shopify markers, meta.json or products.json)');
    }

    const storeOrigin = meta?.primaryDomain ? `https://${meta.primaryDomain}` : home ? new URL(home.url).origin : origin;
    const stats = new CatalogStats({ now, newestCount: opts.newestProductsCount, origin: storeOrigin });
    let scanComplete = false;
    let productError = null;
    if (wantProducts && firstPage) {
        let page = 1;
        let products = firstPage;
        while (true) {
            const room = opts.maxProductsPerStore - stats.scanned;
            stats.add(products.slice(0, room));
            if (products.length < PAGE_SIZE && products.length <= room) {
                scanComplete = true;
                break;
            }
            if (stats.scanned >= opts.maxProductsPerStore) break;
            page++;
            const path = `/products.json?limit=${PAGE_SIZE}&page=${page}`;
            if (!allowed(path)) {
                productError = 'Next page disallowed by robots.txt';
                break;
            }
            await sleep(pageDelayMs);
            const r = await getJson(`${origin}${path}`, http);
            if (!isProductList(r.data)) {
                productError = r.error?.message ?? 'Unexpected products.json answer';
                break;
            }
            products = r.data.products;
            if (!products.length) {
                scanComplete = true;
                break;
            }
        }
    } else if (opts.maxProductsPerStore > 0) {
        productError = firstError ?? 'products.json is not available';
    }
    const catalog = stats.result();

    const theme = homeInfo?.theme ?? null;
    const apps = opts.includeApps && home ? detectApps(home.text) : [];
    const socials = home ? socialLinks(home.text) : {};

    return {
        domain: new URL(origin).hostname,
        input: target.input,
        url: home?.url ?? `${origin}/`,
        primaryDomain: meta?.primaryDomain ?? null,
        isShopify: true,
        storeName: meta?.name ?? homeInfo?.siteName ?? null,
        description: meta?.description ?? homeInfo?.metaDescription ?? null,
        city: meta?.city ?? null,
        region: meta?.province ?? null,
        country: meta?.country ?? homeInfo?.country ?? null,
        currency: meta?.currency ?? homeInfo?.currency ?? null,
        shipsToCountries: meta?.shipsToCountries ?? [],
        shipsToCountryCount: meta?.shipsToCountries.length ?? null,
        myshopifyDomain: meta?.myshopifyDomain ?? homeInfo?.myshopifyDomain ?? null,
        shopId: meta?.shopId ?? null,
        productCount: meta?.productCount ?? (scanComplete ? catalog.productsScanned : null),
        // Shopify reports at most 25,001 published products: that value means "more than 25,000".
        productCountIsLowerBound: meta?.productCount != null && meta.productCount >= 25001,
        collectionCount: meta?.collectionCount ?? null,
        ...catalog,
        productScanComplete: scanComplete,
        recentCountsComplete: scanComplete || stats.pastRecentWindow(),
        themeName: theme?.name ?? null,
        themeSchemaName: theme?.schemaName ?? null,
        themeVersion: theme?.version ?? null,
        themeStoreId: theme?.themeStoreId ?? null,
        customTheme: theme ? theme.themeStoreId == null : null,
        appCount: apps.length,
        appNames: apps.map((a) => a.name).join(', '),
        apps,
        instagram: socials.instagram ?? null,
        facebook: socials.facebook ?? null,
        tiktok: socials.tiktok ?? null,
        youtube: socials.youtube ?? null,
        twitter: socials.twitter ?? null,
        pinterest: socials.pinterest ?? null,
        linkedin: socials.linkedin ?? null,
        socialLinks: socials,
        shopPayInstallments: meta?.shopPayInstallments ?? null,
        cardBrands: meta?.cardBrands ?? [],
        language: homeInfo?.locale ?? homeInfo?.language ?? null,
        pageTitle: homeInfo?.title ?? null,
        passwordProtected: homeInfo?.passwordProtected ?? false,
        sources: {
            homePage: home ? 'ok' : (homeError?.message ?? 'not read'),
            metaJson: meta ? 'ok' : (metaRes.error?.message ?? 'not a Shopify meta.json'),
            productsJson: !opts.maxProductsPerStore ? 'skipped' : productError ?? 'ok',
        },
        checkedAt: new Date(now).toISOString(),
    };
}

export { FetchError };
