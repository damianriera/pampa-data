# Changelog

## 0.1 (2026-12-22)

- Parallel websites are now capped to what fits in the run's memory (about 12 at the default 256 MB), so a high
  "Parallel websites" value no longer risks running out of memory. An empty website list is rejected before the run starts.

## 0.1 (2026-12-03)

- First version: company social profiles (LinkedIn, X, Facebook, Instagram, YouTube, TikTok, GitHub, Pinterest, Threads,
  Discord, Telegram), role-based emails, phones, schema.org address and legal name, and contact, about and legal notice
  page links for up to 5,000 websites per run, reading up to 10 pages per site with robots.txt respected. Personal
  emails and profiles are dropped.
