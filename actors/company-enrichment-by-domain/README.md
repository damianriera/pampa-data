## Company Enrichment by Domain (Website + Wikidata)

**Turn a list of company domains into clean company profiles, in bulk.** Pay $3 per 1,000 companies, with no subscription and no start fee.

Paste domains (or work email addresses) and get **one row per company** with its **name**, **description**, **logo**, **industry**, **country and headquarters city**, **founded year**, **number of employees**, **stock ticker**, **parent company**, **role-based emails** (info@, sales@), **phones**, **address**, **LinkedIn company page and other social profiles**, **technologies** (CMS, ecommerce platform, analytics, ad pixels, marketing and CRM tools, live chat, payments, CDN, hosting), **email provider** (Google Workspace, Microsoft 365 ...), **SaaS tools** seen in the domain's DNS, and its **traffic rank** in the Tranco top 1 million.

Everything comes from **public, legal sources**: the company's own website, its public DNS records, [Wikidata](https://www.wikidata.org) (CC0 open data) and the [Tranco](https://tranco-list.eu) research ranking. **No LinkedIn scraping**, no data brokers, no personal data: names and personal emails of employees are left out on purpose.

Use it to:

- **enrich leads and accounts** in HubSpot, Salesforce, Pipedrive, Clay, Airtable or a spreadsheet with firmographics, logo and socials,
- **qualify and segment a list** by country, industry, size, ecommerce platform or email provider (for example "Shopify stores in Germany" or "companies on Microsoft 365"),
- **clean sign-up data**: turn the domain of a work email into the company behind it,
- **build directories** and market maps with logos, descriptions and links,
- **research competitors**: their stack, tools, size, founding year and popularity.

### What data you get

One row per company. Example for `stripe.com` (shortened):

| Field | Example | Source |
| --- | --- | --- |
| `companyName`, `websiteName`, `legalName` | `Stripe`, `Stripe`, `Stripe, LLC` | Wikidata label, then the website (schema.org, og:site_name, title) |
| `description` | `Stripe is a financial services platform that helps...` | Website meta description, then schema.org, then Wikidata |
| `industries` | `["financial services", "mobile payment industry"]` | Wikidata |
| `country`, `countryName`, `countrySource`, `city` | `US`, `United States`, `wikidata`, `South San Francisco` | Wikidata headquarters, then the address on the website, then the country domain (.de, .com.ar) |
| `foundedYear`, `employees`, `employeesDate` | `2010`, `8000`, `2022-01-01` | Wikidata (employees with the date of the figure) |
| `stockTicker`, `stockListings`, `parentCompany`, `legalForm` | `AAPL`, `[{ "ticker": "AAPL", "exchange": "Nasdaq" }]` | Wikidata |
| `logo`, `icon`, `favicon` | `https://images.stripeassets.com/.../favicon.svg` | Website (schema.org logo, header logo, touch icons) |
| `email`, `emails`, `phone`, `phones`, `address`, `addressDetails` | `sales@stripe.com` | Website homepage, contact, about and legal notice pages. Role mailboxes only |
| `linkedin`, `twitter`, `facebook`, `instagram`, `youtube`, `tiktok`, `github`, `pinterest`, `socialLinks` | `https://www.linkedin.com/company/stripe` | Links the company publishes on its own website |
| `cms`, `websiteBuilder`, `ecommerce`, `cdn`, `hosting`, `webServer` | `WordPress`, `Shopify`, `Cloudflare` | Homepage HTML and headers |
| `analytics`, `tagManager`, `advertising`, `marketing`, `liveChat`, `payments`, `consent`, `abTesting`, `framework`, `programmingLanguage`, `technologies` | `["Segment"]`, `["HubSpot"]`, `["Intercom"]` | Homepage HTML, scripts and cookies (about 120 signatures) |
| `emailProvider`, `mxHosts`, `saasTools` | `Google Workspace`, `["Atlassian", "Notion", "Zoom"]` | Public DNS: MX records, and TXT verification and SPF records |
| `trancoRank`, `popularityTier`, `trancoListDate` | `230`, `Top 1K`, `2026-12-16` | Tranco top 1M list of the day |
| `wikidataId`, `wikidataUrl`, `wikipediaUrl`, `headquarters` | `Q7624104` | Wikidata |
| `language`, `vatId`, `contactPageUrl`, `aboutPageUrl`, `legalNoticeUrl`, `pagesVisited`, `websiteError` | `en-US` | Website |

The **Overview**, **Firmographics** and **Technology** tables in the Console show the most useful columns; the JSON has everything.

### How to use it

1. Paste the companies, one per line: `stripe.com`, `https://www.otto.de` or `info@lemonade.com` all work. Subdomains are reduced to the company domain for Wikidata and Tranco (`shop.example.com` → `example.com`).
2. Keep the defaults (homepage plus 2 more pages, all data sources on), or switch off what you do not need.
3. Run it and export to CSV, Excel or JSON, or call it from the API, Make, Zapier, n8n or Clay.

Example input:

```json
{
    "domains": ["stripe.com", "lemonade.com", "allbirds.com", "info@otto.de"],
    "maxPagesPerSite": 3,
    "includeWikidata": true,
    "includeTechStack": true,
    "includeDns": true,
    "includePopularity": true
}
```

### Pricing

**$3 per 1,000 companies** ($0.003 each), whatever the number of pages and sources used. A domain is charged only when a row is returned: websites that cannot be read **and** are unknown to Wikidata are listed in the `FAILED` record and are **free**. Set a maximum cost per run and the Actor stops cleanly when it is reached.

Compared with other enrichment Actors, you get website, socials, tech, email provider, popularity and open firmographics in **one row**, at a lower price than LinkedIn-based tools, and without the risk of a source that forbids scraping.

### How it works and limits

- **Website**: plain HTTP requests, no browser and no proxies. The homepage, then the contact, legal notice and about pages it links to (robots.txt respected). Sites behind bot protection (403, captcha pages) are not bypassed: you still get a row if Wikidata knows the company, with `websiteError` set. Pages that show content only with JavaScript give little website data.
- **Wikidata** has facts for most medium and large companies and many startups (in our test, 27 of 30 well-known companies). Small local businesses are often missing: their row still has the website data, DNS and rank. Wikidata is edited by volunteers, so numbers such as employees can be a few years old; `employeesDate` says when.
- **Country**: the headquarters country from Wikidata comes first, because the address on a website can be a local office. `countrySource` tells you which source was used.
- **Technologies** are detected from the homepage with our own list of the tools that matter for sales and marketing. For a full list from 7,700+ fingerprints with versions, use our [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector).
- **Traffic rank** comes from the Tranco list (top 1 million registrable domains). Domains outside it show `Not in top 1M`.
- Speed: 50 companies took about 100 seconds on Apify with the default 1 GB memory. The platform cost is about $0.0001 per company, so the price is mostly for the data, not the compute.

### FAQ

**Is this a Clearbit, Apollo or ZoomInfo alternative?** For company-level data, yes: name, logo, description, industry, size, location, socials, tech and email provider from a domain, pay per use. It does not sell contact data about people (names, titles, personal emails).

**Does it scrape LinkedIn?** No. The `linkedin` field is the company page that the company itself links on its website. LinkedIn's terms forbid scraping, so we do not read LinkedIn.

**Why is the number of employees empty?** It comes from Wikidata, which has it for larger companies only. Use `popularityTier` and `technologies` as size signals for small companies.

**Can I pass email addresses?** Yes. `jane@acme.com` is read as `acme.com`. The email itself is not stored or returned.

**Is it legal?** It reads public web pages, public DNS records and open data (Wikidata CC0, Tranco with attribution), follows robots.txt and returns company-level data only. How you use the data (for example for outreach) must follow the laws that apply to you, such as GDPR, CAN-SPAM or CASL.

### Related Actors

- [Website Contact and Social Links Finder](https://apify.com/pampa-data/contact-social-links-finder): only emails, phones and social profiles, reading up to 10 pages per site, at $2 per 1,000.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): the full technology list of each website, with versions.
- [Favicon and Logo Extractor](https://apify.com/pampa-data/favicon-logo-extractor): every icon and logo with real image sizes, brand colors and downloads.
- [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank): Tranco rank with 30-day history and trend.
- [Domain Authority Checker](https://apify.com/pampa-data/domain-authority-checker): an open 0-100 authority score and referring domains for the same list.
- [Shopify Store Analyzer](https://apify.com/pampa-data/shopify-store-analyzer): products, prices, apps and theme of the Shopify stores in your list.
- [Company Jobs Scraper](https://apify.com/pampa-data/company-jobs-scraper): open jobs of the same companies, a strong buying signal.

Data: Wikidata (CC0), Tranco list (Le Pochat et al., NDSS 2019, tranco-list.eu), and the companies' own public websites.
