# Changelog

## 0.2.0 (2026-12-09)

- Job alert mode: **Only new jobs** remembers jobs returned by earlier runs with the same filters (or the same **Alert name**) and skips them, so scheduled runs deliver and charge only new jobs.
- New `seniority` field and **Seniority** filter (intern, junior, mid, senior, lead, manager, director), estimated from the title.
- New `salaryYearlyMin` and `salaryYearlyMax` fields, a **Minimum yearly salary** filter and a **Salary currencies** filter.

## 0.1.0 (2026-12-07)

- First release: one search over the open jobs of thousands of companies that use Greenhouse, Lever, Ashby or Workable, from a shared index refreshed daily. Filters for title keywords, excluded words, locations, workplace type, department, company, source, published salary and posting age; newest jobs first; same schema as Company Jobs Scraper.
