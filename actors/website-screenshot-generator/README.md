## Website Screenshot Generator: Full Page, Mobile, PDF

**Take screenshots of websites in bulk.** Paste a list of URLs and get a **PNG, JPEG, WebP or PDF** of each page on
**desktop, laptop, tablet or phone**, either the visible window or the **full scrolling page**, with a **download link**
for every file. Cookie and consent banners are **hidden automatically**. Pay **$3 per 1,000 screenshots**; pages that
fail are free.

It runs a real Chromium browser (Playwright), so pages look the way your visitors see them: web fonts, images, lazy
sections and JavaScript apps included.

Use it to:

- **monitor websites visually**: daily screenshots of your pages or your competitors' home and pricing pages,
- **build thumbnails and previews** for directories, link previews, dashboards and reports (`outputWidth: 400`),
- **check responsive design**: the same URL on desktop, iPad, iPhone and Android in one run,
- **archive pages as evidence** for SEO, compliance or ad checks, with page title, HTTP status and time stamp,
- **feed AI and vision models** with page images, or save pages as **PDF** for reading and printing,
- **capture one element only**: a header, a pricing table or a product card (`elementSelector: "#pricing"`).

### What data you get

One row per URL and device, plus the file itself:

| Field | Example | Meaning |
| --- | --- | --- |
| `screenshotUrl` | `https://api.apify.com/v2/key-value-stores/.../records/apify.com-desktop.png` | Download link of the screenshot or PDF |
| `key` | `apify.com-desktop.png` | File name in the run's key-value store (from the URL and device) |
| `url`, `finalUrl` | `https://apify.com/` | The URL you entered and the one after redirects |
| `statusCode` | `200` | HTTP status of the page |
| `title` | `Apify: Full-stack web scraping and data extraction platform` | Page title |
| `device`, `deviceLabel` | `phone`, `Phone (iPhone) 390x844` | Device preset used |
| `viewportWidth`, `viewportHeight` | `390`, `844` | Browser window size in CSS pixels |
| `fullPage`, `pageHeight` | `true`, `12810` | Full-page capture and the page's total height |
| `clippedAtMaxHeight` | `false` | The page was taller than `maxHeight` and was cut there |
| `format`, `width`, `height`, `bytes` | `png`, `780`, `25620`, `1519616` | File format, size in pixels (2x on phone and tablet) and bytes |
| `loadTimedOut` | `false` | The page was still loading (ads, trackers) when it was captured |
| `loadTimeMs`, `takenAt` | `5900`, `2026-11-30T12:52:24.815Z` | Time taken and when |

The files are in the run's key-value store (Output tab, **Screenshot files**). Pages that could not be captured are
listed in the `FAILED` record with the reason, and are **not charged**.

### How to use it

1. Paste your URLs (one per line; `example.com` works).
2. Pick one or more devices, full page or not, and the file format.
3. Run it, then open the **Screenshots** table or download the files from the **Output** tab.

Example input:

```json
{
    "urls": ["https://apify.com", "https://en.wikipedia.org/wiki/Screenshot"],
    "devices": ["desktop", "phone"],
    "fullPage": true,
    "format": "webp",
    "quality": 80,
    "hideCookieBanners": true,
    "hideSelectors": ["#intercom-container"]
}
```

Example output row:

```json
{
    "url": "https://en.wikipedia.org/wiki/Screenshot",
    "finalUrl": "https://en.wikipedia.org/wiki/Screenshot",
    "statusCode": 200,
    "title": "Screenshot - Wikipedia",
    "screenshotUrl": "https://api.apify.com/v2/key-value-stores/sWG0B8MTNSuYfLdTp/records/en.wikipedia.org-wiki-Screenshot-desktop.png",
    "key": "en.wikipedia.org-wiki-Screenshot-desktop.png",
    "device": "desktop",
    "deviceLabel": "Desktop 1920x1080",
    "viewportWidth": 1920,
    "viewportHeight": 1080,
    "fullPage": true,
    "pageHeight": 4720,
    "clippedAtMaxHeight": false,
    "format": "png",
    "width": 1920,
    "height": 4720,
    "bytes": 372736,
    "loadTimedOut": false,
    "loadTimeMs": 2600,
    "takenAt": "2026-11-30T12:52:27.423Z"
}
```

### Options

| Option | Default | What it does |
| --- | --- | --- |
| `devices` | `["desktop"]` | `desktop` 1920x1080, `laptop` 1366x768, `tablet` iPad 820x1180 at 2x, `phone` iPhone 390x844 at 2x, `android` 412x915 at 2x |
| `fullPage` | `false` | Whole scrolling page instead of the visible window; the page is scrolled first so lazy images load |
| `format` | `png` | `png`, `jpeg`, `webp` or `pdf` (A4, backgrounds kept) |
| `quality` | `80` | JPEG and WebP quality |
| `outputWidth` | none | Scale the image down to this width (thumbnails) |
| `hideCookieBanners` | `true` | Hide OneTrust, Cookiebot, Usercentrics, Didomi, Sourcepoint, Quantcast, CookieYes, Complianz and custom consent layers |
| `hideSelectors`, `customCss` | none | Hide your own elements (chat widgets, pop-ups) or add CSS |
| `waitUntil`, `delayMs` | `load`, `500` | When to capture; the load wait is capped at 10 s (20 s for network idle) |
| `waitForSelector` | none | Wait until an element is visible; if it never shows up the URL fails and is not charged |
| `elementSelector` | none | Capture only the first matching element |
| `darkMode` | `false` | Ask for the site's dark theme (`prefers-color-scheme: dark`) |
| `viewportWidth`, `viewportHeight` | preset | Custom window size |
| `maxHeight` | `15000` | Cut very long full-page captures at this height (CSS pixels) |
| `blockAds` | `true` | Block common ad, analytics and tracking networks for faster, cleaner pages (turn off to keep ads) |
| `blockVideos` | `true` | Do not load video and audio files; background videos show their poster image |
| `captureErrorPages` | `false` | Also capture (and charge) pages that answer 404, 500 and similar |
| `keyPrefix` | none | Put text in front of every file name, like `2026-12-01-` |
| `timeoutSecs`, `maxConcurrency` | `30`, auto | Time per page and pages at the same time (auto: one per 2 GB of memory) |

### Pricing

**$3 per 1,000 screenshots** ($0.003 each), pay per result. One screenshot is one URL on one device, so 100 URLs on
desktop and phone are 200 screenshots ($0.60). There is no start fee. Pages that fail (DNS errors, timeouts, HTTP
errors, bot protection, a missing selector) are free. You can set a maximum cost per run in the run options; the
Actor stops cleanly when it is reached.

### Limits and good to know

- **Bot protection is not bypassed.** Pages that answer with a Cloudflare or similar challenge, or with HTTP 403, are
  reported in `FAILED` and not charged. Some big news and shopping sites do this to cloud servers.
- Nothing is clicked or accepted on the page; cookie banners are only hidden in the picture.
- WebP images can be at most 16,383 px tall, so very long pages on 2x devices are cut there (`clippedAtMaxHeight`).
  Use PNG or JPEG for longer captures.
- Only public pages: no logins and no cookies of yours are used. Up to 5,000 URLs per run.
- More memory makes big runs faster: the default 2 GB runs 1 page at a time, 8 GB runs 4. Network errors and browser crashes are retried once.

### FAQ

**Can I take full-page screenshots of long pages?** Yes. Set `fullPage: true`. Pages are cut at `maxHeight` (15,000 px
by default) so endless feeds do not make giant files; raise it up to 30,000 px.

**How do I get mobile screenshots?** Pick `phone`, `android` or `tablet` in `devices`. These presets use the device's
screen size, pixel density, touch and mobile User-Agent, so sites serve their real mobile layout.

**Can I call it as a screenshot API?** Yes. Start the Actor through the Apify API, or from Make, Zapier or n8n, and read
the dataset: each row has a public `screenshotUrl` you can store or embed.

**Why is a URL in FAILED?** The reason is next to it: DNS error, timeout, HTTP error, bot protection or a missing
selector. Failed URLs are not charged.

### Related Actors

- [SEO On-Page Audit and Meta Tag Checker](https://apify.com/pampa-data/seo-on-page-audit): titles, meta tags, headings and issues of the pages you capture.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): which CMS, analytics and frameworks the sites use.
- [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank): rank and traffic trend of the sites in your list.
- [Image Converter and Resizer](https://apify.com/pampa-data/image-converter): convert and resize the screenshots further (AVIF, exact sizes).
- [PDF Text Extractor](https://apify.com/pampa-data/pdf-text-extractor): text and metadata of PDFs from URLs.
- [Image OCR Text Extractor](https://apify.com/pampa-data/image-ocr-text-extractor): read the text in your screenshots.
- [Favicon and Logo Extractor](https://apify.com/pampa-data/favicon-logo-extractor): favicon and logo of each site.
