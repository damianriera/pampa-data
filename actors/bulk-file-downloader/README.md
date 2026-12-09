## Bulk File Downloader: Download Files from URLs to Storage or ZIP

**Download files in bulk from a list of URLs, or from the links in another Actor's dataset.** Pay $1 per 1,000 files
(up to 5 MB each), with no subscription and no start fee.

Paste links to PDFs, images, Word and Excel files, CSV and JSON exports, audio, video or archives, and get every file
saved in Apify storage with its own **download link**, or all of them in **one ZIP file**. Each file is checked by its
first bytes, so you get its real type, size and **SHA-256 hash**, and web pages, login pages and "file not found"
pages are skipped instead of being saved as broken files.

Use it to:

- **download every file a scraper found**: product images, PDF reports, invoices, podcast episodes, app screenshots,
  company logos, dataset exports,
- **archive documents** with a checksum, for compliance or to detect changes later,
- **move files into your pipeline**: one stable link per file for Make, Zapier, n8n, Google Drive or S3 uploads,
- **hand a client one ZIP** with all files, named and sorted into folders the way you want.

### What data you get

One row per downloaded file:

| Field | Example | Meaning |
| --- | --- | --- |
| `url`, `finalUrl` | `https://arxiv.org/pdf/1706.03762` | The link you gave and the address after redirects |
| `fileName` | `1706.03762v7.pdf` | Original file name (from Content-Disposition or the URL) |
| `key`, `downloadUrl` | `1706.03762v7.pdf`, `https://api.apify.com/v2/key-value-stores/.../records/1706.03762v7.pdf?signature=...` | Where the file is saved and a link that downloads it |
| `zipPath`, `zipUrl` | `arxiv.org/1706.03762v7.pdf` | Path inside the ZIP and the ZIP's link, when you save as ZIP |
| `extension`, `contentType` | `pdf`, `application/pdf` | Real file type, read from the file's bytes (a PDF served as `download.php` is still a `.pdf`) |
| `bytes`, `sizeMb` | `2215244`, `2.113` | File size |
| `sha256` | `bdfaa68d89...` | SHA-256 checksum of the file |
| `statusCode`, `downloadedAt` | `200`, `2026-12-02T12:52:45Z` | HTTP status and time of download |
| `datasetItemIndex`, `datasetField` | `12`, `logoUrl` | With dataset input: which row and field the link came from |

Links that could not be downloaded are listed in the `FAILED` record of the run's key-value store with the reason
(HTTP 404, access denied, a web page, a filtered type, too large, timed out). **They are not charged.**

### How to use it

1. Paste the file links, one per line, or pick a dataset from one of your runs and type the field that holds the
   links (see below).
2. Choose **Save as**: separate files (one download link each), one ZIP, or both.
3. Optional: set a **file name template**, **file types to keep** and a **maximum file size**.
4. Run it. The **Overview** table has a download link per file; the **Files and ZIP** tab lists everything saved.

Example input:

```json
{
  "urls": [
    "https://arxiv.org/pdf/1706.03762",
    "https://upload.wikimedia.org/wikipedia/commons/4/47/PNG_transparency_demonstration_1.png",
    "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
  ],
  "saveAs": "zip",
  "zipName": "papers.zip",
  "fileNameTemplate": "{host}/{name}.{ext}"
}
```

### Download the files another Actor found

Pick the dataset of any run in **Or read the URLs from a dataset** and type the field name in **URL field**, as it
appears in the dataset's JSON view. The Actor gets read access to that one dataset only.

- Nested fields use dots: `enclosure.url`. Several fields use commas: `logoDownloadUrl, bestIconDownloadUrl`.
- A field can hold one link, a list of links, or objects with a `url` (for example `icons` or `images`).
- Inline `data:` images (for example SVG logos embedded in a page) are saved as files too, with no download.
- **Name field** (for example `domain` or `name`) gives you the `{field}` placeholder for file names.

Examples with other pampa-data Actors:

| Dataset from | URL field | Name field | You get |
| --- | --- | --- | --- |
| [Favicon and Logo Extractor](https://apify.com/pampa-data/favicon-logo-extractor) | `logo, bestIcon` | `domain` | Every company's logo and icon, named `stripe.com.svg` |
| [Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper) | `screenshotUrls, iconUrl` | `name` | All screenshots and icons of the apps |
| [RSS Feed Reader](https://apify.com/pampa-data/rss-feed-reader) | `enclosureUrl` | `title` | Podcast episodes or feed attachments |
| [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator) | `screenshotUrl` | `url` | All screenshots in one ZIP |

### File names

The **File name template** decides how files are named. Placeholders:

| Placeholder | Example | Meaning |
| --- | --- | --- |
| `{name}` | `annual-report` | Original file name without its extension |
| `{ext}` | `pdf` | Real file type |
| `{index}` | `007` | Position in your list, zero-padded so files sort in order |
| `{host}` | `arxiv.org` | Website the file came from |
| `{hash}` | `bdfaa68d8984` | First 12 characters of the SHA-256 (same file, same name) |
| `{field}` | `stripe.com` | Value of the dataset's name field |

A `/` makes folders inside the ZIP (`{host}/{name}.{ext}`); separate files use `_` instead, because key-value store
keys cannot have folders. Names are cleaned to letters, digits and `- _ . ( )`, and a repeated name gets `-2`, `-3`.

### Pricing

Pay per event, no start fee:

| Event | Price | When |
| --- | --- | --- |
| File downloaded | **$0.001** ($1 per 1,000 files) | Each file saved, first 5 MB included |
| Each extra 5 MB | **$0.002** | Each started 5 MB above the first 5 MB of a file |

Examples: 1,000 images of 300 KB cost **$1**. A 12 MB PDF costs $0.001 + 2 × $0.002 = **$0.005**. When you save
**both** separate files and a ZIP, the data is stored twice, so the extra-5-MB event counts twice.

Never charged: links that fail, web pages (with **Skip web pages** on), types you filtered out and files over your
maximum size; these stop after the first bytes. Set a maximum cost per run in the run options and the Actor stops
cleanly when it is reached, keeping the files saved so far.

### Limits and good to know

- Up to 10,000 links per run, files up to 2,000 MB each (default limit 100 MB), about 8 GB per run in total
  (the default **Maximum total size** is 5,000 MB).
- Public links only: no logins, cookies or captchas. Sites that block automated downloads (HTTP 403) are reported in
  `FAILED`. Links to your own Apify storage records work when they are public or signed (`?signature=...`).
- Up to 3 downloads at a time per website, so one site is not flooded; network errors, HTTP 429 and 5xx are retried
  twice with backoff.
- Files stay in the run's storage for the data retention of your plan. To keep them, set **Save to a named key-value
  store**.
- You are responsible for having the right to download and store the files you link to.

### FAQ

**Can it download files from a page, without the direct links?** No, it needs direct file links. Get them first with
a scraper (for example the [RSS Feed Reader](https://apify.com/pampa-data/rss-feed-reader) for podcast files, or the
[Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper) for screenshots) and pass its dataset here.

**Why was a link skipped as "a web page"?** The server answered with HTML instead of a file, usually a login page,
an error page or a page that links to the file. Turn off **Skip web pages** if you want to save HTML pages.

**How do I get the files into Google Drive, Dropbox or S3?** Use the `downloadUrl` of each row (or the `zipUrl`) in
Make, Zapier or n8n, or with the Apify integrations for those services.

**Is the type in `extension` trusted from the URL?** No. It is read from the file's first bytes (PDF, PNG, JPEG,
WebP, ZIP, Office files and others), so a link like `get.php?id=5` still ends up as `5.pdf`.

### Related pampa-data Actors

- [PDF Text Extractor](https://apify.com/pampa-data/pdf-text-extractor): text and metadata of the PDFs you downloaded.
- [Image Converter and Resizer](https://apify.com/pampa-data/image-converter): turn downloaded images into WebP, AVIF or
  JPEG at the size you need.
- [Image OCR Text Extractor](https://apify.com/pampa-data/image-ocr-text-extractor): read the text in downloaded images.
- [Favicon and Logo Extractor](https://apify.com/pampa-data/favicon-logo-extractor): find the logos and icons of a list
  of websites, then download them here.
- [Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper): app details with screenshot and icon links.
