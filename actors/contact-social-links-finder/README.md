## Website Contact & Social Links Finder (Company Level)

**Find the social media profiles and contact details of any company from its website, in bulk.** Pay $2 per 1,000 websites, with no subscription and no start fee.

Paste a list of company domains and get, for each one, the company's **LinkedIn company page**, **X (Twitter)**, **Facebook**, **Instagram**, **YouTube**, **TikTok**, **GitHub**, **Pinterest**, **Threads**, **Discord** and **Telegram** accounts, its **role-based emails** (info@, sales@, support@, kontakt@ ...), **phone numbers**, **postal address**, **legal name** and the links to its **contact**, **about** and **legal notice (Impressum)** pages. The Actor reads the homepage plus up to 9 of those pages on the same site, then merges everything into one clean row per company.

It is built for **company-level** data only. Personal email addresses (john.smith@), LinkedIn personal profiles (/in/) and people's social accounts linked from blog posts are **left out on purpose**, so the output is safe to use for B2B enrichment without collecting personal data.

Use it to:

- **enrich a lead or account list** in HubSpot, Salesforce, Pipedrive, Airtable or a spreadsheet with social profiles and a general contact email,
- **find the LinkedIn company page** of hundreds of companies at once (for LinkedIn ads matching or Sales Navigator lists),
- **build a directory** of agencies, shops, SaaS tools or local businesses with their contact page and phone,
- **check competitors' social presence**: which networks they use and where their contact and legal pages are,
- **audit your own sites** for missing or broken social links and schema.org Organization data.

### Enrich a Google Maps, directory or CRM export

Most people start with a list that already has a **website** column: a Google Maps or Yelp scrape, a trade show exhibitor list, a CRM export or a Crunchbase-style table. Copy that column into **Websites** (duplicates, `www.` and full URLs are fine), run the Actor, then join the result back to your list on `domain`. You get one row per company, with one column per social network, so it drops straight into a spreadsheet, HubSpot, Pipedrive or Clay without any cleanup.

From the API, Make, Zapier or n8n, pass the same list as `websites` and read the dataset when the run ends.

### Example output

A real row for `buffer.com` (shortened):

```json
{
    "domain": "buffer.com",
    "companyName": "Buffer",
    "linkedin": "https://www.linkedin.com/company/bufferapp",
    "twitter": "https://x.com/buffer",
    "facebook": "https://www.facebook.com/bufferapp",
    "instagram": "https://www.instagram.com/buffer",
    "youtube": "https://www.youtube.com/bufferapp",
    "threads": "https://www.threads.net/@buffer",
    "socialLinks": [{ "network": "linkedin", "url": "https://www.linkedin.com/company/bufferapp", "handle": "bufferapp" }]
}
```

And for `ghost.org`, where the site links the GitHub organization and a support mailbox: `"email": "support@ghost.org"`, `"github": "https://github.com/TryGhost"`, `"contactPageUrl": "https://ghost.org/contact/"`, and `"personalProfilesDropped": 11` (the staff and author accounts linked on its pages, left out on purpose).

### Why this and not a generic contact scraper

- **One clean row per company**, not one row per page or per link, so there is nothing to deduplicate.
- **Company data only**: personal emails and personal profiles are dropped and counted, which keeps your list GDPR-friendlier.
- **You pay only for results**: offline, blocked, JavaScript-only and empty websites are free.
- **Fast and light**: plain HTTP at 256 MB, about 100 to 150 websites a minute.

### What data you get

One row per website:

| Field | Example | Meaning |
| --- | --- | --- |
| `domain`, `url`, `companyName`, `legalName` | `stripe.com`, `Stripe`, `Stripe, LLC` | The website you asked for, its homepage after redirects, the company name and legal name (from schema.org data or the site name) |
| `email`, `emails` | `sales@stripe.com` | Role-based emails found on the pages, the site's own domain first, `info@`/`contact@`/`hello@`/`sales@` first |
| `phone`, `phones` | `1-844-733-8666`, `{ "phone": "...", "digits": "18447338666" }` | Phone numbers from `tel:` links and schema.org data, as written and as digits (`+` when international) |
| `linkedin`, `twitter`, `facebook`, `instagram`, `youtube`, `tiktok`, `github`, `pinterest`, `threads`, `discord`, `telegram` | `https://www.linkedin.com/company/stripe` | The company's main account on each network, normalized (x.com, www.linkedin.com/company/...), or `null` |
| `socialLinks` | `[{ "network": "youtube", "url": "https://www.youtube.com/@StripeDev", "handle": "@StripeDev" }]` | Every company account found, also secondary ones (a developer channel, a regional page) |
| `address`, `addressDetails` | `60 Anson Road #05-01, 079914 Singapore, SG` | Postal address from schema.org `Organization`/`LocalBusiness`, also split into street, city, region, postal code and country |
| `contactPageUrl`, `aboutPageUrl`, `legalNoticeUrl` | `https://stripe.com/contact` | Links to the contact, about and legal notice (Impressum, mentions légales, aviso legal) pages |
| `logo`, `description`, `vatId` | | From schema.org data, when the site publishes it |
| `pagesVisited`, `pagesSkippedByRobotsTxt`, `pageErrors` | | What the Actor read on the site |
| `personalEmailsDropped`, `personalProfilesDropped` | `2` | How many personal addresses and profiles were found and left out |

### How to use it

1. Paste the websites, one per line: `example.com`, `www.example.com` or a full URL.
2. Keep **Pages per website** at 5 (homepage, contact, legal notice, about and one more), or set 1 to read only the homepage when you mainly need social profiles.
3. Run it and export to JSON, CSV or Excel, or call it from the API, Make, Zapier or n8n. The **Overview** table has one column per network.

Example input:

```json
{
    "websites": ["stripe.com", "lemonade.com", "otto.de", "https://www.mailchimp.com/"],
    "maxPagesPerSite": 5,
    "includeEmails": true,
    "includePhones": true
}
```

Websites that cannot be read (offline, blocked, error pages, JavaScript-only pages) and websites with no contact data at all are listed in the `FAILED` record with the reason and are **not charged**.

### Pricing

You pay per website with at least one social profile, email, phone or address found: **$2 per 1,000 websites** ($0.002 each), however many pages the Actor reads on it. Failed, blocked and empty websites are free. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

### How it works and limits

- Plain HTTP requests, no browser: the homepage, then the contact, legal notice, about, locations and support pages it links to (the same page in other languages is read only once). When the homepage links no contact page, `/contact` is tried. It is fast and cheap: about 100 to 150 websites a minute with the default 256 MB memory (50 websites took 21 seconds in our test).
- Extra pages respect the site's `robots.txt` (you can turn that off). We never use proxies or try to get around blocking: sites behind bot protection (a "Client Challenge" or captcha page) are reported as failed and not charged. In our tests most business sites answered normally; some big retailers did not.
- Pages that show their content only with JavaScript (an empty page in plain HTML) are reported, not charged.
- Social accounts come from the page header and footer, schema.org `sameAs` and links whose handle matches the company name. Links to people's accounts in blog posts or testimonials are skipped. When a site links two accounts on one network, the main one is in the network column and all are in `socialLinks`.
- Emails come from `mailto:` links, schema.org data and the page text (also the `info [at] example [dot] com` style). Only role mailboxes are kept: an address is kept when its name is a function word (info, sales, support, press, jobs, kontakt, ventas ... in several languages), so `jane.doe@` and `jdoe@` are dropped. Emails hidden by Cloudflare's email protection are not decoded.
- Phone numbers come only from `tel:` links and schema.org data, not from free text, so you do not get order numbers or dates by mistake.

### FAQ

**How do I find the LinkedIn company page of a list of companies?** Paste their domains and read the `linkedin` column. It is the `linkedin.com/company/...` page the company itself links from its website, so it is the right company and not a name match.

**Does it return personal emails or employee names?** No. It is a company-level tool: addresses that look like a person's, LinkedIn `/in/` profiles and people's social accounts are counted in `personalEmailsDropped` and `personalProfilesDropped` but never returned. If you need personal contacts, you need their consent or another legal basis, and this Actor is not the tool for it.

**Why is the email empty for some companies?** Many companies publish only a contact form, not an address. You still get the `contactPageUrl`, phone and social profiles. Try `maxPagesPerSite` 8 to 10 for sites with separate support and press pages.

**Can I run it on thousands of websites?** Yes, up to 5,000 per run. Split bigger lists into several runs, or schedule it to refresh your list monthly and send the results to Google Sheets, Airtable or a webhook.

**Is it legal?** The Actor reads public pages that a company publishes to be contacted, follows robots.txt and returns company data only. How you use the data (for example for email outreach) must follow the laws that apply to you, such as GDPR, CAN-SPAM or CASL.

### Related Actors

- [Shopify Store Analyzer](https://apify.com/pampa-data/shopify-store-analyzer): for the Shopify stores in your list, product count, price range, new products, theme and installed apps.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): CMS, ecommerce platform, analytics, hosting and e-mail provider of the same websites.
- [Favicon and Logo Extractor](https://apify.com/pampa-data/favicon-logo-extractor): the logo, high-resolution icon and brand colors of each company.
- [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank): Tranco top 1M rank and trend for the same domains, to sort your list by size.
- [Company Jobs Scraper](https://apify.com/pampa-data/company-jobs-scraper): open jobs of the same companies from Greenhouse, Lever, Ashby and Workday, a strong buying signal.
- [SEO On-Page Audit and Meta Tag Checker](https://apify.com/pampa-data/seo-on-page-audit): titles, meta descriptions, Open Graph and structured data of the same sites.
- [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator): a screenshot of each homepage.
