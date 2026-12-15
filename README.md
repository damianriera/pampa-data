# pampa-data

Data tools published on the [Apify Store](https://apify.com/pampa-data) under the `pampa-data` account. Click an Actor name to open it on the Store and try it with a free Apify account.

| Actor | Folder | What it does |
| --- | --- | --- |
| [Google Trends Scraper](https://apify.com/pampa-data/google-trends-scraper) | [`actors/google-trends-scraper`](actors/google-trends-scraper) | Interest over time, by region, related queries/topics, and Trending Now. |
| [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank) | [`actors/website-popularity-rank`](actors/website-popularity-rank) | Tranco top 1M rank, rank history and trend, optional homepage info, for up to 10,000 domains. |
| [Company Jobs Scraper](https://apify.com/pampa-data/company-jobs-scraper) | [`actors/company-jobs-scraper`](actors/company-jobs-scraper) | Open jobs of any company from Greenhouse, Lever, Ashby and Workday career boards, in one schema, with filters. |
| [Keyword Suggestions Scraper](https://apify.com/pampa-data/keyword-suggestions-scraper) | [`actors/keyword-suggestions-scraper`](actors/keyword-suggestions-scraper) | Google, YouTube and Bing autocomplete suggestions with A to Z, question and custom modifier expansion. |
| [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector) | [`actors/website-tech-stack-detector`](actors/website-tech-stack-detector) | CMS, ecommerce, analytics, frameworks, CDN, hosting, payments and e-mail provider of up to 5,000 websites, from 7,700+ open fingerprints. |
| [Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper) | [`actors/app-store-scraper`](actors/app-store-scraper) | App Store search results, app details (price, rating, version, size, genres) and developer apps in any country, from Apple's official API. |
| App Store Top Charts Tracker | [`actors/app-store-top-charts`](actors/app-store-top-charts) | Apple App Store top free and top paid charts (up to 100 ranks) in any country from Apple's official feed, with app details and rank changes since the last run. |
| [Google Play Apps Scraper](https://apify.com/pampa-data/google-play-scraper) | [`actors/google-play-scraper`](actors/google-play-scraper) | Google Play app details (price, rating, star histogram, installs, version, genre) by link or package name, developer page or category page, in any country. |
| [SEO On-Page Audit and Meta Tag Checker](https://apify.com/pampa-data/seo-on-page-audit) | [`actors/seo-on-page-audit`](actors/seo-on-page-audit) | Status, redirects, title and meta description, canonical, noindex, robots.txt, hreflang, headings, Open Graph, JSON-LD and issues for a list of URLs or a whole sitemap. |
| [RSS Feed Reader and Atom Parser](https://apify.com/pampa-data/rss-feed-reader) | [`actors/rss-feed-reader`](actors/rss-feed-reader) | Items of any RSS, Atom or JSON feed (or the feed found from a website) with dates, authors, images, podcast audio, keyword and date filters and dedup. |
| [PDF Text Extractor](https://apify.com/pampa-data/pdf-text-extractor) | [`actors/pdf-text-extractor`](actors/pdf-text-extractor) | Text (plain or Markdown with headings), text per page and metadata of PDFs from URLs; scanned PDFs flagged and not charged. |
| [Image Converter and Resizer](https://apify.com/pampa-data/image-converter) | [`actors/image-converter`](actors/image-converter) | Bulk convert and resize images from URLs to WebP, AVIF, JPEG or PNG, with download links and the space saved. |
| [Favicon and Logo Extractor](https://apify.com/pampa-data/favicon-logo-extractor) | [`actors/favicon-logo-extractor`](actors/favicon-logo-extractor) | Favicon, high-resolution icon, company logo (JSON-LD, header or inline SVG), og:image and brand colors of up to 5,000 websites, with real image sizes and optional download. |
| [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator) | [`actors/website-screenshot-generator`](actors/website-screenshot-generator) | Bulk screenshots of URLs on desktop, tablet and phone, viewport or full page, PNG/JPEG/WebP/PDF, cookie banners hidden. |
| [Image OCR Text Extractor](https://apify.com/pampa-data/image-ocr-text-extractor) | [`actors/image-ocr-text-extractor`](actors/image-ocr-text-extractor) | Text from images by URL with Tesseract OCR in 26 languages: full text, lines and words with confidence and bounding boxes; images without text not charged. |
| [Bulk File Downloader](https://apify.com/pampa-data/bulk-file-downloader) | [`actors/bulk-file-downloader`](actors/bulk-file-downloader) | Download files from a list of URLs or another run's dataset to the key-value store or one ZIP, with real file type, SHA-256, name templates and type and size filters. |
| [Website Contact and Social Links Finder](https://apify.com/pampa-data/contact-social-links-finder) | [`actors/contact-social-links-finder`](actors/contact-social-links-finder) | Company LinkedIn, X, Facebook, Instagram, YouTube, TikTok and GitHub pages, role emails, phones, address and contact page of up to 5,000 websites; personal data left out. |
| [Bulk Lighthouse Audit](https://apify.com/pampa-data/bulk-lighthouse-audit) | [`actors/bulk-lighthouse-audit`](actors/bulk-lighthouse-audit) | Google Lighthouse on a list of URLs, mobile or desktop: performance, accessibility, best practices and SEO scores, Core Web Vitals, top issues with savings, HTML reports and optional real-user CrUX data. |
| [ATS Jobs Search](https://apify.com/pampa-data/ats-jobs-search) | [`actors/ats-jobs-search`](actors/ats-jobs-search) | One search over the open jobs of thousands of companies on Greenhouse, Lever, Ashby and Workable (daily index): title keywords, location, remote, department, salary and date filters. |
| [Website to Markdown Crawler](https://apify.com/pampa-data/website-markdown-crawler) | [`actors/website-markdown-crawler`](actors/website-markdown-crawler) | Crawl a website, sitemap or URL list into clean main-content Markdown and text for LLMs and RAG, with heading chunks, token counts, llms.txt and llms-full.txt. |
| [Domain Authority Checker](https://apify.com/pampa-data/domain-authority-checker) | [`actors/domain-authority-checker`](actors/domain-authority-checker) | Open 0-100 authority score, referring domains, harmonic centrality and PageRank ranks of up to 100,000 domains from the Common Crawl web graph (quarterly index), plus Tranco rank. |
| Shopify Store Analyzer | [`actors/shopify-store-analyzer`](actors/shopify-store-analyzer) | Tells which of up to 5,000 domains run Shopify and returns one row per store: location, currency, ships-to, product count, vendors, price range, new products, theme, installed apps and social profiles. |

## Working on an Actor

```bash
cd actors/google-trends-scraper
npm install
npm test            # unit tests against saved Google responses
npm run test:live   # one real request to Google Trends
```

Run it locally with an input file:

```bash
mkdir -p storage/key_value_stores/default
echo '{"searchTerms":["coffee, tea"],"geo":"US","proxyConfiguration":{"useApifyProxy":false}}' \
  > storage/key_value_stores/default/INPUT.json
npm start
```

## Publishing

Merging to `main` runs the **Deploy** workflow (`.github/workflows/deploy.yml`): every Actor folder that changed is
pushed to Apify with `apify push` and built. It needs the repository secret `APIFY_TOKEN`; without it the job only logs
a notice. You can also run it by hand from the Actions tab, for one Actor or all of them.

`apify push` creates the Actor on Apify the first time. Pricing (pay-per-event, the built-in `apify-default-dataset-item`
event) and making the Actor public are one-time steps done through the Apify API or Console; see
[`.claude/skills/build-apify-actor/SKILL.md`](.claude/skills/build-apify-actor/SKILL.md).

## Pipeline

`BACKLOG.md` holds approved, proposed, built and rejected Actor ideas. Scheduled Claude sessions use it: Niche Scout
proposes ideas, Builder builds the approved ones, Daily Health watches runs, Pricing and Growth reviews prices and
listings, and Finance Pack prepares the monthly statement.
