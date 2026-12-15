## App Store Top Charts Tracker: iOS App Rankings

**Track the Apple App Store top charts in any country**: the top free and top paid iPhone apps, up to 100 ranks each, with **rank changes since your last run**, rating, rating count, price, category and last update. Pay $0.30 per 1,000 chart rows, with no login.

It reads **Apple's official top charts feed** (the RSS Feed Generator of Apple Marketing Tools) and **Apple's official Lookup API**, so there is no browser, no scraping of the App Store website and no blocked pages. A top 100 chart costs $0.03.

Use it to:

- **track your app's chart rank** in 170+ countries every day, and see where it entered or left the top 100,
- spot **new apps climbing the charts** (`isNewEntry`, `rankChange`) for market research, investing or app-idea hunting,
- compare **top paid app prices** across countries in one run,
- build daily App Store ranking datasets for dashboards, Google Sheets, Make, n8n or Zapier.

### What data you get

One row per app and rank, for each country and chart.

| Field | Example | Meaning |
| --- | --- | --- |
| `country`, `chart`, `chartTitle` | `us`, `top-free`, `Top free apps` | Which chart the row is from |
| `rank` | `3` | Rank in the chart (1 to 100) |
| `previousRank`, `rankChange`, `isNewEntry` | `7`, `4`, `false` | Rank on your previous run; positive change = moved up |
| `previousRunAt` | `2026-12-14T08:00:03Z` | When the previous run read this chart |
| `appId`, `bundleId` | `6448311069`, `com.openai.chat` | Stable ids |
| `name`, `developer`, `developerId`, `url` | `ChatGPT`, `OpenAI` | App, developer and App Store link |
| `price`, `currency`, `formattedPrice` | `0`, `USD`, `Free` | Price in that country's store |
| `rating`, `ratingCount` | `4.85`, `5214388` | Average rating and number of ratings in that country |
| `primaryGenre`, `genres` | `Productivity` | App Store category |
| `version`, `currentVersionReleaseDate`, `releaseDate` | `1.2026.343` | Current version, last update, first release |
| `contentRating`, `fileSizeMB`, `minimumOsVersion` | `12+`, `112.4`, `17.0` | Age rating, size, required iOS |
| `sellerName`, `developerWebsite` | `OpenAI OpCo, LLC` | Seller and website |
| `iconUrl`, `iconUrl512` | `https://is1-ssl.mzstatic.com/...` | App icon (100 px and 512 px) |
| `categoryRank` | `2` | Only with a category filter: position among the kept apps |
| `chartUpdatedAt`, `scrapedAt` | `2026-12-15T12:53:07Z` | When Apple updated the chart and when we read it |

Apps that were in the chart on your previous run and are not any more go to the free `DROPPED_OUT` record, with their old rank.

### How to use it

1. Add the **countries** (two-letter codes like `us`, `gb`, `de`, `br`, `ar`, `jp`).
2. Pick the **charts** (top free, top paid) and how many **ranks** to read (up to 100).
3. Optional: keep only some **categories** (for example `Games` or `Finance`), or only **your own and competitors' apps**.
4. Run it, then **schedule it daily** in Apify: each row then shows how the app moved since the day before.

Example input:

```json
{
    "countries": ["us", "gb", "de", "br"],
    "charts": ["top-free", "top-paid"],
    "maxRank": 100,
    "categories": [],
    "apps": [],
    "includeAppDetails": true,
    "compareWithPreviousRun": true
}
```

To track only your app and two competitors in 40 countries, put their App Store links in `apps`: the whole chart is still read (for free), only their rows are saved and charged, and `SUMMARY` lists the countries where each one is not in the top 100.

### How rank changes work

The Actor keeps each chart it reads in a named key-value store of **your own** Apify account (`pampa-data-app-store-top-charts`), under the tracker name you choose (`stateKey`, default `default`). The next run compares with it. Use a different tracker name for each separate schedule so their histories do not mix. On the first run the change fields are empty.

### Pricing

You pay per chart row in the results: **$0.30 per 1,000 rows** ($0.03 for a full top 100). Rows filtered out by category or app, failed countries and the `SUMMARY`, `DROPPED_OUT` and `FAILED` records are free. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

### Speed

Each chart is one call, and the app details for a whole chart are one more call. Apple asks for about 20 Lookup calls a minute, so 50 countries with both charts take about 5 minutes; without app details about 1 minute.

### Limits

- Apple's official feed has the **top free and top paid iPhone app** charts, up to **100 ranks**. It does not have the top grossing chart, iPad or Mac charts, or category charts. The category filter keeps apps of that category from the overall top 100; it is not Apple's own category chart.
- Apple refreshes the charts several times a day; `chartUpdatedAt` shows when.
- Apple's feed sometimes answers slowly or with a 504 error; the Actor retries and lists a chart in `FAILED` only if it still fails.
- Icons and app data are Apple's; Apple's terms ask that they be used to promote the apps shown.

### FAQ

**Do I need an Apple account or API key?** No. Both Apple sources are public.

**Which countries work?** Every App Store country (about 175). An unknown code is listed in `FAILED` and not charged.

**Why not the top grossing chart?** Apple only offers it on the App Store website, whose terms do not allow automated reading, and in an old feed that Apple's robots.txt closes to automated tools. We only use sources Apple made for automated use, so the Actor keeps working.

**How do I see a rank history?** Schedule the Actor daily and send each run's dataset to one Google Sheet or database, or read `rank` by `appId`, `country` and `chart` across runs.

### Related Actors

- [Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper): full app details, keyword search ranks and every app of a developer.
- [Google Play Apps Scraper](https://apify.com/pampa-data/google-play-scraper): the same kind of app data for Android.
- [Google Trends Scraper](https://apify.com/pampa-data/google-trends-scraper): search interest for an app or category over time.
- [Keyword Suggestions Scraper](https://apify.com/pampa-data/keyword-suggestions-scraper): keyword ideas for App Store optimization.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): what the app makers' websites run on.
