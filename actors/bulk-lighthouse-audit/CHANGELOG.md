# Changelog

## 0.2 (2026-12-09)

- Whole websites: audit pages from a domain's sitemap (robots.txt sitemaps or /sitemap.xml, indexes and .gz), with a
  page limit per site and an optional URL pattern.
- Performance budgets: `budgetPassed` and `budgetFailures` per row against your minimum scores and maximum metrics.
- Compare with the previous run: remembers each page's last audit in the user's own key-value store and adds
  `changes`, `previousAuditedAt` and a `regressed` flag; `SUMMARY` record with counts.

## 0.1 (2026-12-04)

- First version: Google Lighthouse 13.7 on a list of URLs, mobile and/or desktop; performance, accessibility, best
  practices and SEO scores; LCP, FCP, TBT, CLS, Speed Index, TTI, server response time, main-thread and JavaScript
  time, page weight and request count; top performance issues with estimated savings; failed accessibility,
  best-practice and SEO checks; Lighthouse HTML report (and optional JSON) saved with a link; optional real-user Core
  Web Vitals from the Chrome UX Report API with the user's own Google API key. HTTP errors, unreachable hosts and
  timeouts are reported in FAILED and not charged.
