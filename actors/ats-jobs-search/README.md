## ATS Jobs Search: Greenhouse, Lever, Ashby and Workable Jobs in One Search

**Search the open jobs of 9,000+ companies at once**, straight from their own career sites on **Greenhouse, Lever, Ashby and Workable**. Type a job title, pick locations, remote or not, and how recent, and get the newest matching jobs in one clean table. **$1.50 per 1,000 jobs**, no start fee, no subscription.

The index holds about **350,000 open jobs** and is refreshed **every day** from the companies' official job board feeds, so a search takes seconds instead of crawling thousands of boards yourself.

Use it to:

- build a niche job board or a daily job alert ("remote data engineer jobs posted today"),
- find companies that are hiring for a role you sell to (hiring signals for sales and recruiting agencies),
- research salaries, remote policies and hiring trends across thousands of employers,
- feed an AI agent, spreadsheet or Slack channel with fresh roles every morning.

### What data you get

| Field | Example | Meaning |
| --- | --- | --- |
| `company` | `Airbnb` | Company name (Greenhouse, Workable) or board name (Lever, Ashby) |
| `title` | `Senior Data Engineer` | Job title |
| `department`, `team` | `Engineering`, `Payments` | When the ATS has them |
| `location`, `locations` | `New York, NY` | Main location and every listed location |
| `country` | `US` | When the ATS gives it |
| `workplaceType`, `isRemote` | `remote`, `true` | `remote`, `hybrid` or `onsite` as the company marks it |
| `employmentType` | `Full-time` | As the ATS writes it |
| `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryInterval`, `salaryText` | `150000`, `190000`, `USD`, `year` | Only when the company publishes a range |
| `postedAt`, `updatedAt` | `2026-12-06T14:03:11.000Z` | When the job was first published |
| `url`, `applyUrl` | `https://jobs.ashbyhq.com/ramp/...` | Job page and application link on the company's own career site |
| `jobId`, `requisitionId` | `8365363` | Stable ids for de-duplication between runs |
| `ats`, `boardSlug` | `greenhouse`, `airbnb` | Where the job came from |
| `indexedAt` | `2026-12-07T06:12:40.000Z` | When the job was last seen on the company's board |

The columns are the same as in our [Company Jobs Scraper](https://apify.com/pampa-data/company-jobs-scraper), so you can mix both outputs. Recruiter names and contact details are never collected.

### How to use it

1. Type one or more **job title keywords**, for example `data engineer` or `product designer`. A keyword matches the start of words, so `engineer` also finds `Engineering Manager`.
2. Add filters if you want: words to exclude (`intern`, `senior`), **locations** (`London`, `Germany`, `Remote`), **workplace type** (remote, hybrid, onsite), **departments**, **only jobs with a published salary**, and **posted within the last N days**.
3. Run it. The newest jobs come first, up to **Maximum jobs**. Export to JSON, CSV or Excel, or call it from the API, Make, Zapier or n8n.
4. For a daily alert, schedule it every morning with **Posted within the last 1 day** and send the results to Google Sheets, Slack or email.

Example input:

```json
{
    "keywords": ["data engineer", "analytics engineer"],
    "excludeKeywords": ["intern"],
    "locations": ["Remote", "United States", "Canada"],
    "workplaceTypes": ["remote"],
    "postedWithinDays": 7,
    "maxResults": 500
}
```

After the run, the `SUMMARY` record shows when the index was updated, how many jobs it holds, how many matched and how many were saved.

### Pricing

**$0.0015 per job, which is $1.50 per 1,000 jobs.** There is no start fee: a search that finds 40 jobs costs 6 cents. Apify's free plan credit of $5 a month covers more than 3,000 jobs.

You pay only for the jobs saved to the dataset. Jobs removed by your filters are free. Set **Maximum jobs** or a maximum cost per run in Apify, and the Actor stops cleanly when it is reached.

### How it works

Once a day our own scheduled run reads the public job board feed of every company in the list: the same feeds Greenhouse, Lever, Ashby and Workable publish so companies can show jobs on their own websites. The jobs go into a shared index, and your run searches that index. That is why a search over tens of thousands of companies takes seconds and costs a fraction of what crawler-based job APIs charge.

### Limits

- Only companies in our index: about 9,000+ companies with at least one open job on Greenhouse, Lever, Ashby or Workable. To read any company's board live (and get Workday employers and full job descriptions), use [Company Jobs Scraper](https://apify.com/pampa-data/company-jobs-scraper).
- Greenhouse, Lever and Ashby companies are refreshed every day. Workable limits how fast its feeds can be read, so Workable companies are refreshed in turns, each one every few days. `indexedAt` tells you when each job was last seen; a job closed since then may still appear until its next refresh, and jobs not seen for 7 days are dropped.
- No full job descriptions, to keep searches fast and cheap. The `url` opens the full posting.
- Salary appears only when the company publishes it, which is common for US, UK and Canada jobs and on Greenhouse, Lever and Ashby. Workable feeds do not include salary.
- Lever and Ashby give the board name (`spotify`) instead of the full company name.

### FAQ

**Is this a LinkedIn or Indeed scraper?** No. It reads the companies' own career sites, the source that job sites copy from. Jobs appear here first, with the original apply link and the published pay range, and without login walls.

**Which companies are included?** Companies whose career page runs on Greenhouse, Lever, Ashby or Workable and that we found on the public web. Filter by **Only these companies** to search a few of them, using the names you see in results or their career page links.

**How do I get only new jobs every day?** Schedule the Actor daily with **Posted within the last 1 day**. Use `jobId` with `ats` to skip jobs you already have.

**Can I use it for sales leads?** Yes, as hiring signals: a company opening several data engineering roles is likely buying data tools. The Actor returns company and job data only, never people's names or emails.

**Why is a company missing?** Either it uses another ATS (Workday, SmartRecruiters, custom sites) or it is not in our list yet. Company Jobs Scraper reads any Greenhouse, Lever, Ashby or Workday board you give it.

### Related Actors

- [Company Jobs Scraper](https://apify.com/pampa-data/company-jobs-scraper): every open job of the companies you choose, live, with full descriptions and Workday support.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): which tools the hiring companies use on their websites.
- [Website Popularity Rank Checker](https://apify.com/pampa-data/website-popularity-rank): popularity rank and trend of the companies' websites, to size the employers you find.
- [Google Trends Scraper](https://apify.com/pampa-data/google-trends-scraper): search interest for roles or skills over time.
