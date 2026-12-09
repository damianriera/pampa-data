# Changelog

## 0.1.0 (2026-12-08)

- First release: crawl a website (same site, start folder, depth and page limits, include and exclude URL patterns), read its sitemap, or fetch a URL list, and return each page's main content as Markdown, plain text and optional cleaned HTML, with title, description, language, canonical URL, dates, headings, word count and token estimate. Optional heading-based chunks for RAG. llms.txt and llms-full.txt saved in the key-value store. Main content by Mozilla Readability with a fallback to the main element. robots.txt and Crawl-delay respected, at most 3 requests at once per website. Failed, blocked, disallowed, non-HTML and JavaScript-only pages are not charged.
