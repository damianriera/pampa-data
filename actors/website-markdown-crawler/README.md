## Website to Markdown Crawler for LLM, RAG and llms.txt

**Turn any website into clean Markdown for ChatGPT, Claude, RAG pipelines and AI agents.** Pay $0.80 per 1,000 pages.

Give a website, a docs folder, a sitemap or a list of URLs. The Actor crawls the pages, keeps only the **main content** (no menus, footers, cookie banners, sidebars or scripts) and returns one row per page with **Markdown, plain text, title, description, language, headings, word count and token estimate**. Turn on chunking to get the Markdown **split at headings into RAG-ready chunks**, each with its heading path and token count. Every run also saves an **`llms.txt`** index and an **`llms-full.txt`** file with the whole site in one Markdown document.

No browser, plain HTTP with polite crawling, so it is fast and cheap: **$0.80 per 1,000 pages**, no start fee, and pages that fail are not charged.

Use it to:

- **build a RAG knowledge base or vector store** from documentation, help centers and blogs (Pinecone, Qdrant, Weaviate, pgvector, LangChain, LlamaIndex),
- **give an LLM the whole docs of a library** in one `llms-full.txt` file for Claude Projects, ChatGPT, a custom GPT, Cursor or Windsurf,
- **create an `llms.txt`** for your own website,
- **feed AI agents and chatbots** with up-to-date content on a schedule,
- **archive or migrate content** to Markdown (Notion, Obsidian, static site generators),
- **analyse content** at scale: word counts, headings and publication dates of a competitor's blog.

### What data you get

One row per page:

| Field | Example | Meaning |
| --- | --- | --- |
| `url` | `https://crawlee.dev/js/docs/introduction/setting-up` | Page (after redirects) |
| `title`, `description` | `Setting up \| Crawlee for JavaScript`, `Your first steps into ...` | Title tag and meta description |
| `markdown` | `# Setting up\n\nTo run Crawlee on your computer ...` | Main content as GitHub-flavored Markdown: headings, lists, tables, fenced code with language, links |
| `text` | `Setting up\n\nTo run Crawlee ...` | The same content without formatting |
| `html` | `<h2>Prerequisites</h2><p>...` | Cleaned main-content HTML (optional) |
| `chunks` | `[{ "index": 0, "headingPath": ["Setting up", "Prerequisites"], "markdown": "...", "tokenEstimate": 212 }]` | Heading-based chunks for embeddings (optional) |
| `headings` | `[{ "level": 2, "text": "Prerequisites" }]` | Outline of the page |
| `wordCount`, `tokenEstimate` | `407`, `732` | Size of the content (tokens are estimated at about 4 characters each) |
| `language`, `canonicalUrl` | `en`, `https://crawlee.dev/...` | From the page's HTML |
| `publishedAt`, `modifiedAt` | `2025-03-10T00:00:00.000Z` | From article meta tags or JSON-LD, when the page has them |
| `depth`, `referrerUrl`, `requestedUrl`, `statusCode` | `1`, `https://crawlee.dev/js/docs/introduction` | Where the page was found |
| `extraction`, `crawledAt` | `readability` | How the main content was found, and when |

#### Files in the key-value store

- **`llms-full.txt`**: every page's Markdown in one file, each page followed by its source URL. Paste it into an LLM or upload it as a knowledge file (up to 40 MB per run).
- **`llms.txt`**: the list of pages with titles and descriptions, following the [llms.txt](https://llmstxt.org) format.
- **`FAILED`**: pages that were skipped or failed, with the reason (not charged).

### How to use it

1. Put a website or a docs folder in **Websites or pages**, for example `https://docs.example.com/` or `https://example.com/blog/`.
2. Pick a **Mode**: **Crawl** follows links, **Sitemap** reads the site's sitemap (fastest way to get a whole site), **URL list** fetches only your pages.
3. Set **Maximum pages**, and optionally URL patterns such as `**/docs/**` to include or `**/tag/**` to skip.
4. Run it, then download the dataset as JSON, CSV or Excel, open `llms-full.txt`, or call it from the API, LangChain, LlamaIndex, Make, Zapier or n8n.

Example input:

```json
{
    "startUrls": ["https://crawlee.dev/js/docs/introduction"],
    "crawlMode": "crawl",
    "maxPages": 200,
    "excludeUrlPatterns": ["**/api/**"],
    "chunkByHeading": true,
    "maxChunkTokens": 800
}
```

### Pricing

You pay per page saved: **$0.80 per 1,000 pages** ($0.0008 per page), no start fee. Not charged: pages that answer an error (404, 500), pages that block automated requests (401, 403, 429, 503), pages your robots.txt rules disallow, files that are not web pages (PDFs, images), pages that only render with JavaScript, pages with no text, and redirects to a page already saved. They are listed in the `FAILED` record. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

### How it works and limits

- **Main content extraction**: Mozilla Readability (the engine behind Firefox Reader View), with an automatic fallback to the page's `<main>` element for docs indexes and landing pages where Readability keeps too little. You can force either one, or keep the whole page, and remove extra elements with CSS selectors.
- **Clean Markdown for LLMs**: code blocks keep their indentation and language, tables become Markdown tables, heading anchor links (¶, #) and empty links are dropped, images are left out unless you want them.
- **Polite crawling**: robots.txt is always respected (including Crawl-delay), at most 3 requests at once per website, and only the websites you give are crawled. In Crawl mode the Actor stays inside the start folder by default.
- **Plain HTTP only, no browser**: pages that build their content with JavaScript (empty app shells) are reported as failed and not charged. Server-rendered sites (most docs, blogs, help centers, WordPress, Docusaurus, MkDocs, GitBook, Next.js and Nuxt sites with SSR) work.
- Some sites block automated requests; they are reported as failed and not charged. We do not try to get around a site's blocking.
- Up to 10,000 pages per run. Crawl your own sites freely; for other sites, use the text for your own analysis or AI tools and respect copyright.

### FAQ

**How is this different from a web scraper?** A scraper gives you fields you pick from each page. This Actor gives you the readable content of every page, cleaned and in Markdown, which is what LLMs, embeddings and RAG need.

**Can I make an llms.txt for my website?** Yes. Crawl your site (Sitemap mode is quickest) and download `llms.txt` and `llms-full.txt` from the run's key-value store, then put them at the root of your site.

**How do I load the output into LangChain or LlamaIndex?** Use the Apify dataset loader (`ApifyDatasetLoader` in LangChain, `ApifyActor` reader in LlamaIndex) and map `markdown` (or each item of `chunks`) to the document text and `url` and `title` to metadata.

**How big are the chunks?** You choose: 100 to 8,000 tokens (800 by default). Chunks follow the H1 to H3 headings, so each one is about a single topic, and a long section is split at paragraph breaks, never inside a code block.

**Does it work on sites that need JavaScript?** Only if the server sends the content in the HTML, which is the case for most documentation and content sites. App-like pages that render everything in the browser are reported and not charged.

### Related Actors

- [SEO On-Page Audit](https://apify.com/pampa-data/seo-on-page-audit): titles, meta descriptions, canonicals, noindex and headings of the same pages.
- [PDF Text Extractor](https://apify.com/pampa-data/pdf-text-extractor): text and Markdown from the PDF files the crawl skips.
- [RSS Feed Reader](https://apify.com/pampa-data/rss-feed-reader): new posts of a blog or news site, to crawl only what changed.
- [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator): screenshots of the same pages for multimodal models.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): which CMS or docs platform a site uses.
