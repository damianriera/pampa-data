## Image OCR: Extract Text from Images in Bulk (26 Languages)

**Bulk OCR: extract text from images by URL.** Paste links to screenshots, scanned documents, receipts, invoices,
product photos, signs or memes and get back the **text of each image**, plus every **line (and optionally every word)
with its confidence and bounding box**. Pay **$2 per 1,000 images with text**; images without text, broken links and
web pages are free.

It runs [Tesseract](https://github.com/tesseract-ocr/tesseract) OCR (through tesseract.js, Apache-2.0) inside the
Actor with **26 languages built in**: English, Spanish, Portuguese, French, German, Italian, Dutch, Polish, Swedish,
Danish, Norwegian, Finnish, Turkish, Russian, Ukrainian, Czech, Romanian, Hungarian, Vietnamese, Indonesian, Chinese
(Simplified and Traditional), Japanese, Korean, Arabic and Hindi. No external OCR API, no Google pages, no API key.

Use it to:

- **turn screenshots into searchable text** (app and web screenshots, social posts, chat captures),
- **read receipts, invoices, bank statements and forms** for bookkeeping or data entry,
- **extract text from product photos and labels** for catalogs and marketplaces,
- **index images and memes** by the words in them, or check images for unwanted text,
- **feed text from images into LLM, RAG or translation pipelines** from Make, Zapier, n8n or the API.

### What data you get

One row per image that contains text:

| Field | Example | Meaning |
| --- | --- | --- |
| `text` | `Mild Splendour of the various-vested Night!\nMother of wildly-working visions! hail!` | All text, lines separated by `\n` and paragraphs by a blank line |
| `confidence` | `93.8` | Average word confidence, 0 to 100 |
| `lineCount`, `wordCount`, `charCount` | `8`, `58`, `295` | Size of the text (characters without spaces) |
| `lines` | `[{ "text": "Mild Splendour of the various-vested Night!", "confidence": 95, "bbox": { "x0": 38, "y0": 34, "x1": 1294, "y1": 111 } }]` | Each line with its confidence and box in original image pixels |
| `words` | `[{ "text": "Mild", "confidence": 96.1, "bbox": {...} }]` | Each word, only with **Include words** |
| `languages` | `["eng"]` | Languages used |
| `imageFormat`, `imageWidth`, `imageHeight`, `imageBytes` | `png`, `1486`, `668`, `26854` | The image (size after EXIF rotation) |
| `url`, `finalUrl`, `fileName` | `https://tesseract.projectnaptha.com/img/eng_bw.png` | The URL you entered, the one after redirects, and the file name |

Images where no text is found, or that cannot be read, are listed in the `FAILED` record with the reason and are not
charged.

### How to use it

1. Paste image URLs in **Image URLs** (up to 10,000 per run).
2. Pick the **Languages** of the text (English by default) and, for photos or signs, the **Sparse text** layout.
3. Run it and export the table to JSON, CSV or Excel, or read it through the API.

Example input:

```json
{
    "urls": [
        "https://tesseract.projectnaptha.com/img/eng_bw.png",
        "https://raw.githubusercontent.com/naptha/tesseract.js/master/tests/assets/images/bill.png"
    ],
    "languages": ["eng"],
    "layout": "auto"
}
```

Example output item (lines shortened):

```json
{
    "url": "https://raw.githubusercontent.com/naptha/tesseract.js/master/tests/assets/images/bill.png",
    "fileName": "bill.png",
    "text": "FIRST CHEQUING\nLine of Credit 100,000.00 Rate 4.2000\n\nDate Description Number Debits Credits Balance\n\n01Aug2018 Clearing Cheque 4987 36.07 99,914.15 -\n...",
    "confidence": 87.6,
    "lineCount": 14,
    "wordCount": 92,
    "charCount": 576,
    "languages": ["eng"],
    "imageFormat": "png",
    "imageWidth": 957,
    "imageHeight": 307,
    "lines": [
        { "text": "FIRST CHEQUING", "confidence": 92, "bbox": { "x0": 32, "y0": 18, "x1": 174, "y1": 31 } }
    ]
}
```

### Options

| Option | Default | What it does |
| --- | --- | --- |
| **Languages** | English | Up to 5. Only one of Chinese, Japanese and Korean per run |
| **Layout** | Auto | `auto` (pages, screenshots), `singleColumn`, `singleBlock`, `singleLine` (one-line crops), `sparse` (scattered text in photos, signs, memes) |
| **Minimum line confidence** | 50 | Lines OCR is less sure about are dropped, which removes noise from photos and drawings. 0 keeps everything |
| **Include lines** | on | Text, confidence and box of each line |
| **Include words** | off | Text, confidence and box of each word (much larger output) |
| **Enlarge small images** | on | Images under 800 px are doubled before OCR, which reads small text much better |
| **Max file size / Max megapixels** | 20 MB / 40 MP | Bigger files are skipped and not charged |

### Pricing

- **$2 per 1,000 images with text** ($0.002 per image), no start fee.
- **Extra languages: $0.001 per image per language after the first.** Every language makes Tesseract run one more
  model over the image, so a run with English and Spanish costs $0.003 per image. Runs with one language (any of the
  26) never pay it.
- **Not charged:** images with no text, broken links, web pages, unsupported types (SVG, HEIC, BMP), files over the
  limits and invalid URLs. They are listed in the `FAILED` record with the reason.

Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

### How it works and limits

- Input formats: **JPEG, PNG, WebP, AVIF, GIF (first frame) and TIFF**. EXIF rotation is applied, so phone photos are
  read the right way up. Text rotated by 90 degrees inside the image is not detected yet.
- Tesseract reads printed text best: screenshots, documents and clear photos. Handwriting and stylized logos are
  usually not recognized.
- Speed: about 1 to 5 seconds per screenshot or page with one language at the default 1 GB memory; more memory gives
  more CPU (one OCR worker per 4 GB), and each extra language slows it down.
- Files in Apify key-value stores work through their public record link (the signed URL that Apify and other Actors
  give for a record).
- Polite downloads: at most 2 at the same time from one website. We do not get around a site's blocking: an image that
  answers 403 or a captcha is reported as failed and not charged.
- Only process images you have the right to use. The Actor does not store your images; the text is in your dataset.

### FAQ

**How accurate is it?** On clean screenshots and scans, confidence is usually 85 to 95% and the text is close to exact.
Use the `confidence` of each line to flag the parts to double-check. Low-quality photos give lower scores.

**Which layout should I use?** `auto` for anything that looks like a page. `sparse` for photos with a few words in
random places (shop signs, product packaging, memes). `singleLine` for crops that hold one line, like a caption or a
code.

**Can I OCR a scanned PDF?** Not directly yet. Use our [PDF Text Extractor](https://apify.com/pampa-data/pdf-text-extractor)
for PDFs with a text layer; it flags scanned PDFs so you know which ones need OCR.

**Can I use it from another Actor?** Yes. Pass the image URLs from its dataset (for example screenshot links), or chain
the two Actors in an Apify task or integration.

### Related Actors

- [PDF Text Extractor](https://apify.com/pampa-data/pdf-text-extractor): text, Markdown and metadata from PDFs.
- [Image Converter and Resizer](https://apify.com/pampa-data/image-converter): convert and resize the same images to WebP, AVIF, JPEG or PNG.
- [Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper): app screenshots to read text from.
- [SEO On-Page Audit and Meta Tag Checker](https://apify.com/pampa-data/seo-on-page-audit): audit the pages where your images live.
- [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator): capture web pages, then read their text here.
