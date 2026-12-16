## Website Traffic Rank Checker: CrUX Rank & Visits Estimate

**Check the traffic rank of any website in bulk, from open data**: the site's popularity bucket in Google Chrome's own
ranking of the most visited websites (top 1K, 5K, 10K, 50K, 100K, 500K or 1M), its month-by-month history since June
2022, its rank in each of **238 countries**, the trend, the Tranco top 1M rank and an **estimated monthly visits** range.
Up to 100,000 domains per run, at **$1 per 1,000 domains**.

A stable, legal **Similarweb alternative** for traffic checks: Similarweb scrapers depend on a site that blocks automated
access and forbids it in its terms, so they break. This Actor reads the **Chrome UX Report (CrUX)**, which Google
publishes every month for anyone to use, so it keeps working.

Use it to size competitors, qualify leads and link-building prospects by traffic, see in which countries a site is
popular, spot sites that are growing or shrinking, or add a "traffic" column to any spreadsheet of websites.

### What data you get

| Field | Example | Meaning |
| --- | --- | --- |
| `domain` | `mercadolibre.com.ar` | Registrable domain that was looked up |
| `rank`, `rankBucket` | `Top 1K`, `1000` | Global CrUX rank bucket in the newest month: the site is among the N most visited websites in Chrome |
| `estimatedMonthlyVisits` | `50M+` | Rough monthly visits range for that bucket (also as `estimatedMonthlyVisitsMin` and `Max`). An estimate, see below |
| `trend` | `up` | `up`, `down`, `stable`, `new` (entered the top 1M) or `dropped`, comparing the newest month with the start of the window |
| `rankBucketMonthsAgo` | `5000` | Bucket at the start of the history window (12 months ago by default) |
| `peakRankBucket`, `peakMonth` | `1000`, `2026-11` | Best bucket in the window and when |
| `history` | `[{ "month": "2026-11", "rank": "Top 1K" }, ...]` | Global bucket for every month of the window, newest first |
| `bestCountry`, `bestCountryName`, `bestCountryRankBucket` | `ar`, `Argentina`, `1000` | Country where the site ranks highest, among countries with a list of 100,000+ sites (ties go to the bigger country). Not necessarily the country that sends the most visits |
| `countriesRanked` | `146` | In how many of 238 countries the site is in the country's top list |
| `countryRanks` | `[{ "country": "ar", "rank": "Top 1K" }, ...]` | Bucket in the countries you pick (or all of them) |
| `originsInTop1M`, `topOrigins` | `23`, `[{ "origin": "https://www.mercadolibre.com.ar", "rank": "Top 1K" }, ...]` | Which subdomains (origins) are in the global top 1M |
| `trancoRank`, `trancoListDate` | `945`, `2026-12-15` | Exact rank in today's Tranco research list, `null` if not in its top 1M |
| `month`, `countryMonth` | `2026-11` | Month of the Chrome data |

Example result (history and origins shortened):

```json
{
    "domain": "mercadolibre.com.ar",
    "input": "https://www.mercadolibre.com.ar",
    "rankBucket": 1000,
    "rank": "Top 1K",
    "month": "2026-11",
    "estimatedMonthlyVisits": "50M+",
    "estimatedMonthlyVisitsMin": 50000000,
    "estimatedMonthlyVisitsMax": null,
    "trend": "stable",
    "rankBucketMonthsAgo": 1000,
    "peakRankBucket": 1000,
    "peakMonth": "2026-11",
    "monthsInTop1M": 12,
    "history": [
        {
            "month": "2026-11",
            "rankBucket": 1000,
            "rank": "Top 1K"
        },
        {
            "month": "2026-10",
            "rankBucket": 1000,
            "rank": "Top 1K"
        }
    ],
    "bestCountry": "ar",
    "bestCountryName": "Argentina",
    "bestCountryRankBucket": 1000,
    "countriesRanked": 146,
    "countryRanks": [
        {
            "country": "us",
            "countryName": "United States",
            "rankBucket": 50000,
            "rank": "Top 50K"
        },
        {
            "country": "gb",
            "countryName": "United Kingdom",
            "rankBucket": 50000,
            "rank": "Top 50K"
        },
        {
            "country": "ar",
            "countryName": "Argentina",
            "rankBucket": 1000,
            "rank": "Top 1K"
        }
    ],
    "countryMonth": "2026-11",
    "originsInTop1M": 23,
    "topOrigins": [
        {
            "origin": "https://www.mercadolibre.com.ar",
            "rankBucket": 1000,
            "rank": "Top 1K"
        },
        {
            "origin": "https://vendedores.mercadolibre.com.ar",
            "rankBucket": 5000,
            "rank": "Top 5K"
        }
    ],
    "trancoRank": 945,
    "trancoListDate": "2026-12-15"
}
```

### How the rank works

Google Chrome measures, for users who opted in, which websites people actually open. Every month Google publishes the
**Chrome UX Report** with the most visited websites (by completed page loads), grouped in rank buckets: top 1,000,
5,000, 10,000, 50,000, 100,000, 500,000 and 1 million. It does not publish exact positions, so two sites in the "Top
10K" bucket are both somewhere between rank 5,001 and 10,000. Country lists work the same way, among the sites most
visited from each country.

Research ([Ruth et al., IMC 2022](https://zakird.com/papers/toplists.pdf)) found the CrUX list to be the most accurate
public list of popular websites, ahead of Tranco, Alexa and Umbrella. Tranco gives an exact rank by averaging several
lists, so the two together give a good picture.

**Estimated monthly visits.** The top 1,000 sites get about half of all page loads, the top 10,000 about 70%, the top
100,000 about 87% and the top million about 95%. From that curve and the public traffic of well-known sites, each
bucket gets a range: Top 1K 50M+, Top 5K 10M-50M, Top 10K 5M-10M, Top 50K 1M-5M, Top 100K 500K-1M, Top 500K
100K-500K, Top 1M 30K-100K visits per month. It is an order of magnitude for comparing and filtering sites, not an
exact count: two sites in the same bucket can differ several times.

### How to use it

1. Paste your domains or URLs, one per line. `https://www.example.com/page` and `blog.example.com` both become
   `example.com`; sites on hosting domains (`name.github.io`, `name.blogspot.com`) keep their own name.
2. Choose how many months of history you want (default 12, up to all months since June 2022).
3. Optionally add country codes (`us`, `gb`, `de`, `br`, `ar`, ...) or tick **All countries where the site ranks**.
4. Run it, then export to JSON, CSV or Excel, or call it from the API, Make, Zapier or n8n.

Example input:

```json
{
    "domains": ["github.com", "https://www.mercadolibre.com.ar", "bbc.co.uk", "apify.com"],
    "historyMonths": 12,
    "countries": ["us", "gb", "ar"],
    "includeTrancoRank": true
}
```

### Speed

The Actor reads a prebuilt monthly index instead of visiting any website. At the default 256 MB, a handful of domains
takes a few seconds and thousands of domains a few minutes. Most of a small run is the download of the Tranco list;
turn **Include Tranco top 1M rank** off for the fastest runs. Give big lists 1 GB or more of memory to finish faster.

### Pricing

**$0.001 per domain, which is $1 per 1,000 domains**. No start fee, no subscription. Apify's free plan credit of $5 a
month covers about 5,000 domains.

You only pay for domains with data. Domains below the top 1M everywhere (not in the global list, in any country list
or in Tranco) are listed in the `NOT_FOUND` record and **not charged**. Invalid values are listed in the `FAILED` record
and not charged either. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

### Limits

- Ranks are buckets, not exact positions, and visits are an estimate, not analytics data.
- Chrome data only: sites used mostly in other browsers or apps (for example in China) look smaller than they are.
- Sites below the top 1 million worldwide, and below each country's top list, are not covered: this is a tool for
  sites with real traffic.
- Global history covers every month since June 2022. Country ranks are for the newest month.
- New data arrives once a month (Google releases CrUX on the second Tuesday of the month); the index is refreshed
  automatically.

### FAQ

**Is this the same as Similarweb?** No. Similarweb estimates visits from its own panel and sells the data. This Actor
uses Google's public Chrome data, so it gives rank buckets and a visit range instead of an exact visit count, but it is
legal, stable and costs a fraction.

**In which countries is a website popular?** Tick **All countries where the site ranks**: `countryRanks` lists every
country where the site is in that country's top list, best first (bigger countries first within a bucket), and
`bestCountry` names the best one. It shows where the site is among the most visited, not an exact traffic share per
country.

**How do I track a site's traffic over time?** Set **Months of history** to 24 or more, or schedule the Actor monthly
and compare `rank` with the previous run.

**Why is my domain not found?** It is not among the top 1 million sites worldwide, in any country's top list, or in
Tranco, so it has little traffic. It is listed in `NOT_FOUND` and not charged.

### Data sources and attribution

Rank data: [Chrome UX Report](https://developer.chrome.com/docs/crux) by Google, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via the monthly CSV mirror
[zakird/crux-top-lists](https://github.com/zakird/crux-top-lists). Exact rank: [Tranco](https://tranco-list.eu)
(Le Pochat et al., NDSS 2019). The data describes websites, not people.

### Related Actors

- [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank): Tranco rank with 30-day history and homepage info for the same domains.
- [Domain Authority Checker](https://apify.com/pampa-data/domain-authority-checker): open 0-100 authority score and referring domains, to put traffic next to backlinks.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): CMS, ecommerce platform, analytics and hosting of each site.
- [Website Contact and Social Links Finder](https://apify.com/pampa-data/contact-social-links-finder): company social profiles, role emails and contact pages of the sites with the most traffic.
- [Shopify Store Analyzer](https://apify.com/pampa-data/shopify-store-analyzer): which of the domains are Shopify stores, with catalogue and prices.
- [SEO On-Page Audit and Meta Tag Checker](https://apify.com/pampa-data/seo-on-page-audit): titles, meta descriptions, canonical and issues of the pages behind a domain.
- [Google Trends Scraper](https://apify.com/pampa-data/google-trends-scraper): search interest over time for the same brands.
