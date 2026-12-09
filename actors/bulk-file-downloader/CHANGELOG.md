# Changelog

## 0.1 (2026-12-02)

- First version: download up to 10,000 file URLs, or the links in another run's dataset (nested fields, lists and
  objects with a url), into the key-value store with a download link per file, into one ZIP (with folders), or both.
  Real file type from the first bytes, SHA-256, file name templates, type filters (extensions, MIME types, groups),
  inline data: URIs saved as files, web pages skipped, size and total size limits, retries with backoff, failures in the FAILED record and not charged.
