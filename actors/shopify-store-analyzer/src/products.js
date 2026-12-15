// Store-level statistics from the public /products.json catalogue (newest published first).
const DAY = 24 * 3600 * 1000;

const num = (v) => {
    const n = typeof v === 'number' ? v : Number.parseFloat(v);
    return Number.isFinite(n) ? n : null;
};
const round = (n, d = 2) => (n == null ? null : Math.round(n * 10 ** d) / 10 ** d);
const time = (s) => {
    const t = Date.parse(s ?? '');
    return Number.isFinite(t) ? t : null;
};

function top(map, n) {
    return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([name, count]) => ({ name, count }));
}

function bump(map, key) {
    const k = String(key ?? '').trim();
    if (k) map.set(k, (map.get(k) ?? 0) + 1);
}

export function median(sorted) {
    if (!sorted.length) return null;
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Accumulates products page by page so a big catalogue never sits in memory at once. */
export class CatalogStats {
    constructor({ now = Date.now(), newestCount = 5, origin = '' } = {}) {
        this.now = now;
        this.newestCount = newestCount;
        this.origin = origin;
        this.scanned = 0;
        this.vendors = new Map();
        this.types = new Map();
        this.tags = new Map();
        this.prices = [];
        this.variants = 0;
        this.onSale = 0;
        this.available = 0;
        this.withImages = 0;
        this.last30 = 0;
        this.last90 = 0;
        this.newest = null;
        this.oldest = null;
        this.lastUpdate = null;
        this.newestProducts = [];
    }

    add(products) {
        for (const p of products) {
            if (!p || typeof p !== 'object') continue;
            this.scanned++;
            bump(this.vendors, p.vendor);
            bump(this.types, p.product_type);
            const tags = Array.isArray(p.tags) ? p.tags : typeof p.tags === 'string' ? p.tags.split(',') : [];
            for (const t of tags) bump(this.tags, t);

            const variants = Array.isArray(p.variants) ? p.variants : [];
            this.variants += variants.length;
            const prices = variants.map((v) => num(v.price)).filter((n) => n != null);
            const minPrice = prices.length ? Math.min(...prices) : null;
            if (minPrice != null) this.prices.push(minPrice);
            if (variants.some((v) => num(v.compare_at_price) != null && num(v.price) != null && num(v.compare_at_price) > num(v.price))) this.onSale++;
            if (variants.some((v) => v.available === true)) this.available++;
            if (Array.isArray(p.images) && p.images.length) this.withImages++;

            const published = time(p.published_at) ?? time(p.created_at);
            if (published != null) {
                if (this.now - published <= 30 * DAY) this.last30++;
                if (this.now - published <= 90 * DAY) this.last90++;
                if (this.newest == null || published > this.newest) this.newest = published;
                if (this.oldest == null || published < this.oldest) this.oldest = published;
            }
            const updated = time(p.updated_at);
            if (updated != null && (this.lastUpdate == null || updated > this.lastUpdate)) this.lastUpdate = updated;

            if (this.newestCount > 0 && published != null) {
                this.newestProducts.push({
                    title: typeof p.title === 'string' ? p.title.trim() : null,
                    url: p.handle ? `${this.origin}/products/${p.handle}` : null,
                    price: minPrice,
                    productType: p.product_type || null,
                    vendor: p.vendor || null,
                    publishedAt: new Date(published).toISOString(),
                    _t: published,
                });
                this.newestProducts.sort((a, b) => b._t - a._t);
                if (this.newestProducts.length > this.newestCount) this.newestProducts.length = this.newestCount;
            }
        }
    }

    result() {
        const sorted = [...this.prices].sort((a, b) => a - b);
        const share = (n) => (this.scanned ? round((100 * n) / this.scanned, 1) : null);
        const iso = (t) => (t == null ? null : new Date(t).toISOString());
        return {
            productsScanned: this.scanned,
            vendorCount: this.vendors.size,
            topVendors: top(this.vendors, 10),
            productTypeCount: this.types.size,
            topProductTypes: top(this.types, 10),
            topTags: top(this.tags, 15),
            priceMin: sorted.length ? round(sorted[0]) : null,
            priceMax: sorted.length ? round(sorted.at(-1)) : null,
            priceMedian: round(median(sorted)),
            priceAverage: sorted.length ? round(sorted.reduce((a, b) => a + b, 0) / sorted.length) : null,
            onSalePercent: share(this.onSale),
            inStockPercent: share(this.available),
            averageVariantsPerProduct: this.scanned ? round(this.variants / this.scanned, 1) : null,
            productsAddedLast30Days: this.last30,
            productsAddedLast90Days: this.last90,
            newestProductAt: iso(this.newest),
            oldestProductScannedAt: iso(this.oldest),
            lastProductUpdateAt: iso(this.lastUpdate),
            newestProducts: this.newestProducts.map(({ _t, ...rest }) => rest),
        };
    }

    /** True once the scan has passed products older than 90 days (the recent counts can no longer grow). */
    pastRecentWindow() {
        return this.oldest != null && this.now - this.oldest > 90 * DAY;
    }
}
