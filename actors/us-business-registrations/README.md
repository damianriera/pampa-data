## US New Business Registrations & Company Search

**Get the LLCs and corporations registered in the last days in New York, Colorado, Oregon, Connecticut and Texas, straight from each state's official open data.** Pay $1 per 1,000 companies, with no subscription.

Every row is one company: **name, entity type, status, formation or registration date, street address, city, state, ZIP code, county, NAICS industry code** (Connecticut and Texas), the state's entity ID and a link to the state record where there is one.

Use it to:

- **build daily new-business lead lists**: brand-new companies need a bank, an accountant, insurance, a website, payroll, a logo, an office and software. Schedule it every morning and reach them first,
- **search companies by name** across five state registers at once (for example every company with "roofing" or "dental" in its name in Colorado),
- **filter by place and type**: new LLCs in ZIP codes starting 787 (Austin), new nonprofits in Brooklyn, new professional corporations in Denver,
- **watch your market**: how many new companies in your niche and region each week.

It is company-level data only. Names and contact details of registered agents, officers, CEOs, owners and other private people are never read into the results.

### What data you get

| Field | Example | Meaning |
| --- | --- | --- |
| `state`, `stateName` | CO, Colorado | The state register the company comes from |
| `entityId` | 20268524391 | The state's ID (NY DOS ID, CO entity ID, OR registry number, CT account number, TX taxpayer number) |
| `sosFileNumber` | 0806762076 | Texas only: the Secretary of State file number |
| `name` | DAREX VENTURES LLC | Company name as filed |
| `entityType` | Domestic Limited Liability Company | The state's entity type, spelled out |
| `entityCategory` | LLC | One of LLC, Corporation, Nonprofit, Partnership, LLP, Professional, Cooperative, Trust, Other |
| `foreign`, `jurisdiction` | false, CO | Whether it was formed in another state or country, and where |
| `status`, `active` | Good Standing, true | Status in the register |
| `formationDate` | 2026-12-21 | Date of formation or registration in the state |
| `street`, `street2`, `city`, `addressState`, `zip`, `country` | 2416 S GILPIN ST, DENVER, CO, 80210 | The company's address (see `addressType`) |
| `addressType` | principal office | Which address the state publishes: principal office, business address, service of process or taxpayer address |
| `county` | Bronx | New York and Texas |
| `mailingAddress` | 15 N Crossway, Old Greenwich, CT, 06870-2406 | Colorado and Connecticut, when on file |
| `naicsCode`, `naicsTitle` | 519290, Web Search Portals and All Other Information Services | Industry, Connecticut and Texas (when the company gave one) |
| `detailsUrl` | https://www.coloradosos.gov/biz/BusinessEntityDetail.do?masterFileId=... | The company's page on the state site (Colorado, Oregon, Texas) |
| `source`, `sourceDatasetUrl` | Colorado Department of State, ... | Where the row comes from |

### The five state registers

| State | Source | What it covers | New companies per week |
| --- | --- | --- | --- |
| New York | Department of State, Active Corporations (data.ny.gov) | Active corporations, LLCs, LPs, nonprofits; address for service of process | about 4,500 |
| Colorado | Department of State, Business Entities (data.colorado.gov) | Every entity since 1864, any status; principal and mailing address | about 3,500 |
| Oregon | Secretary of State, Active Businesses (data.oregon.gov) | Active entities, principal place of business (assumed business names left out) | about 1,500 |
| Connecticut | Secretary of the State, Business Registry (data.ct.gov) | Every entity, any status; business and mailing address, NAICS | about 1,000 |
| Texas | Comptroller, Active Franchise Taxpayers (data.texas.gov) | LLCs, corporations and partnerships registered for franchise tax; NAICS, county | about 9,000, listed 1 to 3 weeks after formation |

The states update these datasets every day or every few days. The `SUMMARY` record of each run lists the rows read per state.

### How to use it

1. Pick the **States**.
2. Set **Registered from** to a date (2026-12-01) or a period ("3 days", "2 weeks"). Leave it empty for a plain company search by name, city or ZIP code.
3. Optionally narrow it down with **Company name contains**, **Entity types**, **Cities** and **ZIP codes**.
4. Run it, then download the results as Excel, CSV or JSON, or send them to Google Sheets, a webhook or your CRM.

Example input, new LLCs and corporations in Austin and Denver from the last 2 weeks:

```json
{
    "states": ["TX", "CO"],
    "registeredFrom": "2 weeks",
    "entityCategories": ["LLC", "Corporation"],
    "cities": ["Austin", "Denver"],
    "maxResultsPerState": 1000
}
```

**Daily lead list**: create a task with `"registeredFrom": "3 days"` and `"onlyNew": true` and schedule it every morning. The Actor remembers which companies it already returned, so each new company comes (and is charged) once, and a late filing that appears a day later is still caught.

### Pricing

| Event | Price |
| --- | --- |
| Company in the dataset | **$0.001** ($1 per 1,000 companies) |

Rows dropped by your filters and states that fail are not charged. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

Other US business entity Actors on the Store charge $0.002 to $0.008 per record, often plus a fee per search.

### How it works and limits

- Plain requests to the states' official Socrata open data APIs. No scraping of state websites, no login, no proxies. Runs at 256 MB; a week of new companies from all five states takes seconds.
- Results are newest first in each state. **Max companies per state** stops each state at that number.
- Name keywords, cities, ZIP codes, dates and active status are filtered by the state API. Entity type and foreign entities are filtered by the Actor; a run reads at most 300,000 register rows per state.
- The address is the one the state publishes. In New York it is the address for service of process, which is often a registered agent's office rather than the business itself.
- Texas lists a company once it is set up for franchise tax, usually one to three weeks after formation, and some filings carry a future effective date (kept out by default because **Registered up to** defaults to today).
- New York and Oregon publish active entities only, so **Active companies only** changes nothing there.
- No phone numbers or emails: the registers do not publish them for most companies, and Connecticut's business email is often a private person's address, so we leave it out. Use our Website Contact and Social Links Finder on the company's website instead.

### FAQ

**How do I get a list of newly registered businesses?** Pick the states, set **Registered from** to "7 days" and run it. Schedule it daily with **Only companies not returned by an earlier run** on to get only the new ones each day.

**Can I search for a company by name?** Yes. Put words in **Company name contains** and leave **Registered from** empty to search the whole register. Each word matches anywhere in the name.

**Does it include officers, owners or registered agents?** No. It returns company-level data only. Where a state register lists people, their names are left out.

**Why these five states?** They publish their full business registers as open data with an API, updated daily, free to reuse. We add more states as they do the same.

**Is the data legal to use?** Yes. It is public record published by the states as open data (Colorado, Connecticut and Texas mark their datasets as public domain; New York's OPEN-NY terms allow any lawful reuse).

### Related Actors

- [Website Contact and Social Links Finder](https://apify.com/pampa-data/contact-social-links-finder): once a new company has a website, get its role emails, phones and social profiles.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): which CMS, shop, analytics and email tools a company's website uses.
- [Domain Authority Checker](https://apify.com/pampa-data/domain-authority-checker): an open 0-100 authority score for company websites.
- [Company Jobs Scraper](https://apify.com/pampa-data/company-jobs-scraper): open jobs of growing companies from their career boards.
- [Website Rank Checker](https://apify.com/pampa-data/website-popularity-rank): Tranco top 1M rank and trend of company websites.
