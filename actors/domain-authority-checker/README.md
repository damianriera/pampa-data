## Domain Authority Checker: Bulk DA Score & Referring Domains

**A bulk domain authority checker built on open data**: a 0-100 authority score, the number of referring domains, and
the harmonic centrality and PageRank ranks of any domain, from the **Common Crawl web graph** (145.6 million domains,
1.7 billion domain-to-domain links). A low-cost alternative to Moz Domain Authority (DA) and Ahrefs Domain Rating (DR)
for up to 100,000 domains per run, at **$0.50 per 1,000 domains**.

Use it to qualify link-building and guest-post prospects, filter outreach and lead lists, compare competitors, clean
expired-domain lists, or add an "authority" column to any spreadsheet of websites, without a Moz, Ahrefs or Semrush seat.

### What data you get

| Field | Example | Meaning |
| --- | --- | --- |
| `domain` | `mercadolibre.com.ar` | Registrable domain that was looked up |
| `authorityScore` | `77` | 0-100 score from the domain's place in the whole web's link graph (see below) |
| `tier` | `Top 10K` | Top 1K / 10K / 100K / 1M / 10M, or Below top 10M (by harmonic centrality) |
| `referringDomains` | `4806` | Number of other domains that link to it (domain-level backlinks) |
| `harmonicCentralityRank`, `harmonicCentrality` | `4927`, `18063500` | Rank and value of harmonic centrality: how close the domain is to every other domain through links |
| `pageRankRank`, `pageRank` | `18325`, `0.000001763` | Rank and value of PageRank on the domain graph |
| `topPercent` | `0.0034` | The domain is in the top X% of all 145.6 million domains |
| `subdomainsCrawled` | `83` | Hosts (subdomains) of the domain seen in the crawl |
| `trancoRank` | `968` | Rank in today's Tranco top 1M popularity list, `null` if not in it (optional) |
| `graphRelease` | `cc-main-2026-sep-oct-nov` | Which Common Crawl web graph the numbers come from |

Example result:

```json
{
    "domain": "github.com",
    "input": "github.com",
    "authorityScore": 98,
    "tier": "Top 1K",
    "referringDomains": 824678,
    "harmonicCentralityRank": 29,
    "harmonicCentrality": 21248200,
    "pageRankRank": 18,
    "pageRank": 0.001544,
    "topPercent": 0.00002,
    "subdomainsCrawled": 5580,
    "totalDomainsInGraph": 145593231,
    "graphRelease": "cc-main-2026-sep-oct-nov",
    "trancoRank": 33,
    "trancoListDate": "2026-12-10"
}
```

### How the authority score works

[Common Crawl](https://commoncrawl.org) is a non-profit that crawls billions of web pages every month and publishes the
data for free. Every three months it publishes a **domain-level web graph**: which domains link to which, and two
classic link-analysis measures for every domain.

- **Harmonic centrality** measures how close a domain is to all other domains through links. It is hard to inflate
  with link farms, because thousands of weak links from far-away spam domains barely move it.
- **PageRank** measures how much link weight flows into the domain.

Each rank is turned into a 0-100 score on a log curve, `100 * (1 - (log10(rank) / log10(145.6M))^2)`, and the
`authorityScore` is the average of the two. Like Moz DA and Ahrefs DR, the top of the scale is hard to reach: google.com
scores 100, github.com 98, bbc.co.uk 92, mercadolibre.com.ar 77, apify.com 64, and a typical small business site with 20 to 100 referring domains 15 to 40.
The score is our own open formula, not Moz DA or Ahrefs DR, so the numbers will not match theirs exactly, but they rank
domains in a very similar order. Because the formula and data are public, results are reproducible and auditable.

### How to use it

1. Paste your domains or URLs, one per line. `https://www.example.com/page` and `blog.example.com` both become
   `example.com`.
2. Keep **Include Tranco top 1M rank** on to add a traffic-based popularity rank next to the link-based score.
3. Run it, then export to JSON, CSV or Excel, or call it from the API, Make, Zapier or n8n.

Example input:

```json
{
    "domains": ["github.com", "https://www.mercadolibre.com.ar", "bbc.co.uk", "apify.com"],
    "includeTrancoRank": true
}
```

### Speed

The Actor reads a prebuilt index instead of crawling any site. At the default 256 MB, a handful of domains takes a few
seconds, 1,000 domains about a minute and 5,000 domains about 4 minutes (measured: 273 s for 5,000 random Tranco
domains). Give the run 1 GB or more of memory for big lists: it gets more CPU and finishes several times faster.

### Pricing

**$0.0005 per domain, which is $0.50 per 1,000 domains**. No start fee, no subscription. Apify's free plan credit of $5
a month covers about 10,000 domains.

You only pay for domains found in the web graph. Domains with fewer than 2 referring domains (new, parked or unknown
sites) are listed in the `NOT_FOUND` record with a score of 0 and are **not charged**. Invalid values such as
`not a domain` are listed in the `FAILED` record and not charged either. Set a maximum cost per run in Apify and the
Actor stops cleanly when it is reached.

### Limits

- Data is domain-level: you get how many domains link to a domain, not the individual backlink URLs or anchor texts.
- The graph is rebuilt every three months from about 3 months of crawls, so a link gained last week is not in it yet.
- Common Crawl follows robots.txt, so sites that block its crawler (CCBot) show fewer outgoing links; their own score
  still comes from the links other sites point at them.
- Subdomains are scored by their registrable domain (blog.example.com counts as example.com).

### FAQ

**Is this the same as Moz DA or Ahrefs DR?** No. Those are proprietary scores from private crawls. This score comes
from Common Crawl's open web graph and a published formula. It answers the same question (how strong is this domain's
link profile?) and sorts domains in a very similar order, at a fraction of the price and without scraping those tools.

**How many backlinks does a domain have?** `referringDomains` is the number of distinct domains that link to it in the
current graph, which is the number most SEO tools treat as the key backlink metric.

**Why is my domain not found?** It has fewer than 2 referring domains in the graph, so its authority is effectively 0.
It is listed in `NOT_FOUND` and not charged.

**Can I check a CSV or Google Sheet of domains?** Yes. Paste the column into the domains field or start the Actor from
the API, Make, Zapier or n8n with your list. URLs, subdomains and `www.` prefixes are cleaned for you.

### Data sources and attribution

Web graph: [Common Crawl](https://commoncrawl.org/web-graphs), used under the
[Common Crawl terms of use](https://commoncrawl.org/terms-of-use). Popularity rank:
[Tranco](https://tranco-list.eu) (Le Pochat et al., NDSS 2019). The data describes domains, not people.

### Related Actors

- [Website Traffic Rank Checker](https://apify.com/pampa-data/website-traffic-rank-checker): Chrome UX Report traffic rank bucket, monthly history since 2022, rank in 238 countries and an estimated monthly visits range for the same domains.
- [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank): Tranco rank with 30-day history and trend for the same domains.
- [SEO On-Page Audit and Meta Tag Checker](https://apify.com/pampa-data/seo-on-page-audit): titles, meta descriptions, canonical, noindex, headings and issues of the pages behind a domain.
- [Bulk Lighthouse Audit](https://apify.com/pampa-data/bulk-lighthouse-audit): performance, SEO and Core Web Vitals scores of a list of URLs.
- [Website Contact and Social Links Finder](https://apify.com/pampa-data/contact-social-links-finder): company social profiles, role emails and contact pages of high-authority prospects.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): CMS, ecommerce platform, analytics and hosting of each domain.
- [Keyword Suggestions Scraper](https://apify.com/pampa-data/keyword-suggestions-scraper): long-tail keyword ideas for the niches you research.
