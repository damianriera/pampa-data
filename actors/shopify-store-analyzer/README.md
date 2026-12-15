## Shopify Store Analyzer: Apps, Theme, Products & Prices

**Check if any website runs Shopify and get one clean row per store.** Pay $2 per 1,000 Shopify stores, with no subscription. Websites that are not Shopify stores are free.

Paste a list of domains and get, for each Shopify store: **store name, city and country, currency, the countries it ships to, total product count, vendors and product types, price range and median price, products added in the last 30 and 90 days, the newest products, theme name, installed apps** (Klaviyo, Judge.me, Yotpo, Recharge, Rebuy, Gorgias, Meta and TikTok pixels and about 80 more) and the store's **Instagram, TikTok, Facebook, YouTube, X and Pinterest** pages.

Use it to:

- **research competitors**: how big is their catalogue, what do they charge, how often do they launch products, which apps and theme do they use,
- **qualify Shopify leads** for an agency, app or SaaS: filter a list down to active Shopify stores in a country, with a catalogue of a certain size, that use (or do not use) a given app,
- **track stores over time**: schedule it weekly and watch product counts, prices and new launches move,
- **find out if a site is a Shopify store** at scale, for thousands of domains at once.

It is store-level data only: no product-by-product export, no owner names, emails or phone numbers.

### What data you get

One row per Shopify store:

| Field | Example | Meaning |
| --- | --- | --- |
| `domain`, `storeName` | deathwishcoffee.com, Death Wish Coffee | The store |
| `description` | Bold, Smooth and Delicious since 2012... | The store's own description |
| `city`, `region`, `country` | Round Lake, New York, US | Where the store is registered on Shopify |
| `currency` | USD | Store currency (all prices are in it) |
| `shipsToCountries`, `shipsToCountryCount` | ["AD", "AE", ...], 224 | Countries the store ships to |
| `myshopifyDomain` | deathwishcoffee.myshopify.com | The store's permanent Shopify address |
| `productCount`, `collectionCount` | 147, 127 | Published products and collections, from the store itself |
| `vendorCount`, `topVendors` | 17, [{"name": "Death Wish Coffee Company", "count": 41}, ...] | Brands sold (great for spotting resellers) |
| `productTypeCount`, `topProductTypes`, `topTags` | 12, [{"name": "Apparel", "count": 39}, ...] | What the store sells |
| `priceMin`, `priceMedian`, `priceAverage`, `priceMax` | 5, 25, 26.31, 65 | Price range (lowest variant price of each product) |
| `onSalePercent`, `inStockPercent` | 26.5, 98 | Share of products with a compare-at (sale) price, and in stock |
| `productsAddedLast30Days`, `productsAddedLast90Days` | 18, 42 | Store activity: products published recently |
| `newestProductAt`, `lastProductUpdateAt` | 2026-12-11T22:33:21Z | When the store last launched and last edited a product |
| `newestProducts` | [{"title": "Deck the Decals Sticker Pack", "url": "...", "price": 5, ...}] | The latest launches, with links |
| `themeName`, `themeSchemaName`, `themeVersion` | VD Sale+Retainer, Dawn, 10.0.0 | The live theme and the theme it is based on |
| `customTheme` | true | Not installed straight from the Shopify Theme Store |
| `appCount`, `appNames`, `apps` | 10, "Klaviyo, Bazaarvoice, Ordergroove, Smile.io, Rebuy, Gorgias, ..." | Apps and marketing tools with their category |
| `instagram`, `tiktok`, `facebook`, `youtube`, `twitter`, `pinterest`, `linkedin` | https://www.instagram.com/deathwishcoffee | The store's own social profiles |
| `shopPayInstallments`, `cardBrands` | true, ["visa", "master", ...] | Checkout options |
| `language`, `pageTitle`, `passwordProtected` | en, ... , false | Home page details |
| `productScanComplete`, `recentCountsComplete` | true, true | Whether the whole catalogue was read, and whether the 30 and 90 day counts are exact |
| `sources` | {"homePage": "ok", "metaJson": "ok", "productsJson": "ok"} | What could be read for this store |

The **Overview** table shows the key columns; **Catalogue and prices** and **Theme, apps and social links** are two more table views. The full JSON has everything.

### How to use it

1. Paste store domains or URLs into **Stores** (up to 5,000 per run).
2. Leave **Products to read per store** at 1,000 for fast runs (included in the store price), or raise it to read huge catalogues in full. 0 skips the catalogue and only returns store, theme, app and social data.
3. Run it, then download the results as Excel, CSV or JSON, or send them to Google Sheets, a webhook or your CRM.

Example input:

```json
{
    "stores": ["allbirds.com", "deathwishcoffee.com", "kyliecosmetics.com"],
    "maxProductsPerStore": 1000,
    "newestProductsCount": 5,
    "includeApps": true
}
```

Websites that are not Shopify stores are listed in the `NOT_SHOPIFY` record. Stores that cannot be read (offline, behind a bot check, or headless Shopify sites that publish no store data) are listed in the `FAILED` record with the reason. **Neither is charged.**

### Pricing

| Event | Price | When |
| --- | --- | --- |
| Shopify store analyzed | **$0.002** ($2 per 1,000 stores) | Each Shopify store in the dataset, with up to 1,000 products read |
| Each extra 1,000 products | **$0.0005** | Only if you raise **Products to read per store** above 1,000 and the store has more products |

With the default settings you pay only the store price. Non-Shopify websites and failed stores are free. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

Competing Shopify analyzers on the Store charge $0.005 to $0.013 per store.

### How it works and limits

- Plain HTTP requests, no browser: the store's home page, its public `meta.json` store summary and its public `products.json` catalogue (250 products per request, newest first). These are the files every Shopify store serves to apps, feeds and search engines. robots.txt is respected (you can turn that off for `meta.json` and `products.json`).
- Speed: in our test 30 domains (19 of them Shopify stores) took 66 seconds at the default 256 MB memory, reading up to 1,000 products each.
- We never use proxies or try to get around blocking. A few big brands put a bot check in front of their store (Cloudflare, Vercel); they are reported as failed and not charged.
- **Headless Shopify stores** (Hydrogen or custom front ends, for example skims.com) run on Shopify but publish no `meta.json` or `products.json`; they are reported as failed, not charged.
- Shopify reports at most 25,001 products for a store: then `productCountIsLowerBound` is `true` and the count means "more than 25,000".
- Statistics (vendors, types, prices, recent products) cover the products read. When `productScanComplete` is `false`, they describe the newest `productsScanned` products; the 30 and 90 day counts are still exact when `recentCountsComplete` is `true`.
- App detection looks for the scripts about 90 popular apps and tools load on the home page. Apps that only run in the checkout or in the admin are not visible from outside.

### FAQ

**How do I check if a website is a Shopify store?** Paste the domains and run it. Shopify stores are in the dataset; every other site is in the free `NOT_SHOPIFY` list. Set **Products to read per store** to 0 for the fastest check.

**Can I find which Shopify stores use Klaviyo (or any app)?** Yes: filter the `appNames` column. For a broader technology profile of any site (Shopify or not), use our Website Tech Stack Detector.

**Does it export every product?** No. It reads the catalogue to give you store-level statistics and the newest products. One row per store keeps it cheap for lead lists and competitor tracking.

**Does it give the store owner's email or phone number?** No. The store-level data comes from what the store publishes about itself. For company-level contact pages, role emails and social profiles, use our Website Contact and Social Links Finder.

**Where do I get a list of Shopify stores?** Start from your own prospect list, a competitor list or search results; the Actor tells you which ones are Shopify and how big and active they are.

### Related Actors

- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): the full technology profile (7,700+ fingerprints) of the same stores, or of stores on other platforms.
- [Website Contact and Social Links Finder](https://apify.com/pampa-data/contact-social-links-finder): role emails, phones, contact page and all social profiles of each store.
- [Website Rank Checker](https://apify.com/pampa-data/website-popularity-rank): Tranco top 1M rank and trend, to sort stores by size.
- [Domain Authority Checker](https://apify.com/pampa-data/domain-authority-checker): an open 0-100 authority score and referring domains for each store.
- [Favicon and Logo Extractor](https://apify.com/pampa-data/favicon-logo-extractor): the logo and brand colors of each store.
- [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator): a screenshot of each store's home page.
