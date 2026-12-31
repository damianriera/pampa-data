# Actor backlog

The Builder routine takes the first item under **Approved** that has no open PR, builds it, and moves it to **Built**.
The Niche Scout routine adds scored ideas under **Proposed** every Monday and Thursday. To approve one, move it under **Approved**
(edit this file on GitHub or tell Claude in the project chat).

Rules for every idea: public data only, no logins, no personal data, no bypassing a site's bot blocking or terms.

## Approved

_Approved by Damián on 2026-11-16 (ideas 3 to 6 from the 2026-11-12 Scout, 8 and 9 from the 2026-11-16 Scout), in build order.
Idea 8 (SEO On-Page Audit) was built on 2026-11-23 and idea 9 (RSS and Atom Feed Reader) on 2026-11-24. Ideas 3 (Remote Jobs Aggregator, 2026-11-17) and 4 (Substack Newsletter Posts Scraper, 2026-11-18) were rejected by
the Builder; see **Rejected**._

_Approved by Damián on 2026-11-22 (ideas 13 to 15 from the 2026-11-19 Scout), built after 8 and 9 in this order.
Idea 13 (PDF Text and Metadata Extractor) was built on 2026-11-25, idea 14 (Image Converter and Resizer) on 2026-11-26 and idea 15 (Website Favicon and Logo Extractor) on 2026-11-27; see **Built**._

_Approved by Damián on 2026-11-25 (ideas 18 to 20 from the 2026-11-23 Scout), built after 13 to 15 in this order.
Idea 18 (Website Screenshot Generator) was built on 2026-11-30, idea 19 (Image OCR Text Extractor) on 2026-12-01 and idea 20
(Bulk File Downloader) on 2026-12-02; see **Built**._

_Approved by Damián on 2026-11-26 (ideas 23 and 24 from the 2026-11-26 Scout), built after 18 to 20 in this order.
Idea 23 (Website Contact and Social Links Finder) was built on 2026-12-03 and idea 24 (Bulk Lighthouse and Core Web Vitals Audit) on 2026-12-04; see **Built**._

_Approved by Damián on 2026-12-02 (ideas 28 to 30 from the 2026-11-30 Scout), built after 23 and 24 in this order.
Idea 28 (ATS Jobs Search) was built on 2026-12-07, idea 29 (Website to Markdown Crawler) on 2026-12-08 and idea 30 (Google Play Apps Scraper) on 2026-12-09; see **Built**. Idea 29 covers idea 22 (Article Text Extractor)._


_Approved by Damián on 2026-12-09 (ideas 38 and 39 from the 2026-12-07 Scout), built after 28 to 30 in this order.
Idea 38 needs a free Google Cloud API key (PageSpeed Insights and CrUX APIs) from Damián before it can run live._

### 38. PageSpeed Insights and Core Web Vitals Bulk Checker (official Google API)
- What: for a list of URLs, the Google PageSpeed Insights result for mobile and/or desktop: Lighthouse performance, SEO,
  accessibility and best-practices scores, lab metrics (LCP, CLS, TBT, FCP, Speed Index), the top opportunities with
  estimated savings, and the real-user Core Web Vitals from the Chrome UX Report (field LCP, INP, CLS, pass or fail,
  for the URL and for the whole origin). One row per URL and device. Schedulable to track scores over time.
- Why next to idea 24: our Bulk Lighthouse Audit runs Chrome on Apify ($0.015 per audit, ~$0.010 cost). Google runs
  this one on its own servers, so it is about 10 times cheaper, faster, and adds real-user field data. The two READMEs
  link to each other (local runs for pages Google cannot reach, PSI for bulk).
- Scores: demand 3, competition 4, access 4, legal 4, cost 5.
- Main competitor: josh99smith/pagespeed-insights-audit, 179 users, no reviews, $0.004 per page, last updated
  2026-09-24. neverempty 44 users ($0.03), nerolabs 39 ($0.005), rod_analytics 39 ($0.0015), all without reviews.
- Access: official PageSpeed Insights API v5 and CrUX API. Without a key our shared quota answered 429, so Damián must
  create a free Google Cloud API key (25,000 PSI queries a day) and store it as an Actor secret; the CrUX API needs the
  same key. Each PSI call takes 10 to 30 s, so the Actor runs 10 to 20 calls in parallel at 256 MB.
- Suggested price: $0.0015 per URL and device. Expected users: 15 to 25 per month.

### 39. AI Image Upscaler (2x and 4x, CPU)
- What: for image URLs or an Apify dataset, upscale photos, product shots, logos or anime art 2x or 4x with a small
  open Real-ESRGAN model (realesr-general-x4v3, BSD-3 licence) through ONNX Runtime, with optional denoise, output as
  PNG, JPEG or WebP to the key-value store with a public link. One row per image with input and output size and the link.
  Fits our image family (Image Converter, Image OCR, Bulk File Downloader) and reuses their download and output code.
- Scores: demand 3, competition 4, access 5, legal 5, cost 2.
- Main competitor: danitn11/pisa-sr-image-upscaler, 313 users, no reviews, $0.02 per image. sherwood (11 users, $0.012)
  and kantolabs (9 users, $0.01) are far behind.
- Access: user-supplied images only, no scraping. Cost is the risk: on Apify, 4 GB gives 1 CPU, and a 512 px image at 4x
  should take roughly 5 to 15 s, about $0.002 to $0.005. The Builder must measure this first and cap input size (for
  example 1.5 MP in, 4x out); if the cost is above 30% of the price, stop and record it under **Rejected**.
- Suggested price: $0.01 per image up to 1 MP input, $0.02 above. Expected users: 10 to 20 per month.

_Approved by Damián on 2026-12-09 (ideas 33 to 35 from the 2026-12-03 Scout), built after 38 and 39 in this order.
Idea 33 (Domain Authority Checker) was built on 2026-12-11 while idea 38 waits for the Google API key and idea 39 waits for PR #49; see **Built**._

### 34. Shopify Store Analyzer (store level, from a list of domains)
- What: for a list of store URLs or domains, check whether each one runs Shopify and return store-level data from the
  store's public `meta.json`, `products.json` and home page: store name, description, city, region and country,
  currency, ships-to countries, myshopify domain, product count, vendors and product types, price range and median,
  products added in the last 30 days (a store activity signal), newest and oldest product dates, theme name, detected
  apps (reusing our Tech Stack Detector rules) and social links. No people's names, emails or phone numbers. Different
  from idea 2, which exports every product: this gives one row per store for competitor research and lead lists.
- Scores: demand 3, competition 4, access 5, legal 4, cost 5.
- Main competitor: apivault_labs/shopify-store-analyzer, 58 users, 5.0 (2 reviews), $0.013 per store. Store lead
  lists are bigger: pnda/shopify-woocommerce-stores 209 users ($0.005 + $0.005 start), clearpath/shopify-store-leads
  202 users, 4.39 ($0.006), insanedev/shopify-store-list 160 users ($0.0055 per lead); all three sell emails and phones,
  which we leave out.
- Access: `allbirds.com/meta.json` and `colourpop.com/meta.json` returned 200 with name, country, currency and
  ships-to list; `products.json` returned 200; robots.txt on Shopify stores allows these paths (it only blocks cart,
  checkout, account and admin). Some stores turn `meta.json` off (gymshark.com gave 404); we then fall back to the home
  page and `products.json`.
- Suggested price: $0.002 per store, non-Shopify sites reported but not charged. Expected users: 10 to 20 per month.

### 35. App Store Top Charts Tracker
- What: Apple App Store top charts by country, category and chart type (top free, top paid, top grossing; iPhone and
  iPad), up to 200 ranks, with rank, app ID, name, developer, category, price, release date and icon, plus optional
  rating and rating count from the iTunes lookup API we already use. Schedulable daily so users can chart rank moves;
  the README shows how to diff two runs. A sibling of our Apple App Store Scraper and of idea 32 (keyword ranks).
- Scores: demand 3, competition 4, access 5, legal 5, cost 5.
- Main competitor: charts are a side mode inside all-in-one Actors: wulfcare/app-store-scraper, 225 users, no reviews,
  $0.0002 per chart row; automation-lab/apple-app-store-scraper 254 users, 5.0 (1 review), $0.00345 per app + $0.005
  start; sourabhbgp/apple-app-store-scraper 54 users, $0.002 per row. No Actor is built only for charts.
- Access: Apple's official feeds answered 200 to plain requests: `rss.marketingtools.apple.com/api/v2/us/apps/top-free`
  and the older `itunes.apple.com/us/rss/topgrossingapplications/limit=.../genre=6014/json` (adds grossing, iPad and
  category filters). These feeds are published by Apple for marketing use and carry no personal data.
- Suggested price: $0.0003 per chart row ($0.03 for a top 100). Expected users: 10 to 20 per month.

_Approved by Damián on 2026-12-14 (ideas 43 and 44 from the 2026-12-10 Scout), built after 33 to 35 in this order.
Ideas 45 to 47 stay in **Proposed**._

### 43. Website Traffic Rank Checker (Chrome CrUX and Tranco, open data)
- What: for a list of domains, return the Chrome UX Report popularity bucket (top 1K, 10K, 100K or 1M origins,
  global), its month-by-month history, the Tranco rank we already use in Actor 2, the rank trend, and an "estimated
  monthly visits" range derived from the bucket (clearly labelled as an estimate). Optional per-country buckets (top 1K
  to 1M in each country) from the public CrUX BigQuery country table, refreshed monthly into a shared index like the ATS
  one. Title and README aimed at people who search "website traffic checker" and "Similarweb alternative".
- Scores: demand 4, competition 3, access 4, legal 5, cost 5.
- Main competitor: the Similarweb scrapers, about 4,000 users together: tri_angle/fast-similarweb-scraper 1,447 users,
  5.0 (6 reviews), $0.002; tri_angle/similarweb-scraper 731, 4.6 (9), $0.013; trakk/similarweb-scraper 445, $0.0005;
  radeance/similarweb-scraper 216, 3.4 (10), $0.008. They depend on data.similarweb.com, which answers 403 to automated
  requests and whose terms forbid it (our 2026-11-10 rejection), so they break and can be shut down. Ours is legal and
  stable, but gives ranks, not exact visits.
- Access: the CrUX global top 1 million is mirrored monthly at raw.githubusercontent.com/zakird/crux-top-lists (200,
  8.8 MB gzip, tested 2026-12-10); Google publishes CrUX data under CC BY 4.0 (attribution in the README). Country lists
  need one BigQuery query a month (free tier) with the Google Cloud project Damián creates for idea 38.
- Suggested price: $0.001 per domain. Expected users: 15 to 30 per month.

### 44. Company Enrichment by Domain (public website, no LinkedIn)
- What: for a list of company domains, return one clean row per company from its own public website and open data:
  company name (JSON-LD Organization, og:site_name, title), description, logo and favicon, company-level emails and
  phones, address and country (JSON-LD, imprint, ccTLD), language, social links (LinkedIn company page URL, X,
  Facebook, Instagram, YouTube, GitHub), tech stack summary, Tranco and CrUX popularity, and for larger companies
  Wikidata facts (founded, headquarters, industry, employees, stock ticker, parent). Reuses the code of Actors 5, 11
  and 15. Personal names and personal emails are left out, as in Actor 15.
- Scores: demand 3, competition 4, access 5, legal 5, cost 5.
- Main competitor: bestscrapers/linkedin-company-by-domain, 435 users, no reviews, $0.008, not updated since
  2026-05-14 (it reads LinkedIn, whose terms forbid scraping). foxlabs/company-enrichment 79 users, 5.0 (1 review),
  $0.001; b2bsearch/domain-to-company 54 users, $0.0065. None returns website, socials, tech and open-data facts in
  one row.
- Access: plain GETs on the company's home page and a few linked pages (same as Actors 5, 11 and 15); Wikidata SPARQL
  answered 200 for Stripe's official website (P856) on 2026-12-10. Wikidata is CC0.
- Suggested price: $0.003 per domain. Expected users: 10 to 20 per month.

_Approved by Damián on 2026-12-15 (ideas 48 and 49 from the 2026-12-14 Scout), built after 43 and 44 in this order._

### 48. Video Frame Extractor (keyframes, scenes, every N seconds, contact sheet)
- What: for a list of direct video file links (MP4, MOV, WebM, MKV, M3U8) or a dataset column of them, return frames
  as JPEG, PNG or WebP image links in the key-value store, chosen by mode: every N seconds, exact timestamps, keyframes
  only, scene changes, or N evenly spaced thumbnails, plus an optional contact sheet (grid image) and video metadata
  (duration, resolution, codec, fps). One dataset row per frame with timestamp and image URL, ready for AI vision
  models. FFmpeg in the Docker image, frames by seeking (`-ss` before `-i`) so only scene mode decodes the whole video.
  No YouTube, TikTok or Instagram links (their terms forbid downloading); the README points users to their own files,
  storage links and Actor datasets.
- Scores: demand 4, competition 3, access 5, legal 4, cost 4.
- Main competitor: kantolabs/video-frame-extractor, 380 users, no reviews, $0.002 per frame plus $0.005 per platform
  video, created 2026-09-22 and growing fast. seemuapps/video-frame-extractor 76 users ($0.002), apimy 36 users
  ($0.0015), automation-lab 18 users ($0.006). Our 2026-11-30 Scout dropped this niche for CPU cost; measured today
  on a 2-minute 720p H.264 video: keyframes 0.4 s, 24 frames by seeking 8 CPU seconds, scene detection 10 CPU seconds
  (full decode), so cost is fine when scene mode is charged per video minute. Most of the leader's demand may come
  from platform links we will not support, so expect fewer users than the leader.
- Access: direct file links, plain GET with size limits. Needs 1 GB memory rather than 256 MB.
- Suggested price: $0.0015 per frame, plus $0.003 per started video minute in scene-change mode. Cost about $0.00015
  per frame. Expected users: 8 to 20 per month.

### 49. US New Business Registrations and Company Search (official state open data)
- What: search or monitor companies registered with US Secretaries of State, by state, name, entity type, status,
  city or ZIP, and a "registered since" date for daily new-business lead lists. Returns entity ID, name, type, status,
  formation date, jurisdiction, principal and mailing address, county and the source link. Sources are the states'
  official Socrata open data APIs: New York (n9v6-gdp6, filings up to 2026-12-12 on the test day), Colorado
  (4ykn-tg5h), Oregon (tckn-sxa6), Connecticut (n7gp-d28j) and Texas franchise tax permit holders (9cir-efmm); more
  states and Florida's public Sunbiz data files can be added later. Company level only: names of registered agents
  and officers who are private people are left out. Pairs with ideas 44 and 45 and Actor 15 for enrichment.
- Scores: demand 4, competition 3, access 5, legal 4, cost 5.
- Main competitor: clearpath/us-business-entity-search, 145 users, no reviews, $0.002 to $0.005 per record plus
  $0.005 per search and $0.005 per start (it scrapes all 50 state sites and returns officers). Others:
  shelvick/business-entity-lien-search 71 users ($0.005), pink_comic/us-business-entity-search 41 users ($0.002),
  lergassy/us-business-filings 40 users ($0.004 per new-business lead), whetstonetools 23, solidcode/sunbiz-scraper
  22 users ($0.0084).
- Access: all five endpoints answered plain requests with JSON (200) on 2026-12-14; Socrata allows paging and date
  filters, and an optional free app token raises rate limits.
- Suggested price: $0.001 per company. Expected users: 8 to 15 per month.

## Proposed

_Niche Scout 2026-12-31. Numbered 73 to 77, after the 2026-12-28 batch (68 to 72). Competitor numbers are 30-day users
from the Apify Store API on 2026-12-31 (the top 8,000 Actors by popularity, plus about 90 keyword searches). Ranked by
expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result.
The **Approved** list is now empty except idea 38 (which still waits for a Google API key), so the Builder has nothing
to build until Damián approves something. Twenty ideas from the last five batches (53 to 72) are still waiting. The
open niches left on the Store are mostly blocked (portals, marketplaces, Google) or forbidden by terms, so this batch
is three cheap upgrades of Actors that are already public (they reuse existing Store pages, which is what our
visibility needs), one AI idea that needs no new account, and one official-API idea. Demand changes worth knowing:
kantolabs/video-frame-extractor grew from 380 to 582 users (our Video Frame Extractor, PR #61, is built but not
published), petersutarik/aso-keyword-intel has 213 users at $0.002 per row (idea 32, App Store Keyword Rank Tracker),
hyperbach/ai-search-answers has 1,120 (idea 63), automationnation's Google Trends Actor with trending searches 1,577
(idea 64), bulk HTTP request runners about 490 in total (idea 21) and phone validators about 400 (idea 46). Also
checked and dropped: Openverse and Wikimedia Commons image search (Openverse terms forbid scraping its catalog and may
charge commercial users; the anonymous API throttles shared IPs), Adobe Stock (still 403, about 2,000 users), Gumroad
(terms forbid scrapers), Shopify product reviews through Judge.me, Yotpo or Okendo (reviewer names, and the review
widgets need each shop's key), Pinterest Trends (Pinterest terms), USPTO trademark bulk data (moved to an API that
needs a key, under 100 users), vector database loaders (Pinecone and Qdrant, under 15 users), 17TRACK and carrier
tracking, sports odds, Google Images and Google Lens, and username OSINT checkers (they profile people)._

### 73. Website Screenshot Generator: low-cost fast mode (upgrade of our public Actor)
- What: a new "fast" mode in `actors/website-screenshot-generator` for the most common job, one viewport screenshot
  (PNG, JPEG or WebP) per URL: one browser with several tabs at once, images and fonts loaded but video, ads and
  trackers blocked, no full-page scrolling, 1 GB memory instead of 2 GB, and a short wait. Full page, mobile, element,
  PDF and the cookie banner remover stay in the normal mode at today's price. Also accept raw HTML input ("HTML to
  image"), which moonweil and cheapapi both offer.
- Scores: demand 5, competition 2, access 5, legal 5, cost 2.
- Main competitors: apify/screenshot-url 10,013 users (free, 3.9 stars, 20 reviews), cheapapi/website-screenshot-api
  557 (+205 in 7 days, 5.0 stars, 1 review, $0.00089 per screenshot, updated 2026-12-24), moonweil/url-screenshot-api
  118 ($0.004 plus $0.001 per run), i-scraper/website-screenshot 60 ($0.006). Our Actor charges $0.003 and costs about
  $0.0016 per screenshot, so it cannot win on price today.
- Access: no new source; the Actor already works on the sites people screenshot.
- Cost note: the Builder must measure first. The mode is only worth shipping if a viewport shot costs under about
  $0.0004 at 1 GB (several tabs per browser, no scroll). If it does not, reject the idea.
- Suggested price: $0.0012 per fast screenshot (undercuts moonweil and i-scraper, close to cheapapi with more
  options), keep $0.003 for full page, mobile and PDF. Expected users: 10 to 20 per month.

### 74. Bulk AI Prompt Runner for datasets (any model through Apify's OpenRouter, no API keys; replaces idea 56)
- What: same Actor as idea 56 (run one prompt template on every row of a dataset, CSV or list of texts, with
  `{{field}}` placeholders, and get the answer as text or as JSON fields you name), but every model is called through
  Apify's OpenRouter proxy with the running user's `APIFY_TOKEN`, so nobody needs their own OpenAI or Anthropic key.
  Use cases: classify leads or companies by industry, tag and summarise reviews, write product descriptions, translate
  rows, clean and normalise names and addresses, score jobs. Options: model picker (cheap default), JSON schema
  output with validation and one retry, temperature, max tokens, concurrency, and "skip rows already done" for reruns.
- Scores: demand 3, competition 4, access 3, legal 5, cost 5.
- Main competitors: fayoussef/bulk-llm-runner 97 users (5.0 stars, 2 reviews, $0.002 per row plus model cost, updated
  2026-12-25), saliga/bulk-llm-runner 8 ($0.001), rod_analytics/bulk-llm-runner 3 ($0.003). apify/openrouter itself
  has 3,574 users, which shows how many Apify users already pay for models inside Apify.
- Access: same proxy and the same checks as ideas 58, 63 and 68 (it answered 403 "Monthly usage hard limit exceeded"
  until the FREE plan resets on 2027-01-02). The Builder verifies after that date that a run by another user is billed
  to that user, then tests 20 rows with a cheap model.
- Suggested price: $0.001 per row (our fee; model cost billed by Apify to the user, shown at the top of the README).
  Our compute cost about $0.00002 per row at 256 MB. Expected users: 8 to 15 per month.

### 75. Bulk File Downloader: "all images from web pages" mode (upgrade of our public Actor)
- What: give page URLs instead of file links and the Actor finds every image on each page (`img` `src` and `srcset`,
  `picture` sources, `og:image` and `twitter:image`, icons, CSS `background-image` in inline styles), keeps the largest
  `srcset` version, filters by minimum width, height or file size and by type (JPEG, PNG, WebP, AVIF, SVG, GIF),
  removes duplicates by SHA-256, and saves them to storage or one ZIP with a folder per page. Optional: follow links
  on the same site up to N pages (reuse the Markdown Crawler's link logic) and respect robots.txt. Output adds
  `pageUrl`, `alt`, `width` and `height` to today's fields.
- Scores: demand 3, competition 3, access 5, legal 4, cost 5.
- Main competitors: lukaskrivka/images-download-upload 579 users (free, 5.0 stars, 2 reviews; downloads images from a
  dataset, not from pages), cybermax/bulk-image-downloader 37 ($0.0008 per image plus $0.0005 per run, updated
  2026-11-24), onescales/bulk-image-downloader 54, sste/website-image-downloader 12 ($0.0002 per page plus $0.0002 per
  image). General file downloaders (chris_elder 168, automa-flow 187, rationalistic 141) do not read pages.
- Access: plain HTTP on the pages the user gives; no browser for most sites. Copyright stays with the user (README
  says so); no login pages.
- Suggested price: keep $0.001 per downloaded image (same event as files) plus $0.0003 per page read. Our cost about
  $0.00005 per image. Expected users: 5 to 10 per month.

### 76. SEO On-Page Audit: AI search (GEO and AEO) readiness checks (upgrade of our public Actor)
- What: add an "AI search readiness" section and score to `actors/seo-on-page-audit`: robots.txt rules for the main AI
  crawlers (GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended, Applebot-Extended,
  CCBot, Bytespider), `llms.txt` and `llms-full.txt` presence and size, Cloudflare or other blocks that answer AI user
  agents with 403, structured data types found (Organization, Product, FAQPage, Article, BreadcrumbList), whether the
  main text is in the HTML without JavaScript, heading and FAQ structure, author and date signals, and a short list of
  fixes. Same price event; new SEO title "SEO and AI Search (GEO) Audit".
- Scores: demand 2, competition 4, access 5, legal 5, cost 5.
- Main competitors: fayoussef/seo-geo-aeo-audit 54 users (5.0 stars, 1 review, $0.0045 per page, last updated
  2026-11-21), smart-digital/complete-seo-audit-tool 53 (5.0 stars, 4 reviews, $0.04 per page), tidytools/seo-audit-
  crawler 33 ($0.004), tidytools/ai-crawler-access-checker and locomint/ai-crawler-checker 1 each. "GEO" and "AI
  search" are rising keywords and our Actor has no users, so a new angle on the same Store page is cheap.
- Access: robots.txt, llms.txt and the page itself, which the Actor already fetches; one extra request per site
  with each AI user agent string from the documented list (no spoofing of browsers).
- Suggested price: keep $0.002 per page. Our cost stays about $0.00002 per page. Expected users: 5 to 10 per month.

### 77. UK Company Search (Companies House official API, company level only)
- What: search UK companies by name, number, SIC code, incorporation date range, status and registered postcode, or
  look up a list of company numbers, and get name, number, status, type, incorporation and dissolution dates, SIC codes
  with labels, registered office address (a business address), accounts and confirmation statement due dates,
  last accounts type, insolvency and charges flags, and the previous names. Also a "new companies" mode (incorporated
  in the last N days, by SIC code), like idea 49 for the UK. No officers, no persons with significant control and no
  personal names, so no personal data. Could later join idea 55 (European registers) as one Actor.
- Scores: demand 2, competition 3, access 3, legal 5, cost 5.
- Main competitors: pradio/companies-house 48 users (5.0 stars, 1 review, $0.0032 per profile), scrapesage/companies-
  house-scraper 44 ($0.004 per company, sells officers, last updated 2026-11-02), saliga/uk-companies-house 4 ($0.002),
  blueskyscraper/europe-company-registry-scraper 32. About 130 users in total, none with more than 1 review.
- Access: `https://api.company-information.service.gov.uk/search/companies` answers 401 without a key, as documented.
  The key is free and instant but needs a Companies House developer account, so Damián must create one (5 minutes,
  email only) and store it as an Actor secret. Limit 600 requests per 5 minutes per key; the Actor queues to stay
  under it. Companies House data is public and its developer terms allow commercial reuse.
- Suggested price: $0.002 per company. Our cost about $0.00001 per company. Expected users: 3 to 8 per month.

_Niche Scout 2026-12-28. Numbered 68 to 72, after the 2026-12-24 batch (63 to 67). Competitor numbers are 30-day users
from the Apify Store API on 2026-12-28 (the top 10,000 Actors by popularity with 7-day users, plus about 120 keyword
searches). Ranked by expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal
safety, cost per result. Fifteen ideas from the last four batches (53 to 67) still wait for approval, and our 20 public
Actors had 12 users in total in the last 30 days (5 of them on the Contact Finder, the rest Apify's own tester), so the
bottleneck is Store visibility, not the backlog. This batch therefore favours upgrades of Actors we already have (ATS
Jobs Search, Shopify Store Analyzer) and AI ideas that need no new account from Damián. Key finding: Gemini models on
OpenRouter take audio and video input (`google/gemini-3.1-flash-lite` at $0.50 per million audio tokens, about $0.001
per audio minute), so idea 59 can be built without a Groq key (idea 68 below replaces it). The Apify OpenRouter proxy
answered 403 "Monthly usage hard limit exceeded" today because the FREE plan cap is reached until 2027-01-02, so the
Builder must test every OpenRouter idea after that date. Also checked and dropped: TrustMRR startup revenue listings
(about 95 users across five Actors; trustmrr.com terms forbid scraping and copying listings at scale), Redbubble and
Skool (403 from our cloud), India GeM tenders (403), Shopee (about 1,900 users, bot protection and terms), G2 and
Capterra reviews (reviewer names), Overture Maps and OpenStreetMap places as a Google Maps alternative (five Overture
Actors exist with 1 to 4 users each), Google Scholar, Google Flights, Hotels and AI Overviews (Google blocks plain
requests), Moz and Ahrefs domain rating copies (third-party paid data; our Domain Authority Checker already serves
this, about 700 users search for it), Unsplash, Pexels and Pixabay (API terms forbid replicating the service), EU VAT,
IBAN and LEI validators (each under 5 users), Argentina CUIT and Boletin Oficial lookups (under 3 users), stock
screeners, ETF holdings and SEC insider trades (each under 30 users), AI music generation (Suno and Lyria, under 20
users) and HLS or m3u8 stream downloaders (about 50 users, many targets forbid downloads)._

### 68. Audio and Video Transcriber with Gemini (through Apify's OpenRouter, no API keys; replaces idea 59)
- What: same Actor as idea 59 (direct audio and video links, Apify key-value store or dataset links, podcast RSS feeds
  with "only new episodes", language detection, timestamps, plain text, SRT and VTT files, FFmpeg to 16 kHz mono and
  chunking of long files), but the speech model is a Gemini audio model called through Apify's OpenRouter proxy
  (`https://openrouter.apify.actor/api/v1`, the running user's `APIFY_TOKEN`), so Damián needs no Groq account.
  Options: speaker labels, translation of the transcript into another language, and a short summary with chapters.
  No YouTube, TikTok, Instagram, Spotify, Vimeo or Loom links: their terms forbid downloading media.
- Scores: demand 5, competition 3, access 3, legal 5, cost 4.
- Main competitors: memo23/video-audio-transcriber 435 users (4.0 stars, 1 review, $0.05 per minute plus $0.03 per
  run), steadyfetch/media-transcriber 404 (no reviews, $0.012 per minute), tidytools/audio-transcriber 368 (no reviews,
  $0.006 per minute, $0.015 with speakers), tidydata/audio-video-transcription 287 ($0.005), firsthand 188 ($0.005),
  invideoiq/video-transcriber 128 (4.6 stars, 23 reviews, $0.035 per 10 minutes), kaz_kakyo 47, spokentext 64.
  About 1,900 users in total, up from about 1,500 on 2026-12-21; almost none have reviews.
- Access: OpenRouter's public model list on 2026-12-28 shows audio input for `google/gemini-3.1-flash-lite` ($0.50 per
  million audio tokens), `google/gemini-2.5-flash-lite` ($0.30) and `google/gemini-3.7-flash` ($0.75). At 32 audio
  tokens per second that is about $0.0006 to $0.0015 per minute plus about $0.0003 of text output, billed to the
  running user through Apify. Builder checks after 2027-01-02: that the proxy accepts `input_audio` content, that a run
  by another user is billed to that user (same check as ideas 58 and 63), and word accuracy on 3 test files against
  Whisper. If the proxy refuses audio, fall back to idea 59 (Groq key).
- Suggested price: $0.003 per started audio minute (our fee) plus the model cost, stated at the top of the README
  (about $0.004 per minute in total, under tidytools, tidydata and steadyfetch); $0.002 per minute for translation or
  summary. Our cost about $0.0002 per minute of compute at 1 GB. Expected users: 15 to 30 per month.

### 69. ATS Jobs Search: add Personio, Teamtailor, Breezy HR and Rippling (upgrade of Damián's priority Actor)
- What: extend the shared ATS jobs index (`actors/ats-jobs-search`, today Greenhouse, Lever, Ashby and Workable) and
  the Company Jobs Scraper with four more applicant tracking systems that publish public job feeds: Personio (strong in
  Germany, Austria, Spain and the Netherlands), Teamtailor (Nordics, UK, France), Breezy HR (US small businesses) and
  Rippling (US). Same output schema, alerts, seniority and salary fields; new filter "ATS". More European jobs is the
  gap: the index today is mostly US tech.
- Scores: demand 5, competition 2, access 4, legal 4, cost 3.
- Main competitors: fantastic-jobs/career-site-job-listing-api 1,646 users (4.1 stars, 14 reviews, $0.012 per job),
  jobo.world/ats-jobs-api 516 (4.6, $0.004), yugenox/ats-jobs-search 276, factpipe/ats-jobs-feed 265 ($0.007 per job,
  covers Teamtailor), fantastic-jobs feed 254, hirebase 195, jtpalms/ats-jobs-index 162 ($0.003, covers Breezy and
  Teamtailor), openclawai 81. About 3,400 users in total; single-ATS Personio Actors have under 20 users, so the value
  is in one index, not in separate Actors.
- Access: `https://{company}.jobs.personio.de/xml` answers 200 with an XML feed (Personio's own job multiposting feed;
  robots.txt allows all). `https://{company}.teamtailor.com/jobs.rss` answers 200 and teamtailor.com robots.txt says
  all public pages may be crawled. `https://{company}.breezy.hr/json` answers 200 with JSON (robots.txt allows all
  except AhrefsBot). Rippling's public job board API `https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs`
  answers 200 with JSON; the ats.rippling.com pages sit behind Cloudflare and must not be used. Company slugs come from
  the same discovery as today (Common Crawl and public lists). No personal data: recruiter names are dropped.
- Cost note: the daily index refresh costs about $2.1 per month today; four sources may roughly double it, which
  matters while the account is on the FREE plan ($5 per month cap). Builder should refresh the new sources weekly
  until revenue covers a daily refresh.
- Suggested price: keep $0.0015 per job (ATS Jobs Search). Expected users: 10 to 20 per month for the upgraded Actor.

### 70. Shopify Store Analyzer: product and variant export mode (upgrade before publishing; supersedes idea 2)
- What: add a "products" output mode to the private Shopify Store Analyzer (Actor 21): one row per product or per
  variant with title, vendor, type, tags, price, compare-at price, discount percent, availability, SKU, images, created
  and updated dates, plus "only changed since last run" for price monitoring. Store-level rows stay as today. This
  covers idea 2 (Shopify Store Products Scraper, proposed 2026-11-10 and never approved) inside an Actor we already own.
- Scores: demand 3, competition 3, access 5, legal 4, cost 5.
- Main competitors: trovevault/shopify-products-scraper 194 users (5.0 stars, 9 reviews, $0.0009 per product plus
  $0.001 per run), autofacts/shopify 178 (4.2 stars, 6 reviews, $0.001 per product), clearpath 46 ($0.0025),
  usefulapi 31, bovi 17. About 470 users, up from about 240 on 2026-11-10.
- Access: `/products.json` answers 200 to a plain request (tested on allbirds.com today); the Analyzer already reads
  it. Legal: public catalogue data, no customer data.
- Suggested price: $0.0005 per product row (cheapest of the leaders) and $0.0002 per unchanged product in monitor
  mode. Cost about $0.000003 per product. Expected users: 8 to 15 per month.

### 71. AI Video Generator: text or image to short video (Gemini Omni through Apify's OpenRouter, no API keys)
- What: give prompts (and optional start images) and get short MP4 clips saved to the key-value store with public
  links, in bulk from a list or a dataset, with aspect ratio, duration and seed options. Same pattern as idea 58 (image
  generator): Apify's OpenRouter proxy, the user pays the model cost through Apify, we charge a small fee per clip.
- Scores: demand 3, competition 4, access 2, legal 4, cost 3.
- Main competitors: danitn11/minimax-h3-video-generator 230 users (no reviews, $0.04 to $0.06 per second of video, 128
  users in the last 7 days), danitn11/wan22-lightning-image-to-video 93 ($0.02 per second), pnda/ai-video-generator 40
  (5.0, 5 reviews, $0.075 to $0.40 per second), pnda/wan-video-generator 38. About 400 users and growing fast.
- Access: OpenRouter lists `google/gemini-omni-1.2-flash` and `1.1-flash` with video output ($1.50 per million input
  and $9 per million output tokens). Unknown until tested: tokens per second of video, the output format, and whether
  Apify's proxy passes video output. Builder tests one 5-second clip after 2027-01-02 and drops the idea if a clip
  costs more than about $0.25. Legal: OpenRouter and Google usage policies apply; the README forbids real people's
  likeness and the Actor passes the provider's safety refusals through as failed items (not charged).
- Suggested price: $0.01 per clip (our fee) plus the model cost, stated at the top of the README. Cost about $0.001 of
  compute per clip. Expected users: 5 to 15 per month.

### 72. Bulk Text to Speech: MP3 and WAV with SRT subtitles (OpenAI gpt-audio-mini through Apify's OpenRouter)
- What: convert a list of texts, a dataset field, or a long article (split by paragraph) into speech files with a
  chosen voice, speed and language, plus SRT subtitles from the input text and an optional single combined file.
- Scores: demand 3, competition 3, access 3, legal 5, cost 2.
- Main competitors: speakvela/elevenlabs-text-to-speech 283 users (no reviews, $0.01 per 1,000 characters),
  fayoussef/bulk-text-to-speech 152 (no reviews, $0.00475 per 1,000 characters plus $0.01 per combined file,
  "no API key"). About 435 users, 204 of them in the last 7 days.
- Access: OpenRouter lists `openai/gpt-audio-mini` with audio output at $2.40 per million audio tokens. Our 2026-12
  drop of TTS was for local CPU models; this one is a hosted model. Risk: at about 1,500 to 3,000 audio tokens per
  minute the model cost is about $0.004 to $0.007 per 1,000 characters, so we would not beat fayoussef on price, only
  on voices, subtitles and bulk handling. Builder measures tokens per minute first and drops the idea if the model
  cost is above $0.005 per 1,000 characters.
- Suggested price: $0.002 per 1,000 characters (our fee) plus the model cost. Expected users: 3 to 8 per month.

_Niche Scout 2026-12-24. Numbered 63 to 67, after the 2026-12-21 batch (58 to 62). Competitor numbers are 30-day users
from the Apify Store API on 2026-12-24 (the top 10,000 Actors by popularity with 7-day users, plus about 150 keyword
searches). Ranked by expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal
safety, cost per result. Ten ideas from the last two batches (53 to 62) still wait for approval, so this batch favours
ideas that reuse code we already have (Google Trends, US registrations, App Store charts, Image Converter) and need no
new account from Damián. Key finding: AI search answers is now the fastest-growing data niche we can legally serve
(hyperbach/ai-search-answers 972 users, 601 of them in the last 7 days), and Apify's OpenRouter proxy exposes
Perplexity Sonar, OpenAI GPT-5.6, Gemini 3.x Flash and Grok 4.x with built-in web search, so idea 54 can be built
without Perplexity or OpenAI keys (idea 63 below replaces it). Also checked and dropped: Arbeitsagentur jobs again (the
v6 API answers with the website's public key, but arbeitsagentur.de Nutzungsbedingungen 2a forbid robots and reading
interfaces for data collection), AutoScout24 and mobile.de (about 700 users; pages answer plain requests, but AutoScout24
terms name automated database queries as misuse), ClickBank marketplace (accounts.clickbank.com answers 403), idealo,
Chrono24, Welcome to the Jungle, Bayt and Machinery Trader (403), Dice (robots.txt disallows /jobs?q), StepStone
(robots.txt disallows its result lists), Olive Young (403), TikTok Creative Center and trending sounds (about 1,500
users, TikTok terms), Pinterest and X trends (platform terms), Keepa (paid API), Google Flights, Hotels, Shopping and
Lens (Google blocks plain requests), India MCA company data (mca.gov.in 403; data.gov.in needs an API key and the
leader sells director names), Shazam (unofficial API), email verifiers and WhatsApp checkers (personal data), and
Wikipedia pageviews, Billboard, Steam charts and Discogs (each under 15 users)._

### 63. AI Search Visibility Checker: Perplexity, ChatGPT, Gemini and Grok answers with web search (no API keys)
- What: give a list of questions or keywords ("best CRM for small business") plus your brand, domain and competitors;
  the Actor asks each selected engine with web search on, and returns the full answer, cited URLs and domains, whether
  and where your brand and each competitor are mentioned (position, count, sentence), share of voice per engine, and an
  optional sentiment line. Scheduled runs build a visibility history. Engines through Apify's OpenRouter proxy
  (`https://openrouter.apify.actor/api/v1`, the running user's `APIFY_TOKEN`): `perplexity/sonar` and `sonar-pro`,
  `openai/gpt-5.6-luna` with the web search plugin, `google/gemini-3.7-flash` and `x-ai/grok-4.5`. The README states
  that API answers with web search are close to, but not the same as, what the chat apps show a logged-in person.
- Scores: demand 5, competition 3, access 4, legal 4, cost 4.
- Main competitors: hyperbach/ai-search-answers 972 users (no reviews, created 2026-10-13, 601 users in 7 days,
  $0.01 to $0.13 per answer), apify/chatgpt-search-scraper 458 ($0.20 per result), apify/perplexity-search-scraper
  394, apify/gemini-search-scraper 209, zaiq/ai-answer-tracker 28 ($0.06 per answer), khadinakbar and fayoussef brand
  visibility trackers 10 to 14. About 2,500 users in total; the official apify Actors scrape the chat apps one engine at
  a time and none of them computes brand share of voice across engines.
- Access: no account for Damián. OpenRouter's public model list on 2026-12-24 shows web search at $0.005 per request
  for Sonar and Grok, $0.01 for OpenAI and $0.014 for Gemini, plus tokens (about $0.001). The user pays that through
  Apify. Same Builder check as idea 58: confirm with one test run that a run started by another user is billed to that
  user. Legal: official APIs, no logins, no personal data (questions and brands only).
- Suggested price: $0.006 per engine answer (our fee; model cost billed separately by Apify, stated at the top of the
  README) and $0.002 per brand report row. Our cost about $0.0003 per answer of run time. Expected users: 15 to 30 per
  month. This replaces idea 54, which needed Damián's Perplexity and OpenAI keys.

### 64. Google Trends Trending Now Tracker (daily trending searches by country, with news links)
- What: a dedicated Actor for the Trending Now part of our Google Trends Scraper: trending searches for one or many
  countries (about 125 geos), with approximate search volume, start time, related queries, and the news articles Google
  links to each trend (title, source, URL, picture), plus "only new since last run" for alerts. Optional extra signal:
  Wikipedia most-read articles for the same day from the official Wikimedia pageviews API (CC0). Same code as
  `actors/google-trends-scraper`, own Store listing so it can rank for "Google Trends Trending Now".
- Scores: demand 5, competition 3, access 5, legal 4, cost 5.
- Main competitors: automationnation/google-trends-scraper 1,206 users (titled "Trending Now", no reviews, $0.0012 per
  trending search, updated 2026-12-24), scrapesage/google-trends-scraper 446 ($0.0015 per trend), data_xplorer/
  google-trends-trending-now 274 (5.0 stars, 2 reviews, $0.001 plus $0.02 per run), vnx0 35. Warning sign: five newer
  "Trending Now" clones have 1 user each, so the Store listing matters more than the code.
- Access: `https://trends.google.com/trending/rss?geo=US` answers plain requests (200, 21 KB) and trends.google.com
  robots.txt only disallows `/explore?`; our scraper already reads Trending Now in production. Wikimedia
  `metrics/pageviews/top` answers 200.
- Suggested price: $0.0008 per trending search row (news articles included). Cost about $0.000005 per row (no proxy,
  a few requests per country). Expected users: 10 to 25 per month.

### 65. US Business Entity Search: more states and entity lookups (upgrade of idea 49 before it is published)
- What: turn the private US New Business Registrations Actor (idea 49, PR #63) into a Secretary of State style entity
  search: look up companies by name, entity ID, type or ZIP, return status, type, formation date,
  jurisdiction, registered agent company, principal address and status history, and keep the "new this week" feed.
  Add the extra official open datasets the Socrata catalog lists: New York status history and address tables
  (`3gg2-jgnp`, `2tms-hftb`), Colorado trade names and true names (`u7sb-g482`, `qpft-q492`), Oregon nonprofits
  (`8kyv-b2kw`) and Delaware business licenses (`5zy2-grhr`), plus Florida Sunbiz from its official public bulk files
  if the Builder confirms access. Registered agents and officers that are private people stay out.
- Scores: demand 3, competition 4, access 4, legal 4, cost 5.
- Main competitors: clearpath/us-business-entity-search 146 users (no reviews, $0.002 per record, $0.005 per detailed
  record and $0.005 per run, updated 2026-12-24), shelvick/business-entity-lien-search 68 ($0.005 per record),
  lergassy/us-business-filings 36 (5.0 stars, $0.004 per lead), scrapebench Florida 9.
- Access: api.us.socrata.com catalog search answers plain requests and lists the datasets above, all updated
  2026-12-22 to 12-24. Same SoQL client as idea 49.
- Suggested price: $0.001 per entity (half of clearpath). Cost about $0.000001 per entity. Expected users: 8 to 15 per
  month.

### 66. App and Media Top Charts: Google Play charts plus Apple Music, Podcasts and Books (upgrade of idea 35)
- What: extend the App Store Top Charts Tracker with Google Play top free, paid and grossing charts by country and
  category (from the public store pages our Google Play Scraper already parses) and with Apple's other official RSS
  charts: most played songs and albums, top podcasts and episodes, top free and paid books. One input, one schema
  (rank, title, artist or developer, genre, link, artwork, chart date), with daily snapshots and rank-change fields.
- Scores: demand 2, competition 4, access 4, legal 4, cost 5.
- Main competitors: slothtechlabs/ios-android-app-rankings-scraper 43 users (iOS and Google Play charts), our idea 35
  competitors on iOS, automation-lab/shazam-charts-scraper 12, trovevault Spotify Top 200 12, Billboard scrapers 11.
  Small pool, but nobody covers apps, music, podcasts and books in one Actor.
- Access: `rss.marketingtools.apple.com/api/v2/us/{music,podcasts,books}/...` answers 200 with JSON; Google Play
  `/store/games` shows Top free, Top paid and Top grossing and `/store/apps/collection/topselling_free` answers 200;
  Google Play robots.txt only blocks `/store/search` and music and book pages, not apps.
- Suggested price: $0.0003 per chart row, like idea 35. Cost about $0.000003 per row. Expected users: 3 to 8 per month.

### 67. File to Base64 and Data URI Converter (and back, for AI agents and no-code tools)
- What: convert files from URLs, key-value store records or uploads to Base64 strings or data URIs (with MIME type
  detection, size, hash and optional resize for images via our Image Converter code), convert Base64 back to files
  with public links, and encode or decode plain text. Made for n8n, Make, Zapier and MCP agents that need inline files.
- Scores: demand 2, competition 4, access 5, legal 5, cost 5.
- Main competitors: gazidev/base64-file-converter 126 users (no reviews, $0.0008 per file, $0.0002 per text, last
  updated 2026-11-24), eliai/excel-to-json 20 ($0.03 per file). This was dropped on 2026-12-17 as a small utility; the
  leader has since grown to 126 users with 38 in the last 7 days, so it is listed here for a cheap one-day build.
- Access: no external site; files come from the user's own links. Legal: users must own the files.
- Suggested price: $0.0005 per file and $0.0001 per text item, plus $0.001 per extra 10 MB. Cost about $0.00002 per
  file at 256 MB. Expected users: 3 to 8 per month.

_Niche Scout 2026-12-21. Numbered 58 to 62, after the 2026-12-17 batch (53 to 57). Competitor numbers are 30-day users
from the Apify Store API on 2026-12-21 (about 90 keyword searches plus the top 10,000 Actors by popularity, with 7-day
users to spot growing niches). Ranked by expected monthly users. Scores as below (5 is best): demand, weak competition,
access, legal safety, cost per result. This batch goes after the fastest-growing pool in the Store, AI media and AI
extraction tools, without needing new paid API accounts from Damián for four of the five ideas: Apify's own OpenRouter
Actor (apify/openrouter, 2,926 users) is an OpenAI-compatible proxy at `https://openrouter.apify.actor/api/v1` that takes
the running user's `APIFY_TOKEN` and bills the model cost to that user's Apify account at OpenRouter's price (free-plan
users pay 10x). Our Actor then charges only its own fee. The fast-growing leader fayoussef/bulk-ai-image-generator (511
users, 448 of them in the last 7 days, "no API key needed", $0.004 per image) appears to work this way. The Builder must
first confirm with one test run that a run started by another user is billed to that user, and that free-plan pricing
is acceptable, before building on it. The same proxy would also remove the "bring your own key" step from idea 56.
Also checked and dropped: Mercado Libre (about 2,000 users across ten Actors, but api.mercadolibre.com search and
listado pages still answer 403 to plain requests, and the developer terms page answers 403 too, so we could not check
reuse rules), Argenprop and Zonaprop real estate (Argenprop terms forbid scraping, Zonaprop is behind Cloudflare),
USPTO trademark search (tmsearch answers plain requests, but USPTO terms forbid high-volume automated searches and point
to bulk data products; TSDR now needs an API key), Adobe Stock and Resident Advisor (DataDome or Cloudflare 403), UNGM
tenders (403), Taobao, 1688, JD and Alibaba (bot protection), Keepa (paid API), tennis and betting odds (terms, see the
2026-12-14 notes), YouTube, TikTok and Instagram transcripts (platform terms), Pexels and Unsplash (API terms forbid
replicating the service), classifieds such as Kleinanzeigen, Leboncoin and Wallapop (private sellers' listings), and
AI text detectors, humanizers, vectorizers and plagiarism checkers (each under 30 users)._

### 58. Bulk AI Image Generator and Product Photo Editor (Gemini image models through Apify's OpenRouter)
- What: generate images from a list of prompts or a CSV/Excel column, or edit uploaded or linked product photos in bulk
  (new background, lifestyle scene, size variants for marketplaces), with prompt templates such as "{product} on a
  marble table". Models through Apify's OpenRouter proxy: Gemini 2.5 Flash Image and newer Nano Banana models, plus any
  other image model OpenRouter exposes. A free "no AI" mode removes or whitens the background locally (rembg U2Net on
  CPU) for marketplace photos. Output: image files in the key-value store, public links, prompt, model and size.
- Scores: demand 5, competition 3, access 4, legal 4, cost 4.
- Main competitors: fayoussef/bulk-ai-image-generator 511 users (5.0 stars, 1 review, $0.004 per image plus the model
  cost, created 2026-05-30, 448 users in the last 7 days), danitn11/flux2-klein-image-generator 214 ($0.004),
  newpo/ai-image-generator 196 (no reviews, $0.06 to $0.10 per image with the model included), gazidev/bulk-ai-image-editor
  149 ($0.003, last updated 2026-11-16), newpo/gpt-image-api 49 ($0.04), pnda/nano-banana-generator 49 ($0.13). About
  1,200 users in total, most Actors under 3 months old.
- Access: no account for Damián. OpenRouter documents image output through chat completions with
  `modalities: ["text", "image"]`. Gemini 2.5 Flash Image costs about $0.039 per image on Google's price list (newer
  Nano Banana tiers $0.034 to $0.15 depending on size); the user pays it through Apify. Legal: users must own the photos
  they edit; the README says so and we keep Google's usage policy in the input description.
- Suggested price: $0.004 per generated or edited image (our fee only, model cost billed separately by Apify, stated
  at the top of the README) and $0.001 per image in the local "no AI" background mode. Our cost about $0.0003 per AI
  image (run time while the model works) and about $0.002 per local background removal at 1 GB; measure before pricing that mode.
  Expected users: 20 to 40 per month.

### 59. Audio and Video Transcriber (Whisper large-v3-turbo, direct files and podcast feeds)
- What: transcribe audio and video files from direct links, Apify key-value store or dataset links, and podcast RSS
  feeds (newest N episodes, reusing our RSS Feed Reader code), with language detection, timestamps, SRT and VTT files,
  plain text, and an optional "only new episodes" monitor mode. FFmpeg extracts and compresses the audio first (16 kHz
  mono) and splits long files. No YouTube, TikTok, Instagram or Spotify links: their terms forbid downloading media.
- Scores: demand 5, competition 3, access 3, legal 4, cost 4.
- Main competitors: memo23/video-audio-transcriber 415 users (4.0 stars, 1 review, per-second billing, created
  2026-07-23), steadyfetch/media-transcriber 395 (no reviews, $0.012 per audio minute), tidytools/audio-transcriber 376
  (no reviews, $0.006 per minute), tidydata/audio-video-transcription 218 ($0.005), firsthand 129, zenomastro 27 ($0.015).
  About 1,500 users in total; all are new and unrated. Much of their traffic comes from social links we will not take.
- Access: Groq's speech-to-text API runs Whisper large-v3-turbo at $0.04 per audio hour (about $0.00067 per minute,
  10-second minimum per request, per groq.com/pricing on 2026-12-21). This idea needs Damián to open a Groq account
  with a card (about $5 of credit to start); the key goes into the Actor as a secret environment variable. Apify's
  OpenRouter proxy does not expose a transcription endpoint. Our 2026-12 drop of local CPU transcription (30 to 65% of
  the price) does not apply here.
- Suggested price: $0.004 per started audio minute (under tidytools and steadyfetch). Cost about $0.0007 per minute for
  Groq plus about $0.0002 of compute, so about 23% of the price. Expected users: 15 to 30 per month.

### 60. AI Web Data Extractor (any URL to JSON fields you name)
- What: give a list of URLs (or a start URL and a crawl limit) and the fields you want, in plain words or as a JSON
  schema ("company name, pricing plans, free trial yes or no"); the Actor fetches each page with our Website to Markdown
  Crawler code, sends the cleaned Markdown to a small model through Apify's OpenRouter proxy, and returns one validated
  JSON row per page. Model choice in the input (default Gemini 2.5 Flash-Lite or a similar low-cost model).
- Scores: demand 3, competition 4, access 4, legal 4, cost 5.
- Main competitors: apify/ai-web-scraper 126 users (4.9 stars, 15 reviews, $0.03 per page with the model included),
  and the generic idea 56 pool. Many users of contact, company and product scrapers want "these 5 fields from any site";
  this is the cheap general tool for that.
- Access: OpenRouter proxy as in idea 58; a 5,000-token page costs the user about $0.0005 on Flash-Lite (about $0.005 on
  Apify's free plan). Same rules as our crawler: robots.txt, no logins, no bypassing.
- Suggested price: $0.002 per extracted page (our fee). Cost about $0.00002 per page. Expected users: 8 to 15 per month.

### 61. AI Video Analyzer (hook, shot list, script and summary from video files)
- What: for direct video links or uploaded files, return a transcript, scene list with timestamps and keyframes
  (reusing our Video Frame Extractor, idea 48), on-screen text, and an AI breakdown: hook of the first 3 seconds, shot
  list, script, call to action, topics and a short summary, as JSON plus a Markdown report. Vision and text through
  Apify's OpenRouter proxy (Gemini models take video or frames), speech through the idea 59 transcriber when it exists.
- Scores: demand 3, competition 4, access 3, legal 4, cost 4.
- Main competitors: tubetext/video-breakdown-ai 268 users (no reviews, $0.03 per video), apimy/video-breakdown-ai 81
  (5.0, 3 reviews, $0.022), grizzlygriff/video-llm-analyzer 8. Their pull comes from TikTok and Reels links, which we
  will not download, so the listing has to target ad creatives, course and brand videos that users already have.
- Access: no new account if the frames route works; build after idea 59 or ship without speech first.
- Suggested price: $0.01 per video up to 3 minutes plus $0.003 per extra minute (our fee). Cost about $0.002 per short
  video at 1 GB. Expected users: 5 to 12 per month.

### 62. Bulk Image Describer: alt text, tags, captions and product attributes
- What: for image URLs, a dataset column or a website's images, return SEO alt text, a caption, keywords and tags,
  dominant colors, detected text and, for product photos, attributes (category, color, material, style) in the
  language the user picks. Vision through Apify's OpenRouter proxy; colors and sizes computed locally with sharp.
  Fits next to our Image Converter, OCR and SEO On-Page Audit Actors (missing alt text is one of its checks).
- Scores: demand 2, competition 5, access 4, legal 5, cost 5.
- Main competitors: seemuapps/image-captioner 25 users, akash9078/analyze-image 14 (5.0, 2 reviews). Small but empty
  niche, plus the stock contributors who use the Adobe Stock scrapers (about 2,000 users) to research keywords.
- Access: OpenRouter proxy; a small vision model costs the user about $0.0002 to $0.001 per image.
- Suggested price: $0.002 per image (our fee). Cost about $0.00003 per image. Expected users: 4 to 10 per month.

_Niche Scout 2026-12-17. Numbered 53 to 57, after the 2026-12-14 batch (48 to 52). Competitor numbers are 30-day users
from the Apify Store API on 2026-12-17 (about 70 keyword searches plus the top 10,000 Actors by popularity, with 7-day
users to spot growing niches). Ranked by expected monthly users. Scores as below (5 is best): demand, weak competition,
access, legal safety, cost per result. This batch goes after two large demand pools we could not serve before (Google
News, about 1,400 users across four Actors, dropped because news.google.com robots.txt disallows the RSS search; and AI
search answers, about 2,000 users across six Actors) through sources whose terms allow it, plus open company registers
and AI tooling. Two older ideas have grown and deserve another look: idea 21 (HTTP Request Runner) now has about 550
users across five Actors (memo23/http-request 218, growing fast) and idea 12 (Prediction Markets) about 285 users across
six Kalshi and Polymarket Actors. Also checked and dropped: Workday job boards for the ATS index (myworkdayjobs.com
answers 429 to plain requests from our cloud), Flippa, BizBuySell and Clutch.co (Cloudflare or Akamai 403), Crunchbase
funding rounds (about 735 users, Crunchbase terms; SEC Form D stays as idea 27), Spotify play counts (244 users, growing,
but only unofficial endpoints give play counts), container and parcel tracking (carrier sites behind bot protection),
ImportYeti customs records (terms; the underlying bills of lading are sold, not open), WhatsApp number checkers
(personal data), eBay sold listings (eBay terms), Google Hotels and Flights (Google), US import records, Base64 and
code-runner utilities, Arbeitsagentur jobs (licence
unclear, dropped on 2026-11-30), Canada Job Bank and Ticketmaster events (each under 55 users)._

### 53. Worldwide News Search by Keyword (GDELT open news index, a Google News alternative)
- What: search recent news articles by keyword, phrase, domain, country of the source, language and date range, or
  monitor them on a schedule. Returns article URL, title, source domain, source country, language, first-seen time,
  share image, GDELT themes, organizations and locations mentioned, and tone, with an optional full-text step that
  reuses our Website to Markdown Crawler code. Source is the GDELT 2.0 Global Knowledge Graph, a free file published
  every 15 minutes (about 700 English articles per file, about 70,000 a day, every row with a page title, plus a
  translated stream from 65 languages). A scheduled run keeps a rolling 30-day index in our key-value store, like the
  ATS Jobs Search index, so user runs never hit GDELT's rate-limited search API. Person names in the GKG are left out.
- Scores: demand 4, competition 4, access 4, legal 5, cost 4.
- Main competitors: Google News scrapers data_xplorer/google-news-scraper-fast 588 users (4.9 stars, 5 reviews, $0.004
  per article, updated 2026-12-15), lhotanova/google-news-scraper 472 users (4.6, 13 reviews, $0.002, updated
  2026-11-12), automation-lab 276 ($0.0025); both leaders are growing about 2x this month. GDELT Actors are tiny:
  glitchbound/gdelt-scraper 11 users, dami_studio 5. We will not use Google News (its robots.txt disallows the RSS
  search), so the listing has to win on "news scraper", "news API" and "news monitoring" searches.
- Access: data.gdeltproject.org files downloaded fine on 2026-12-17 (lastupdate.txt, 3 MB GKG zip, 719 rows all with
  `<PAGE_TITLE>`). The DOC search API answered 200 once and then 429 ("one request every 5 seconds"), which is why we
  index the files instead. GDELT's terms: "unlimited and unrestricted use for any academic, commercial, or governmental
  use of any kind without fee"; redistribution must cite the GDELT Project with a link (README and every row).
- Suggested price: $0.0008 per article. Index upkeep about $2 to $3 per month (96 small downloads a day, about 1 GB of
  storage); cost per article about $0.00002. Expected users: 15 to 30 per month.

### 54. AI Search Answers and Brand Visibility Checker (official Perplexity and OpenAI APIs)
- What: for a list of prompts (for example "best CRM for small agencies"), ask AI search engines and return the answer
  text, the cited sources (URL, domain, position) and, for a list of brand names or domains, whether each one is
  mentioned or cited and in what position: the "GEO / AI visibility" data marketers now track. Engines through official
  APIs only: Perplexity Sonar (search answers with citations) and OpenAI's Responses API with the web search tool; more
  can follow. No scraping of the chatgpt.com or perplexity.ai apps. The README says plainly that API answers can differ
  from what a signed-in consumer sees.
- Scores: demand 5, competition 3, access 3, legal 4, cost 3.
- Main competitors: hyperbach/ai-search-answers 556 users (no reviews, $0.01 per answer, created 2026-10-13, scrapes
  the apps), apify/chatgpt-search-scraper 455 (3.7 stars, 10 reviews, $0.20 per answer), apify/perplexity-search-scraper
  401 (5.0, 6 reviews, $0.20), apify/gemini-search-scraper 206 ($0.20), AI visibility trackers zaiq 36 ($0.06 per
  answer) and khadinakbar 39 ($0.08 per brand). All growing about 2x this month.
- Access: needs Damián to open Perplexity and OpenAI API accounts and load prepaid credit (about $10 each to start);
  keys go into the Actor as secret environment variables. A Sonar query costs about $0.0054 ($5 per 1,000 requests plus
  tokens, per Perplexity's worked example); Perplexity moved new builds from Sonar Chat Completions to its Agent API,
  so the Builder must check the current endpoint and price first. OpenAI web search costs about $0.01 to $0.03 per call
  with tokens.
- Suggested price: $0.02 per Perplexity answer and $0.04 per OpenAI answer (one event per engine answer), so cost stays
  under 50% even on long answers; brand matching is free. Expected users: 10 to 25 per month. Main risk: we pay the
  API bill before Apify pays us, so set a low default `maxPrompts` and stop on `eventChargeLimitReached`.

### 55. European Company Register Search (official open registers: France, Norway, Finland, Czechia, Estonia)
- What: search companies by name, activity code (NAF, NACE), city or postcode, legal form, status and registration
  date, or look up a list of registration numbers, across official registers in one schema: France (SIRENE via
  recherche-entreprises.api.gouv.fr, Licence Ouverte 2.0), Norway (Brønnøysund Enhetsregisteret, NLOD), Finland (PRH
  YTJ open data API v3, CC BY 4.0), Czechia (ARES REST API) and Estonia (e-Business Register open data). Returns
  registration number, VAT number where public, name, legal form, status, founding date, activity code and label,
  registered address, employee band, and website, email and phone only where the register publishes them for a
  company. Sole proprietorships (France "entrepreneur individuel", Norway ENK and the like) are skipped by default
  because their names are people's names; officers and owners are never returned. Pairs with ideas 44, 45, 49 and 50.
- Scores: demand 3, competition 4, access 5, legal 4, cost 5.
- Main competitors: North Data scrapers trev0n/northdata-scraper 60 users ($0.002, no reviews) and
  solidcode/northdata-scraper 58 ($0.00475), memo23/handelsregister-scraper 49 ($0.005), Companies House scrapers
  scrapesage 47 and pradio 41, KVK scrapers 26, 24 and 19, dltik/pappers-sirene-scraper 21 ($0.008),
  getascraper/proff-scandinavia-scraper 16. No one covers several registers from official APIs; about 300 users across
  these Actors.
- Access: on 2026-12-17 all answered plain requests with JSON: recherche-entreprises (200, 0.7 s), data.brreg.no
  (200), avoindata.prh.fi v3 (200, 839 results for "leipomo"), ares.gov.cz (200), ariregister.rik.ee autocomplete
  (200). France allows 7 requests a second; we stay under each register's documented limit.
- Suggested price: $0.001 per company. Cost about $0.00001 per company. Expected users: 8 to 15 per month.

### 56. Bulk AI Dataset Enricher (run one prompt on every row, bring your own API key)
- What: take any Apify dataset, CSV or JSON list and run a prompt template on every row with an LLM, returning
  structured fields the user defines (for example "industry", "is_b2b", "summary", "lead_score") as validated JSON,
  with retries, concurrency, a per-run cost cap and token counts. The user brings an OpenRouter, OpenAI, Anthropic or
  Gemini key (a secret input), so we never pay for tokens. Natural next step after our scrapers: Contact Finder,
  Company Enrichment, ATS Jobs and News Search rows go straight in.
- Scores: demand 3, competition 4, access 5, legal 5, cost 5.
- Main competitors: fayoussef/bulk-llm-runner 86 users (5.0, 2 reviews, $0.002 per row plus its own token markup,
  updated 2026-12-14). apify/openrouter has 1,184 users but is a raw model proxy charged per token, not a row-by-row
  enricher. Nobody offers a cheap bring-your-own-key enricher.
- Access: official provider APIs with the user's own key; nothing to scrape.
- Suggested price: $0.0005 per enriched row. Cost about $0.00001 per row (we only wait on the API). Expected users:
  6 to 15 per month.

### 57. Hacker News Search and Monitor (stories, comments, Show HN, Who is Hiring)
- What: search Hacker News stories and comments by keyword, domain, author type, points and date, list front page,
  Show HN, Ask HN and the monthly "Who is hiring?" job posts (company-level fields: company, role, location, remote,
  salary when stated), or monitor a keyword or domain on a schedule. Source is the official HN API on Firebase and the
  public Algolia HN Search API. Usernames are public handles that HN shows on every page; no profiles or emails.
- Scores: demand 2, competition 4, access 5, legal 4, cost 5.
- Main competitors: gentle_cloud/hacker-news-scraper 88 users (no reviews, $0.0002, last updated 2026-10-25),
  ryanclinton/hackernews-search 34 ($0.005). Our 2026-11 Scouts dropped HN for low demand; the leader has grown since.
- Access: hacker-news.firebaseio.com/v0/topstories.json and hn.algolia.com/api/v1/search both answered 200 to plain
  requests on 2026-12-17.
- Suggested price: $0.0003 per item. Cost about $0.000003 per item. Expected users: 4 to 10 per month.

_Niche Scout 2026-12-14. Numbered 48 to 52, after the 2026-12-10 batch (43 to 47). Ideas 48 and 49 were approved on 2026-12-15 and moved to **Approved**. Competitor numbers are 30-day users
from the Apify Store API on 2026-12-14 (about 110 keyword searches plus the top 10,000 Actors by popularity). Ranked by
expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result.
This batch adds files (video) and official open registries (US states, Brazil, UK and US visa sponsors), where we
can serve company-level data from open APIs or bulk files instead of scraping. Also checked and dropped: tennis and
football live data (crawlstone/tennis-scraper 677 users, extractify-labs/flashscore-tennis-matches 608, SofaScore 108;
the sources are Flashscore, SofaScore and ESPN, whose terms forbid automated access), Twitch (automation-lab 187 users;
the Helix API needs an app login and the Twitch developer agreement forbids selling its data), Google Sheets import and
export (lukaskrivka/google-sheets 887 users, free, 4.8 stars), Keepa (paid API), FMCSA truck carriers (about 40 users,
data.transportation.gov answered 429 to our shared IP, and many carriers are one-person owner operators), NPI healthcare
providers (about 60 users, individuals' data), Patreon, YouTube trending and Product Hunt (terms), Copart and IAAI
auctions (bot protection), Excel to JSON, ads.txt, hreflang, font and robots.txt checkers, Billboard charts, Wikipedia
pageviews, SEC Form 4 and government tenders (each niche under 40 users in total)._

### 50. Brazil Company Search by CNAE and City (Receita Federal CNPJ open data)
- What: find active Brazilian companies by CNAE activity code, state, city, size (porte), legal nature and opening
  date (for example "opened in the last 30 days"), or look up a list of CNPJs. Returns CNPJ, company and trade name,
  status, opening date, main and secondary CNAE with descriptions, size, legal nature, address and the business phone
  and email from the registry. Built on the monthly Receita Federal open data files, preprocessed into a compact
  index (as with idea 33). Partners (QSA) and individual entrepreneurs (MEI and EI, whose company name is a person's
  name) are left out to stay clear of LGPD issues.
- Scores: demand 3, competition 4, access 4, legal 3, cost 4.
- Main competitor: rowfinch/brazil-cnpj-leads, 48 users, no reviews, $0.0015 per company plus $0.0005 for partners;
  jeffev/leads-empresas-brasil-cnpj 40 users ($0.005), epicscrapers/brazil-cnpj-scraper 22 users ($0.0009),
  johnatan029 19 users, jungle_synthesizer 19 users ($0.002).
- Access: the Receita Federal file share (arquivos.receitafederal.gov.br, Nextcloud) answers 200; the old
  `dados_abertos_cnpj` path now gives 404, so the build must follow the new share link. minhareceita.org and BrasilAPI
  answer single lookups (useful for tests). Monthly index storage of a few GB, about $1 to $2 per month.
- Suggested price: $0.001 per company. Expected users: 4 to 10 per month.

### 51. Apple Podcasts Scraper (search, top charts, show details and episodes)
- What: search podcasts by keyword, read Apple Podcasts top charts by country and genre, and get show details
  (publisher, genres, episode count, feed URL, artwork, explicit flag, last release) plus the episode list from the
  public RSS feed. Uses the iTunes Search and Lookup API (as Actor 6 does), Apple's marketing RSS charts
  (rss.marketingtools.apple.com, as idea 35 does) and our RSS Feed Reader code for episodes. No reviews (reviewer
  names) and no host emails.
- Scores: demand 2, competition 4, access 5, legal 5, cost 5.
- Main competitor: sourabhbgp/apple-podcast-scraper, 43 users, no reviews, $0.003 per result (ten modes including
  reviews). automation-lab/podcast-scraper 26 users ($0.0023, sells host emails), logiover 7 users ($0.0025).
- Access: iTunes Search API and the charts feed answered 200 with JSON on 2026-12-14.
- Suggested price: $0.001 per podcast or chart row, $0.0003 per episode. Expected users: 4 to 8 per month.

### 52. Visa Sponsor Company Lookup (UK sponsor register and US H-1B employers)
- What: check a list of companies, or filter by city, route or industry, against the UK Home Office register of
  licensed worker sponsors (updated on working days, Open Government Licence) and the US Department of Labor H-1B LCA
  disclosure data (employer, job title, wage, worksite, case status by year). One row per company with sponsor status,
  routes and rating (UK) and H-1B filing counts, top job titles and median wages (US). For job seekers, recruiters and
  relocation services. Employer-level only; attorney and agent names are dropped.
- Scores: demand 2, competition 5, access 5, legal 5, cost 5.
- Main competitor: no strong one. haketa/h1b-visa-database-scraper 6 users ($0.005), locaihost/visa-sponsors 5 users
  ($0.0025); silentflow/jobright-scraper 36 users sells jobs with an H-1B flag.
- Access: gov.uk links today's CSV (`SP_-_Worker_and_Temporary_Worker_Web_Register_-_2026-12-14.csv`); dol.gov
  performance data page answers 200. Both are bulk files, so a small daily index keeps runs cheap.
- Suggested price: $0.0005 per company. Expected users: 3 to 8 per month.

_Niche Scout 2026-12-10. Numbered 43 to 47, after the 2026-12-07 batch (38 to 42). Competitor numbers are 30-day users
from the Apify Store API on 2026-12-10 (about 90 keyword searches plus the top 10,000 Actors by popularity). Ranked by
expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result.
This batch builds on what we already own (Tranco data, the contact, logo and tech stack code, the ATS jobs index) and on
the B2B "enrich a list of companies" demand. Also checked and dropped: Adobe Stock search (kawsar/adobe-stock-scraper
has 1,444 users, but stock.adobe.com answers 403 to plain requests), CENDOJ Spanish case law (legaltech/cendoj 175
users, but CGPJ rules restrict bulk and commercial reuse of court decisions), France Travail job offers API (about 210
users across three Actors, but we found no licence that allows commercial redistribution of the offers), Reed,
HelloWork, InfoJobs, Computrabajo, Bumeran and Gupy job boards (site terms, 401 or 403; same reason as the job boards
dropped before), GitHub trending (about 150 users across four Actors; github.com and api.github.com answer 403 from our
cloud), Meta, LinkedIn and TikTok ad libraries (huge demand, but the platforms' terms forbid scraping), Shazam and
Spotify play counts (unofficial APIs), Python code runners (Apify's own free AI Code Sandbox has 605 users), website
change monitors (leader 12 users) and username or email OSINT (personal data)._

### 45. Company Name to Website Finder (official domain from a company name)
- What: turn a list of company names (with optional country or city) into each company's official website and domain,
  with a 0 to 100 confidence score and the reason (Wikidata match, home page title or JSON-LD name match, domain guess
  check, popularity tie-break). No search engine: candidates come from Wikidata (official website, P856), name plus
  common TLD guesses (name.com, name.io, name.co.uk, name.com.ar and so on) checked by DNS and one home page fetch, and
  Tranco and CrUX ranks to break ties. Natural first step before idea 44 and Actors 5, 11 and 15.
- Scores: demand 3, competition 4, access 4, legal 5, cost 5.
- Main competitor: datagleaner/company-domain-finder, 86 users, no reviews, $0.001, 6,342 runs in 30 days (heavy use by
  a few users), created 2026-10-21 and also based on Wikidata and registries. haketa/bulk-company-domain 35 users
  ($0.0009), hydrafetch/company-website-finder 20 users ($0.008).
- Access: Wikidata SPARQL 200; the Wikidata wbsearchentities API answered 429 from our shared cloud IP, so the build
  should use SPARQL's MediaWiki search service, pace requests and send a descriptive User-Agent. Domain guesses are
  plain DNS lookups and one GET per candidate.
- Suggested price: $0.002 per company. Expected users: 8 to 15 per month.

### 46. Phone Number Validator and Formatter (bulk, offline)
- What: for a list or dataset column of phone numbers (with an optional default country), return whether each number
  is valid and possible, E.164, international and national formats, country and region, line type (mobile, fixed line,
  toll free, VoIP and so on), original carrier where the numbering plan tells it, and time zones. Uses Google's
  libphonenumber data (Apache 2.0) offline: no lookup of who owns a number, no live carrier query, nothing stored after
  the run. Handy after Google Maps or contact scrapes (ours included) to clean CRM lists.
- Scores: demand 2, competition 4, access 5, legal 4, cost 5.
- Main competitor: checkthatphone/phone-validator, 366 users, 5.0 (3 reviews), $0.01, but it sells live US and Canada
  carrier and TCPA litigator lookups from paid data (its description says it is "not an offline format check").
  memo23/phone-enrichment 83 users ($0.001), khadinakbar/phone-number-lookup-api 30 users, 1.0 (3 reviews), $0.025,
  scrapersdelight/phone-number-validator-scraper 14 users ($0.001).
- Access: no network calls; the `phonenumbers` (Python) or `libphonenumber-js` package. The numbers are data the user
  already has; the README says so and we keep nothing.
- Suggested price: $0.0005 per number. Expected users: 5 to 10 per month.

### 47. Company Hiring Tracker (hiring signals from the ATS jobs index)
- What: for a list of companies (names, domains or ATS board links) or a filter (country, department, remote), return
  one row per company with open jobs in total and by department, location, seniority and remote type, jobs added and
  removed since the last run or in the last 7 and 30 days, the newest titles, and salary ranges when published. Runs on
  the shared daily index of idea 28 (ATS Jobs Search), so the extra cost is almost nothing. Aimed at sales teams and
  recruiting agencies looking for "who is hiring for X".
- Scores: demand 2, competition 5, access 5, legal 5, cost 5.
- Main competitor: no direct Actor. Closest are fantastic-jobs/career-site-job-listing-api (1,666 users, $0.012 per
  job; it sells jobs, not company signals) and johnvc/greenhouse-job-board-api (15 users, $0.001).
- Access: our own index (Greenhouse, Lever, Ashby and Workable public job board feeds).
- Suggested price: $0.003 per company. Expected users: 5 to 10 per month.


_Niche Scout 2026-12-07. Numbered 38 to 42, after the 2026-12-03 batch (33 to 37). Ideas 38 and 39 were approved on 2026-12-09 and moved to **Approved**. Competitor numbers are 30-day users
from the Apify Store API on 2026-12-07 (about 110 keyword searches plus the top 6,000 Actors by popularity). Ranked by
expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result.
Our website and domain niche is now mostly covered (ideas 8, 16, 23, 24, 29, 33, 36, 37), so this batch also looks at
files and public-sector data. Also checked and dropped: keyword search volume and CPC (about 4,000 users across nine
Actors, the leaders charge $0.0006 to $0.25 per keyword; the only clean source is DataForSEO at about $0.00006 per
keyword, but DataForSEO's legal FAQ says its standard terms give no resale or redistribution right and a public endpoint
needs a separate written agreement, so only with that agreement), a universal e-commerce product page extractor
(apify/e-commerce-scraping-tool 714 users at $0.006, but 11 of 15 test shops answered 403 or 429 to plain requests from
our cloud), EUIPO TMview trademarks (about 140 users, the search API answers "Request Rejected"), 10times trade shows
(403, robots.txt disallows `/json/` and `/search/`), ESPN scores and sports injury reports (Disney terms forbid automated
access), Fiverr gigs and Naukri, SEEK and Wellfound jobs (site terms), Yahoo Finance (terms), Shopify and WooCommerce
store lead lists (need a web-scale crawl index and sell emails), URL unshorteners (leaders under 15 users)._

### 40. Site-wide SEO Audit Crawler (whole site, 0 to 100 score)
- What: crawl a website from its home page or sitemap (up to a page limit), run our SEO On-Page Audit checks on every
  page, and add site-level checks a single-page audit cannot do: duplicate titles and meta descriptions, broken internal
  links and redirect chains, orphan pages in the sitemap, pages blocked by robots.txt or noindex, missing hreflang
  returns, thin pages, crawl depth. Output: one row per page with its issues, plus a `SUMMARY` record with the 0 to 100
  site score and the issue counts. Reuses `actors/seo-on-page-audit` code; cross-sells with ideas 16 and 24.
- Scores: demand 2, competition 4, access 5, legal 5, cost 4.
- Main competitor: smart-digital/complete-seo-audit-tool, 75 users, 5.0 (4 reviews), $0.04 per page on the free tier,
  updated 2026-12-05. tidytools/seo-audit-crawler 17 users ($0.005), fayoussef/seo-geo-aeo-audit 22 users ($0.0045).
- Access: plain GETs on the user's own or chosen site with polite concurrency; same as idea 8.
- Suggested price: $0.002 per page crawled. Expected users: 8 to 15 per month.

### 41. US Federal Contract Opportunities and Awards (SAM.gov and USAspending)
- What: search open US federal contract opportunities (solicitations, pre-solicitations, sources sought, awards) by
  keyword, NAICS, set-aside, agency and dates, with title, notice ID, type, agency hierarchy, posted and response dates,
  place of performance, description and link; plus optional past awards for the same keywords or NAICS from USAspending
  (recipient company, amount, dates, agency). Schedulable as a daily "new bids for my NAICS" feed. Personal contact
  names, emails and phones of contracting officers are left out; the contracting office is kept.
- Scores: demand 2, competition 4, access 4, legal 4, cost 5.
- Main competitor: fortuitous_pirate/sam-gov-scraper, 39 users, no reviews, $0.003 per result + $0.005 per start.
  scrapesage (24, $0.0025), talcoe (24, $0.006), pink_comic (10, $0.002); none has reviews.
- Access: the official SAM.gov Opportunities API needs a free API key from a SAM.gov account (Damián creates it);
  SAM.gov's public search JSON answered 200 with 2,360 matches for "software", and robots.txt does not block `/api/`.
  The USAspending API is open and returned 200 without a key. US federal data is public domain.
- Suggested price: $0.002 per notice or award. Expected users: 5 to 10 per month.

### 42. Audio and Video Converter and Compressor (FFmpeg)
- What: for direct file URLs (MP4, MOV, WebM, MKV, MP3, WAV, M4A, OGG) convert video to MP4/WebM, compress to a target
  size or bitrate, resize, trim, extract the audio track to MP3/WAV/M4A, make a GIF from a time range, or pull
  thumbnails. Output files go to the key-value store with public links, one row per file with duration, size before
  and after and the codec. Uses the download code from the Bulk File Downloader. No YouTube, TikTok or other platform
  links (their terms forbid downloading).
- Scores: demand 2, competition 4, access 5, legal 4, cost 3.
- Main competitor: gazidev/media-converter, 55 users, no reviews, $0.003 per audio minute, $0.01 per SD video minute,
  $0.04 HD, $0.08 Full HD, $0.015 per GIF.
- Access: user-supplied files only. Cost: audio and SD video are cheap with `-preset veryfast`; HD and Full HD video
  need 2 to 4 GB (1 CPU per 4 GB), so the Builder measures the cost per minute first and prices each tier at least 3
  times the cost.
- Suggested price: $0.002 per audio minute, $0.006 per SD video minute, $0.02 HD, $0.04 Full HD, $0.01 per GIF.
  Expected users: 5 to 10 per month.

_Niche Scout 2026-12-03. Numbered 33 to 37, after the 2026-11-30 batch (28 to 32). Ideas 33 to 35 were approved on 2026-12-09 and moved to **Approved**. Competitor numbers are 30-day users
from the Apify Store API on 2026-12-03 (about 90 keyword searches plus the top 5,000 Actors by popularity). Ranked by
expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result.
Also checked and dropped: Australian grocery prices (Woolworths and Coles leaders 211 and 206 users, but both answer
plain requests with 403 from Akamai and Incapsula; ALDI Australia's API answers, but its website terms forbid access
"through any automated means"), Allabolag.se Swedish company data (273 users, CloudFront 403), trade show exhibitor
lists (Map Your Show robots.txt disallows its `ajax` and `exhibitor-list` paths), audio and podcast transcription and
text to speech (300+ users, but local Whisper, Kokoro or Piper cost 30 to 65% of the leaders' prices in CPU time),
Senate and House stock trading disclosures (US law bans commercial use), Welcome to the Jungle and other job boards
(job board terms), DOCX/PPTX/XLSX to text (leaders under 25 users; better as a later option of our PDF Text Extractor),
company name to domain (41 users; only source is an unofficial Clearbit endpoint), Ticketmaster, StubHub, SeatGeek,
DexScreener and CoinMarketCap (leaders under 30 users)._

### 36. Referring Domains Explorer (Common Crawl web graph)
- What: for a domain, the list of other domains that link to it (from the same Common Crawl domain graph as idea 33),
  sorted by the linking domain's authority, with each linker's score, rank and host count, plus a summary row (total
  referring domains, share from top 1M sites). Option to compare up to 5 competitor domains and output the "link gap"
  (domains that link to competitors but not to you). Domain level only: no page URLs or anchor text, and the README says
  so plainly.
- How: built on the idea 33 pipeline; the quarterly job also stores the top 1,000 linking domains for each of the top
  5 million target domains (roughly 1 to 2 GB of shards in the owner's key-value store).
- Scores: demand 3, competition 4, access 3, legal 4, cost 5.
- Main competitor: s-r/backlinks-checker, 90 users, no reviews, $0.015 per domain + $0.01 per row; santhej/backlink-checker
  87 users, 5.0 (1 review), $0.003 per row + $0.03 start; meridianlabs/backlink-checker 55 users, $0.03 per domain +
  $0.006 per row. All of them resell or scrape a commercial backlink index.
- Access: same open files as idea 33 (`domain-vertices` 1 GiB, `domain-edges` 6.6 GiB, both answered 200). Heavier
  build than idea 33, so build it after 33 has users.
- Suggested price: $0.0005 per referring-domain row, summary row free. Expected users: 10 to 15 per month.

### 37. Website Status and Parked Domain Checker (bulk)
- What: for a list of domains or URLs (lead lists, expired-domain lists, old link lists), one row each with: DNS
  resolves or not, HTTP status, final URL after redirects and the redirect chain, HTTPS works, SSL certificate issuer
  and days to expiry, response time, page title, language, and a verdict: live, redirects to another domain, parked or
  for sale (Sedo, Afternic, Dan, GoDaddy and Bodis parking signatures), under construction, or dead. Lets lead-gen
  users clean lists before outreach. Different from idea 16, which crawls one site for broken links.
- Scores: demand 3, competition 3, access 5, legal 5, cost 5.
- Main competitor: automation-lab/bulk-url-status-checker, 82 users, no reviews, $0.00085 per URL + $0.005 start;
  pvalyou/website-liveness-check 29 users ($0.001, parked detection); dltik/http-status-checker 18 users ($0.001,
  not updated since 2026-06-07). thenetaji/http-request-scraper has 133 users but is a generic fetcher ($0.001).
- Access: plain HEAD/GET requests and DNS lookups to the sites the user lists; no third-party source. One request per
  domain (two with a redirect), so cost is tiny.
- Suggested price: $0.0005 per domain, no start fee. Expected users: 8 to 15 per month.

_Niche Scout 2026-11-30. Numbered 28 to 32, after the 2026-11-26 batch (23 to 27). Ideas 28 to 30 were approved on 2026-12-02 and moved to **Approved**. Competitor numbers are 30-day users
from the Apify Store API on 2026-11-30 (about 75 keyword searches plus the top 4,000 Actors by popularity). Ranked by
expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result.
Also checked and dropped: Telegram channel posts (leader automation-lab 360 users, but telegram.org/tos says Telegram
"prohibits data scraping" for all third-party services), email verifiers (leader 3,137 users, but emails are personal
data and SMTP checks need port 25, which cloud hosts block), video frame extractors and transcribers (demand rests on
YouTube/TikTok links; CPU cost per minute too high), eBay sold listings (eBay terms), Amazon bestsellers (Amazon
Conditions of Use), Arbeitsagentur jobs (five Actors already, leader $0.00079 per job), EU VAT/VIES validator and UK
Companies House (leaders under 50 users), Google Trends Trending Now (our Google Trends Scraper already has that mode).
Note on idea 25: lukaskrivka/dedup-datasets-limited-permissions (free) now has 619 users, so that niche is harder than
it looked on 2026-11-26._

### 31. Impressum and Legal Notice Extractor (company level)
- What: for a list of company websites (mainly Germany, Austria, Switzerland, also EU "mentions légales" and "aviso
  legal" pages), find the legal notice page and return the company's legal name, legal form, registered address,
  commercial register court and number, VAT ID (with an optional live check against the EU VIES service, which returned
  200 with company name and address), general phone and role email (info@ and similar), and the page URL. Names of
  managing directors are left out on purpose, so we stay inside our "no personal data" rule. Pairs with idea 23.
- Scores: demand 3, competition 4, access 4, legal 4, cost 5.
- Main competitor: winningsolutions/german-imprint-scraper, 68 users, 5.0 (5 reviews), $0.005 per result + $0.04
  start. haketa/impressum-legal-notice-extractor has 35 users, no reviews, $0.0025; lergassy/impressum-scraper 18 users
  ($0.0035 + $0.00175 per VAT check); codescraper 13 users ($0.001 + $0.007 per extraction).
- Access: plain GETs; otto.de, hornbach.de and dm.de impressum pages returned 200, zalando.de answered 403 (reported
  as failed, not charged). VIES has an official public REST API.
- Suggested price: $0.0015 per website, VAT check included. Expected users: 10 to 20 per month.

### 32. App Store Keyword Rank Tracker (ASO)
- What: for keywords and countries, the ranked list of App Store apps (top 10 to 200) with app ID, name, developer,
  rating and rating count, plus the rank of the user's own and competitor apps for each keyword, and Apple's search
  suggestions for the keyword. Schedulable daily so users can chart rank changes. Cross-sells with our App Store Scraper.
- Scores: demand 3, competition 4, access 4, legal 5, cost 5.
- Main competitor: petersutarik/aso-keyword-intel, 119 users, 5.0 (1 review), $0.002 per ranking row + $0.02 per
  metrics row, last updated 2026-10-28. slothtechlabs/aso-keyword-rank-tracker has 19 users, no reviews, $0.001, not
  updated since 2026-05-07.
- Access: the iTunes Search API we already use returned 171 ranked apps for "photo editor" (US); Apple's search hints
  endpoint returned 200. Caveat: the API order is close to, but not exactly, the order in the App Store app; the README
  must say so.
- Suggested price: $0.001 per keyword and country (all ranks in one row). Expected users: 10 to 15 per month.

_Niche Scout 2026-11-26. Numbered 23 to 27, after the 2026-11-23 batch (18 to 22). Ideas 23 and 24 were approved on 2026-11-26 and moved to **Approved**. Competitor numbers are 30-day users
from the Apify Store API on 2026-11-26 (about 65 keyword searches plus the top 3,000 Actors by popularity). Ranked by
expected monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result.
Also checked and dropped: Pexels/Unsplash stock photos (pexels.com answers 403 to plain requests; Openverse and
Wikimedia Commons Actors have under 20 users), ForexFactory/Investing economic calendar (calendar page 403, the open
JSON export covers only the current week), App Store and Google Play reviews (reviewer names, leader charges
$0.0001 per review), keyword search volume (needs a paid Google Ads or DataForSEO source), tennis and betting odds
(SofaScore and bookmakers block and own the data), Google Sheets export (free official Actor, 880 users), and low
demand niches: Deezer, BoardGameGeek, Roblox, Nintendo eShop, WCAG-only audits, font detection, brand colors, sanctions
lists, tenders, grants, nonprofits, weather, lotteries (all under 30 users for the leader)._

### 25. Dataset Merge, Dedupe and Transform
- What: combine one or more Apify datasets, CSV, JSON/JSONL or XLSX files from URLs into one clean dataset: dedupe by
  any field or field combination (URL and domain normalising), keep only rows that are new since the last run
  (state in a named key-value store), filter by simple conditions, pick, rename and flatten fields, sort, and export to
  CSV/XLSX in the key-value store. Glue for every other pampa-data Actor and for Make/n8n users.
- Scores: demand 4, competition 2, access 5, legal 5, cost 5.
- Main competitor: lukaskrivka/dedup-datasets, 241 users, made by an Apify employee and close to free (users pay
  compute). humble-echidna/dataset-transform has 101 users, no reviews, $0.001 per row; nerolabs 62 users ($0.002 per
  kept row); saliga 58 users ($0.0005 per row); tidydata 52 users ($0.00025 per row). Only the free one is strong.
- Access: Apify API and the user's own files, no third-party site.
- Suggested price: $0.0001 per output row (cheapest paid option; the "only new rows" mode is the hook against the free
  one). Expected users: 10 to 20 per month.

### 26. Fuel Prices from Official Open Data (Spain, France, Austria)
- What: current fuel prices per station from government open data in one schema: station brand, address, city,
  postcode, coordinates, opening hours, fuel type, price, currency, last update. Filters by country, region/postcode,
  radius around a point, fuel type and brand; cheapest-N mode. More countries later (Italy MIMIT CSV, Argentina
  Secretaría de Energía) once their endpoints answer from the cloud.
- Scores: demand 3, competition 3, access 5, legal 5, cost 5.
- Main competitor: johnvc/fuelprices, 55 users, 5.0 (6 reviews), $0.001 per result. The GasBuddy Actors (US) are
  small: maximedupre 11 users ($0.00135), clearpath 7, silentflow 6, memo23 5.
- Access: Spain's MITECO REST service returned 200 (12 MB JSON, all stations, 17 s), France's
  data.economie.gouv.fr `prix-des-carburants-en-france-flux-instantane-v2` returned 200, Austria's E-Control
  `api.e-control.at/sprit` returned 200. Italy's CSV timed out and Argentina's datos.energia.gob.ar answered 503 today.
  Stations are businesses, so no personal data; Spain and France publish under open reuse licences with attribution
  (Builder to confirm Austria's API terms).
- Suggested price: $0.0005 per station row. Expected users: 8 to 15 per month.

### 27. SEC Form D Startup Funding Tracker
- What: new US private funding rounds from SEC Form D filings: company name, state, industry group, total offering
  amount, amount sold, number of investors, minimum investment, first sale date, filing date, amendment flag, and the
  EDGAR link. Filters by date range, state, industry and amount; daily "new since last run" mode. Related persons
  (executives' names and addresses) are left out on purpose.
- Scores: demand 2, competition 5, access 4, legal 4, cost 5.
- Main competitor: datahyena/company-funding-rounds, 35 users, 4.59 (4 reviews), $0.07 per round + $0.03 per monitor
  event. nexgendata/startup-funding-tracker has 19 users ($0.08 per record); pink_comic/sec-form-d-startup-funding-leads
  10 users ($0.002); logiover/sec-edgar-form-d-scraper 7 users, 1.0 rating ($0.0035).
- Access: EDGAR is public domain, but plain requests without a declared User-Agent get 403 (both `efts.sec.gov` and
  `www.sec.gov/Archives`). SEC's fair-access policy asks for a User-Agent with a company name and contact email and at
  most 10 requests per second; that is their documented rule, not bot blocking. The Builder needs a contact email for
  pampa-data from Damián before building.
- Suggested price: $0.002 per filing. Expected users: 8 to 15 per month.

_Niche Scout 2026-11-23. Numbered 18 to 22, after the 2026-11-19 batch (13 to 17). Ideas 18 to 20 were approved on 2026-11-25 and moved to **Approved**. Competitor numbers are 30-day users
from the Apify Store API on 2026-11-23 (about 45 searches plus the top 1,700 Actors by popularity). Ranked by expected
monthly users. Scores as below (5 is best): demand, weak competition, access, legal safety, cost per result. Like the
last batch, these are "tool" Actors that work on URLs or files the user gives us, so no platform's terms can shut them
down. Also checked and dropped: dataset merge and dedupe (a free Actor has 529 users), audio/video converter and audio
transcription (CPU cost per minute too high for our price), trademark registries (applicants include private people),
VIN decoder, product recalls, security headers, robots.txt and redirect checkers, link previews, PubMed, OpenAlex,
WooCommerce and recipe scrapers (all under 20 users for the leader)._

### 21. HTTP Request Runner (bulk API caller)
- What: send many HTTP requests from a list or a template with variables (method, headers, JSON or form body, auth
  header from a secret input), with concurrency and rate limits, retries and backoff, and one dataset row per request
  (status, timing, response headers, parsed JSON or text). Lets Make, n8n and Zapier users call any API in bulk from
  Apify. Hard limits on concurrency per host so it cannot be used to flood a site.
- Scores: demand 3, competition 4, access 5, legal 5, cost 5.
- Main competitor: memo23/http-request, 114 users, 5.0 (1 review), $0.005 per request. riceman/send-http-requests has
  63 users, 5.0 (2 reviews), $0.005 per request, last updated 2026-03-17; saliga/bulk-http-requests 11 users, $0.001.
- Access: no third-party site; requests go where the user points them (httpbin test returned 200).
- Suggested price: $0.0005 per request. Expected users: 10 to 20 per month.

### 22. Article Text Extractor
- What: for article URLs (or a news site's section page or RSS feed, linking with idea 9), the clean article: title,
  author field, published date, lead image, language, main text as plain text, Markdown and HTML, word count and reading
  time, using Mozilla Readability (Apache-2.0) plus JSON-LD dates. Good for LLM/RAG pipelines and media monitoring.
- Scores: demand 3, competition 2, access 3, legal 3, cost 5.
- Main competitor: lukaskrivka/article-extractor-smart, 152 users, 4.83 (10 reviews), free (made by an Apify
  employee). tropical_prune/article-news-extractor has 24 users, 5.0 (4 reviews), $0.001 per article.
- Access: one plain GET per URL (bbc.com/news returned 200). Paywalled or blocked pages are reported and not charged.
  Legal note: the user decides which articles; we return text for their own analysis and the README says so.
- Suggested price: $0.0005 per article. Expected users: 8 to 15 per month.

_Niche Scout 2026-11-19. Numbered 13 to 17, after the 2026-11-16 batch (8 to 12). Ideas 13 to 15 were approved on 2026-11-22 and moved to **Approved**. Competitor numbers are 30-day users from the
Apify Store API on 2026-11-19; about 45 searches checked. Ranked by expected monthly users. Scores as below (5 is best):
demand, weak competition, access, legal safety, cost per result. This batch leans on "tool" Actors that work on files or
URLs the user gives us, so there is no third-party site whose terms can block them later (lesson from ideas 3 and 4)._

### 16. Broken Link Checker
- What: crawl a website (same domain, depth and page limits) or check a URL list, and report every link that fails:
  source page, link URL, anchor text, status code, redirect chain, internal or external. Option to only output
  broken links. Built on the same fetch code as idea 8 (SEO audit).
- Scores: demand 3, competition 3, access 4, legal 5, cost 5.
- Main competitor: khadinakbar/broken-link-checker, 48 users, no reviews, $0.001 per link checked.
  logiover/bulk-url-status-checker has 17 users ($0.0025/URL); parseforge/broken-link-checker 4 users, 2.75 rating.
- Access: plain HEAD/GET requests with polite per-host concurrency; respects robots.txt for the crawl.
- Suggested price: $0.0004 per link checked. Expected users: 10 to 20 per month.

### 17. Chrome Web Store Extensions Scraper
- What: extension details by URL/ID or by category from the public sitemap: name, developer, users, rating, rating
  count, version, last updated, size, languages, category, featured badge, permissions summary, website link. No
  reviews (reviewer names are personal data) and no search pages.
- Scores: demand 2, competition 3, access 5, legal 4, cost 5.
- Main competitor: calm_builder/chrome-web-store-scraper, 30 users, no reviews, $0.0012 per row + $0.003 per detail.
  vujeen/chrome-web-store-scraper has 27 users, free, not updated since 2026-06-13; tugelbay (5 users, $0.005).
- Access: a detail page returned 200 to a plain request with the user count in the HTML; the sitemap index is public.
  robots.txt disallows `/search` and `/detail/*/reviews`, so we use detail pages and the sitemap only.
- Suggested price: $0.0015 per extension. Expected users: 10 to 15 per month.

_Niche Scout 2026-11-16. Numbered 8 to 12 so they follow the 2026-11-12 batch (3 to 7, PR #7). Competitor numbers are 30-day
users from the Apify Store API on 2026-11-16; about 70 searches checked. Ranked by expected monthly users. Scores as below
(5 is best): demand, weak competition, access, legal safety, cost per result._

### 10. Shopify App Store Scraper
- What: app listings from apps.shopify.com by category or app URL (from the public sitemap): name, developer, rating,
  review count, pricing plans, free trial, categories, languages, "Built for Shopify" badge, launch date. No reviews
  text, so no personal data. For app developers doing market research and agencies.
- Scores: demand 2, competition 4, access 5, legal 4, cost 5.
- Main competitor: applora/shopify-appstore-scraper, 40 users, 4.07 (5 reviews), $0.005/result.
  jungle_synthesizer/shopify-app-store-scraper-2 has 2 users, 1.0 (1 review), $0.1 start + $0.002.
- Access: app and category pages returned 200 to plain requests with JSON-LD (ratingValue, ratingCount). robots.txt
  disallows search URLs (`*q=*`), so we use categories and the sitemap only, never search.
- Suggested price: $0.002 per app. Expected users: 10 to 20 per month.

### 11. Luma Events Scraper
- What: public events from lu.ma by city or calendar: name, start/end with timezone, venue and coordinates (when public),
  online/in person, ticket price range, sold out or waitlist, guest count, organizer calendar, URL. No attendee or
  guest lists and no host personal profiles.
- Scores: demand 3, competition 2, access 4, legal 3, cost 5.
- Main competitor: matyascimbulka/luma-event-scraper, 40 users, 5.0 (1 review), $0.00007/event (very cheap). Others
  are expensive: hypebridge (23 users, 1.0, $0.1 start + $0.006), aitorsm (14 users, $0.03), webdatalabs (12 users, $0.02).
- Access: `api.lu.ma/discover/get-paginated-events` (the endpoint the site uses) returned 200 with JSON to a plain
  request; robots.txt only disallows `/insights/`. Caveat: undocumented endpoint and we could not read Luma's terms
  (page is rendered by JavaScript), so the Builder must check them before building.
- Suggested price: $0.0008 per event. Expected users: 10 to 15 per month.

### 12. Prediction Markets Odds Scraper (Polymarket and Kalshi)
- What: markets and current odds from Polymarket's public Gamma API and Kalshi's public market-data API in one schema
  (question, category, outcomes, probabilities, volume, liquidity, close date, resolution status), with keyword and
  category filters and optional price history. Read only; no trading or wallet data.
- Scores: demand 2, competition 4, access 5, legal 4, cost 5.
- Main competitor: congism/polymarket-kalshi-arb-finder, 8 users, no reviews, $0.05 start + $0.002/row.
  fatihtahta/polymarket-scraper-ppe has 6 users, $0.00099/record; logiover (3 users, $0.0025). Small but growing niche.
- Access: `gamma-api.polymarket.com/markets` returned 200 to a plain request; both APIs are documented for public reads.
- Suggested price: $0.001 per market. Expected users: 8 to 15 per month.

_Niche Scout 2026-11-10. Scores are 1 to 5 (5 is best): demand, weak competition, access, legal safety, cost per result.
Competitor numbers are 30-day users from the Apify Store API on 2026-11-10. Ranked by expected monthly users._

### 1. Google News Scraper (RSS)
- What: news articles (title, publisher, date, link, source URL) by keyword, topic or country/language, from Google News RSS feeds.
- Scores: demand 5, competition 2, access 5, legal 3, cost 5.
- Main competitor: data_xplorer/google-news-scraper-fast, 562 users, 4.9 stars (5 reviews), $0.004/article. Also lhotanova/google-news-scraper (366 users, 4.59, $0.002 + $0.005 start).
- Access: `news.google.com/rss/search?q=...` returned 200 with about 100 items to a plain request. Caveat: news.google.com robots.txt disallows `/rss` for generic crawlers; we keep volume low, headlines and links only, no article bodies.
- Suggested price: $0.0015 per article. Expected users: 40 to 60 per month.

### 2. Shopify Store Products Scraper
- What: full product catalog of any Shopify store (title, variants, price, compare-at price, availability, images, tags) from the store's public `products.json`.
- Scores: demand 3, competition 2, access 5, legal 4, cost 5.
- Main competitor: autofacts/shopify, 127 users, 4.19 (7 reviews), $0.001/product. Also trovevault/shopify-products-scraper (111 users, 5.0 with 8 reviews, $0.001 + $0.001 start).
- Access: `/products.json` returned 200 on a test store to a plain request. No personal data.
- Suggested price: $0.0007 per product. Expected users: 15 to 25 per month.

_Niche Scout 2026-11-12. Competitor numbers are 30-day users from the Apify Store API on 2026-11-12. About 45 niches checked; ranked by expected
monthly users. Scores as above (5 is best)._

### 7. Sitemap URL Extractor
- What: find a website's sitemaps (robots.txt, `/sitemap.xml`, sitemap indexes, gzip) and output every URL with
  lastmod, changefreq, priority and image/news tags, with filters by URL pattern and date. Feeds our other Actors.
- Scores: demand 2, competition 4, access 5, legal 5, cost 5.
- Main competitor: apify/sitemap-extractor, 57 users, 3.24 (8 reviews), $0.0005/URL. boxbox10/sitemap-extractor has
  41 users, free, no reviews.
- Access: sitemaps are public files meant for crawlers; a plain request returned 200.
- Suggested price: $0.0002 per URL. Expected users: 10 to 15 per month.

## Built

| Actor | Folder | Built | Store |
| --- | --- | --- | --- |
| Google Trends Scraper | `actors/google-trends-scraper` | 2026-11-02 | https://apify.com/pampa-data/google-trends-scraper |
| Website Popularity Rank Checker | `actors/website-popularity-rank` | 2026-11-10 | https://apify.com/pampa-data/website-popularity-rank |
| Company Jobs Scraper | `actors/company-jobs-scraper` | 2026-11-11 | https://apify.com/pampa-data/company-jobs-scraper |
| Keyword Suggestions Scraper (Google, YouTube, Bing) | `actors/keyword-suggestions-scraper` | 2026-11-12 | https://apify.com/pampa-data/keyword-suggestions-scraper |
| Website Tech Stack Detector | `actors/website-tech-stack-detector` | 2026-11-19 | https://apify.com/pampa-data/website-tech-stack-detector |
| Apple App Store Scraper (iTunes Search API) | `actors/app-store-scraper` | 2026-11-20 | https://apify.com/pampa-data/app-store-scraper |
| SEO On-Page Audit and Meta Tag Checker | `actors/seo-on-page-audit` | 2026-11-23 | https://apify.com/pampa-data/seo-on-page-audit |
| RSS Feed Reader and Atom Parser (with Feed Finder) | `actors/rss-feed-reader` | 2026-11-24 | https://apify.com/pampa-data/rss-feed-reader |
| PDF Text Extractor: PDF to Text, Markdown and Metadata | `actors/pdf-text-extractor` | 2026-11-25 | https://apify.com/pampa-data/pdf-text-extractor |
| Image Converter and Resizer (WebP, AVIF, JPEG, PNG) | `actors/image-converter` | 2026-11-26 | https://apify.com/pampa-data/image-converter |
| Favicon and Logo Extractor | `actors/favicon-logo-extractor` | 2026-11-27 | https://apify.com/pampa-data/favicon-logo-extractor |
| Website Screenshot Generator (full page, mobile, PDF) | `actors/website-screenshot-generator` | 2026-11-30 | https://apify.com/pampa-data/website-screenshot-generator |
| Image OCR Text Extractor (26 languages) | `actors/image-ocr-text-extractor` | 2026-12-01 | https://apify.com/pampa-data/image-ocr-text-extractor |
| Bulk File Downloader (URLs or dataset links to files or ZIP) | `actors/bulk-file-downloader` | 2026-12-02 | https://apify.com/pampa-data/bulk-file-downloader |
| Website Contact and Social Links Finder (company level) | `actors/contact-social-links-finder` | 2026-12-03 | https://apify.com/pampa-data/contact-social-links-finder (private until published) |
| Bulk Lighthouse Audit (Core Web Vitals and PageSpeed) | `actors/bulk-lighthouse-audit` | 2026-12-04 | private until published |
| ATS Jobs Search (Greenhouse, Lever, Ashby, Workable index, idea 28) | `actors/ats-jobs-search` | 2026-12-07 | https://apify.com/pampa-data/ats-jobs-search |
| Website to Markdown Crawler for LLM, RAG and llms.txt (idea 29) | `actors/website-markdown-crawler` | 2026-12-08 | https://apify.com/pampa-data/website-markdown-crawler (private until published) |
| Google Play Apps Scraper (details, developer and category pages) | `actors/google-play-scraper` | 2026-12-09 | https://apify.com/pampa-data/google-play-scraper (private until published) |
| Domain Authority Checker (Common Crawl web graph, idea 33) | `actors/domain-authority-checker` | 2026-12-11 | https://apify.com/pampa-data/domain-authority-checker (private until published) |

## Rejected

| Idea | Why |
| --- | --- |
| Product Hunt, Kickstarter and Udemy scrapers | Good demand (Product Hunt leader 174 users, Udemy 129) but all three answer plain requests with a Cloudflare challenge (403); would need bypassing (2026-11-16). |
| Coursera courses scraper | coursera.org robots.txt disallows `/api/` (2026-11-16). |
| Bing search, Meetup, Vinted and Bluesky scrapers | Bing and Meetup terms forbid automated scraping, Vinted sits behind bot protection, Bluesky posts are personal data (2026-11-16). |
| Similarweb traffic scraper | data.similarweb.com returns 403 to automated requests; getting around it would break their terms (2026-11-10). |
| Wayback Machine snapshot scraper | web.archive.org resets connections from our cloud environment (2026-11-10). |
| Trustpilot and Google Play review scrapers | Reviews carry reviewer names (personal data) and leaders already charge $0.0001 to $0.0006 per review (2026-11-10). |
| YouTube transcript scraper | YouTube terms forbid automated access and it blocks datacenter IPs; would need bypassing (2026-11-10). |
| Mercado Libre listings scraper | Big demand (top Actor 437 users) but the API returns 403 without a token and listing pages redirect to an account-verification wall (2026-11-12). |
| Google Ads Transparency scraper | Big demand (1,652 users) but the RPC endpoints redirect plain requests to Google's "sorry" captcha page (2026-11-12). |
| Craigslist scraper | Plain requests work, but posts are by private people and Craigslist has sued scrapers (2026-11-12). |
| Google Patents scraper | patents.google.com robots.txt disallows the `/xhr` search endpoint; leader has only 55 users (2026-11-12). |
| Amazon autocomplete (part of Keyword Suggestions) | completion.amazon.com robots.txt disallows all paths and Amazon's Conditions of Use forbid robots and data extraction; the Actor ships with Google, YouTube and Bing only (2026-11-12). |
| Domain Availability and WHOIS Checker (RDAP) | RDAP answers plain requests, but Verisign's RDAP terms (.com/.net, most of the demand) forbid using the data to "enable high volume, automated, electronic processes" except as reasonably necessary to register domains. A paid bulk checker is exactly that (2026-11-13). |
| Y Combinator companies directory | ycombinator.com robots.txt disallows `/companies?*` (the filtered directory) and the leaders sell founder emails; leader memo23 has 68 users (2026-11-19). |
| Remote Jobs Aggregator (Himalayas, Remotive, Remote OK, Arbeitnow, Jobicy) | The APIs answer plain requests, but the terms of the main sources forbid passing their jobs to third parties: Himalayas API terms (section 113c) ban giving jobs to "other job boards, aggregators"; Remotive's API notice bans submitting jobs to third-party sites and its robots.txt disallows `/api/*`; Jobicy's terms forbid reselling or redistributing its content without written consent. Remote OK (about 100 recent jobs) and Arbeitnow (mostly German onsite jobs, website terms say non-commercial) alone are too thin for a paid Actor (2026-11-17). |
| SmartRecruiters and Recruitee sources (part of ATS Jobs Search) | api.smartrecruiters.com robots.txt disallows everything except LinkedInBot. Recruitee's careers API answers today, but its docs say a token becomes mandatory on 10 February 2027 and it then returns 401 without one. The Actor ships with Greenhouse, Lever, Ashby and Workable (2026-12-07). |
| Substack Newsletter Posts Scraper | The `/api/v1/archive` endpoint answers plain requests and robots.txt allows it, but Substack's Terms of Use (Acceptable Use Policy) forbid using Substack in a way that "crawls, scrapes, or spiders any page, data, or portion of Substack (through use of manual or automated means)" and copying or storing "any significant portion of the content". A paid post scraper is exactly that. Publications' public RSS feeds stay usable through idea 9 (RSS and Atom Feed Reader) (2026-11-18). |
