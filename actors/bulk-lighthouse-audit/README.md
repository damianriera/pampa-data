## Bulk Lighthouse Audit: Core Web Vitals and PageSpeed for Many URLs

**Run Google Lighthouse on hundreds of pages at once** and get the PageSpeed scores, Core Web Vitals and the top fixes for each one, in a table you can export. Pay **$12 per 1,000 audits**, with no PageSpeed Insights API quota to fight.

Paste a list of URLs, pick mobile, desktop or both, and get one row per page with its **performance, accessibility, best practices and SEO scores (0 to 100)**, **LCP, CLS, TBT, FCP and Speed Index**, page weight and request count, the **top performance issues with estimated savings**, the failed accessibility, best-practice and SEO checks, and a link to **Lighthouse's own full HTML report**.

Add your own free Google API key and each row also gets **real-user Core Web Vitals** (LCP, INP and CLS at the 75th percentile from the Chrome UX Report) and whether the page **passes Core Web Vitals**.

Use it to:

- **audit a whole site** (or a client's site) for speed and accessibility before a redesign, a migration or a proposal,
- **monitor key pages** on a schedule and catch a slow release the day it ships,
- **compare competitors**: who is fastest on mobile, who fails Core Web Vitals,
- **find the biggest wins**: unused JavaScript, images, caching and render-blocking resources ranked by savings,
- **feed dashboards** in Google Sheets, Looker Studio or your own database.

### What data you get

One row per URL and device:

| Field | Example | Meaning |
| --- | --- | --- |
| `url`, `finalUrl`, `device`, `statusCode` | `https://www.bbc.com/`, `mobile`, `200` | Page audited and where it ended up |
| `performanceScore`, `accessibilityScore`, `bestPracticesScore`, `seoScore` | `39`, `95`, `73`, `100` | Lighthouse scores, 0 to 100 (same scale as PageSpeed Insights) |
| `largestContentfulPaintMs` | `6781` | LCP, Core Web Vital (good under 2,500 ms) |
| `cumulativeLayoutShift` | `0.049` | CLS, Core Web Vital (good under 0.1) |
| `totalBlockingTimeMs` | `6220` | TBT, the lab stand-in for INP (good under 200 ms) |
| `firstContentfulPaintMs`, `speedIndexMs`, `timeToInteractiveMs` | `1572`, `7213`, `26229` | Other lab metrics |
| `serverResponseTimeMs` | `52` | Time to first byte of the page |
| `mainThreadWorkMs`, `javascriptExecutionMs` | `13775`, `9608` | CPU time spent on the page |
| `pageWeightKb`, `requestCount` | `3418`, `182` | Total download size and number of requests |
| `topIssues` | `[{ "title": "Reduce unused JavaScript", "displayValue": "Est savings of 627 KiB", "savingsMs": 0, "savingsKb": 627 }]` | Failed performance insights, biggest load-time savings first, then download size |
| `accessibilityIssues`, `bestPracticesIssues`, `seoIssues` | `["Buttons do not have an accessible name"]` | Failed checks in each category |
| `reportUrl` | link | Full Lighthouse HTML report, as in Chrome DevTools |
| `jsonReportUrl` | link | Full Lighthouse JSON (optional) |
| `fieldData` | `{ "scope": "origin", "lcpP75Ms": 2781, "inpP75Ms": 196, "clsP75": 0.04, "passesCoreWebVitals": false }` | Real Chrome users, last 28 days (needs your Google API key) |
| `warnings`, `lighthouseVersion`, `throttling`, `benchmarkIndex`, `auditedAt`, `auditTimeMs` | `13.7.0`, `simulate` | How the audit ran |

The Output tab has two tables: **Scores and Core Web Vitals**, and **Issues to fix**.

### How to use it

1. Paste the pages in **URLs to audit** (`example.com` works too).
2. Pick **Mobile**, **Desktop** or both. Mobile matches the mobile tab of PageSpeed Insights.
3. Optionally add your Google API key for real-user data (see below).
4. Run it and export to JSON, CSV or Excel, or call it from the API, Make, Zapier or n8n. Schedule it to track your pages every day or week.

Example input:

```json
{
    "urls": ["https://example.com", "https://www.wikipedia.org", "https://www.bbc.com"],
    "devices": ["mobile", "desktop"],
    "categories": ["performance", "accessibility", "best-practices", "seo"],
    "topIssues": 5,
    "saveHtmlReport": true
}
```

#### Real-user data (Chrome UX Report)

Lighthouse measures a lab load. Google ranks with **field data**: what real Chrome users experienced over the last 28 days. To get it in every row:

1. In the [Google Cloud console](https://console.cloud.google.com/apis/library/chromeuxreport.googleapis.com), enable the **Chrome UX Report API** (free) and create an API key.
2. Paste the key in **Google API key**. It is stored as a secret input.

The Actor asks for the page first and falls back to the whole site (`scope: "origin"`) when the page has too few visitors. Sites with very little traffic have no field data (`fieldData: null`).

### Pricing

You pay per completed audit: **$12 per 1,000 audits** ($0.012 per URL and device). One URL on mobile and desktop is two audits. The HTML report, the issue lists and the field data are included.

Pages that answer an HTTP error (404, 403, 500), hosts that cannot be reached, and pages that do not load before the timeout are listed in the `FAILED` record and **not charged**. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

### How it works and limits

- Runs the open-source [Google Lighthouse](https://github.com/GoogleChrome/lighthouse) 13 (Apache-2.0) in headless Chrome on Apify, with the same defaults as PageSpeed Insights: simulated slow 4G and 4x CPU slowdown on a Moto G Power for mobile, Lighthouse's desktop preset for desktop.
- Lab scores move a few points between runs on any machine (PageSpeed Insights too). For trends, compare the same page over several runs, and use field data for what Google ranks on.
- One audit at a time per 4 GB of memory (one CPU core), so audits do not slow each other down. A typical page takes 5 to 40 seconds; heavy app-like homepages up to 3 minutes.
- Up to 2,000 URLs per run. Pages that need a login cannot be audited.
- Sites that block automated browsers answer with an error page and are reported as failed, not charged. We do not try to get around a site's blocking. Audit your own and your clients' sites freely.

### FAQ

**Is it the same as PageSpeed Insights?** It runs the same Lighthouse engine with the same settings, so the lab scores and metrics are comparable, with the usual small run-to-run variation. PageSpeed Insights limits how many URLs you can test through its API; this Actor has no quota, and adds the HTML report and issue lists to every row.

**Do I need a Google API key?** No. Without a key you get the full Lighthouse audit. The key only adds real-user field data from the Chrome UX Report.

**Why is my mobile score lower than desktop?** Mobile simulates a mid-range phone on a slow 4G connection, as Google does. Most sites score 20 to 40 points lower on mobile.

**Can I audit a whole website?** Give the list of URLs. To get every page of a site, run our [SEO On-Page Audit](https://apify.com/pampa-data/seo-on-page-audit) on the sitemap first and pass its `url` column here.

**How do I get alerted when a page gets slow?** Schedule the Actor and send the results to Slack, e-mail, Google Sheets or a webhook with Apify integrations, Make, Zapier or n8n. Filter on `performanceScore` below your threshold or `largestContentfulPaintMs` above 2,500.

### Related Actors

- [SEO On-Page Audit and Meta Tag Checker](https://apify.com/pampa-data/seo-on-page-audit): titles, meta descriptions, canonicals, noindex, headings and structured data for a list of URLs or a whole sitemap.
- [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator): screenshots of the pages you audit, desktop and phone.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): the CMS, frameworks, analytics and CDN behind a slow or fast site.
- [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank): Tranco rank of the same websites, to see how big a site or competitor is.
- [Image Converter and Resizer](https://apify.com/pampa-data/image-converter): convert heavy images to WebP or AVIF when "Improve image delivery" tops your issue list.
