## Google Play Scraper: Android App Details, Ratings, Installs

**A Google Play Store scraper for Android app data**, for app market research, ASO and competitor tracking. Pay $0.40 per 1,000 apps, with no login and no start fee.

Get **Google Play app details in bulk** for any country and language: paste app links or package names, a developer's page, or a category such as `GAME_PUZZLE` or `FINANCE`. Each app comes out as one clean row with name, developer, price, **rating, rating count and star histogram**, **installs** (the store bucket like `10,000,000+` and Google's own estimate), version, minimum Android version, release and last update dates, genre, content rating, icon, screenshots and description.

It is the Android twin of our [Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper): the field names are the same where the meaning is the same (`appId`, `name`, `developer`, `price`, `rating`, `ratingCount`, `version`, `currentVersionReleaseDate`, `primaryGenre`, `iconUrl`, `screenshotUrls`), so you can merge iOS and Android datasets in one sheet.

Use it to:

- track competitors' **ratings, installs, prices and update frequency** over time (schedule it daily or weekly),
- compare an app's price, rating and availability **across 20 countries** in one run,
- list every app of a publisher, or the apps Google Play shows in a category,
- feed a spreadsheet, BI tool or AI agent with Android app data.

### What data you get

| Field | Example | Meaning |
| --- | --- | --- |
| `appId`, `name`, `url` | `com.spotify.music`, `Spotify: Music and Podcasts` | Package name, app name and Google Play link |
| `developer`, `developerId`, `developerUrl` | `Spotify AB`, `6523013212965523194` | Developer as shown on the store |
| `developerWebsite`, `privacyPolicyUrl` | `https://www.spotify.com` | The developer's links |
| `price`, `currency`, `formattedPrice`, `isFree` | `6.99`, `USD`, `$6.99`, `false` | Price in the country's store |
| `offersInAppPurchases`, `inAppPurchasePriceRange`, `containsAds` | `true`, `$0.99 - $49.99 per item`, `false` | Monetisation |
| `rating`, `ratingCount`, `reviewCount` | `4.35`, `36748302`, `1860214` | Average rating, ratings and written reviews |
| `ratingHistogram` | `{"1": 3741654, ..., "5": 27508010}` | Number of 1 to 5 star ratings |
| `installs`, `minInstalls`, `installsEstimate` | `1,000,000,000+`, `1000000000`, `3224804673` | Install bucket and Google's estimate |
| `version`, `minimumAndroidVersion`, `minimumSdk`, `targetSdk` | `1.26.70.3`, `8.0`, `26`, `36` | `Varies with device` when the store says so |
| `releaseDate`, `currentVersionReleaseDate` | `2011-08-16T06:17:21.000Z` | First release and last update |
| `primaryGenre`, `primaryGenreId`, `genres` | `Arcade`, `GAME_ARCADE` | Store category |
| `contentRating`, `contentRatingNotes` | `Everyone 10+`, `Fantasy Violence` | Age rating |
| `chartBadge` | `#1 top paid arcade` | Chart position badge when Google Play shows one |
| `iconUrl`, `headerImageUrl`, `videoUrl`, `screenshotUrls` | `https://play-lh.googleusercontent.com/...` | Images and promo video (screenshots optional) |
| `summary`, `description`, `releaseNotes` | `Listen to songs, play podcasts...` | Short and full text, "What's new" (optional) |
| `country`, `language` | `us`, `en` | Store country and language |
| `source`, `developerQuery`, `category`, `position` | `category`, `GAME_PUZZLE`, `3` | Where the row came from and its place on that page |

**No personal data:** user reviews, reviewer names, and the developer's e-mail and postal address (often a private person's) are not collected.

### How to use it

1. Add **apps** (links such as `https://play.google.com/store/apps/details?id=com.spotify.music` or package names), **developers** (developer page links, numeric ids or names) and/or **categories** (codes such as `PRODUCTIVITY`, `FINANCE`, `GAME_PUZZLE`, or category links). You can mix all three in one run.
2. Pick the **countries** (two-letter codes like `us`, `gb`, `ar`, `de`, `in`) and the **language** (`en`, `es`, `pt-BR`...).
3. Set how many apps to take from each developer or category page.
4. Run it and export to JSON, CSV or Excel, or call it from the API, Make, Zapier or n8n.

Example input:

```json
{
    "apps": ["https://play.google.com/store/apps/details?id=com.spotify.music", "com.duolingo"],
    "developers": ["https://play.google.com/store/apps/dev?id=5700313618786177705"],
    "categories": ["FINANCE", "GAME_PUZZLE"],
    "countries": ["us", "gb", "ar"],
    "language": "en",
    "maxAppsPerList": 50
}
```

After the run, the `SUMMARY` record shows how many apps each developer and category page had per country, and `FAILED` lists apps or pages not found in a country (for example, an app not available there).

### Pricing

You pay per app row in the results: **$0.40 per 1,000 apps** ($0.0004 per app), with no start fee. Apps that are not found and failed requests are not charged. An app found on two of your pages in the same country is fetched and charged once. Set a maximum cost per run in Apify and the Actor stops cleanly when it is reached.

### Speed

About 1 to 2 apps per second (a little over 2 minutes for 180 apps), with polite pacing so Google Play is not flooded.

### Limits

- Developer and category pages give the apps Google Play shows on that page when it loads: usually 10 to 20 apps for a developer and 40 to 60 for a category. Google loads more apps on scroll through an endpoint that its robots.txt does not allow, so we do not use it. For a full list, pass the apps by package name.
- No keyword search and no top charts: Google Play's robots.txt disallows `/store/search`, and top charts load through the same disallowed endpoint.
- Download size and permissions are not on the Google Play web page, so they are not in the results.
- If Google Play answers "too many requests", the Actor slows down and retries; it does not rotate proxies to get around limits.

### FAQ

**Do I need a Google account or API key?** No. The Actor reads the public Google Play web pages.

**Can I track ratings and installs over time?** Yes: schedule the same apps daily or weekly and compare `rating`, `ratingCount` and `installsEstimate` by `appId` and `country`.

**Can I get reviews?** No. Reviews carry reviewers' names, which are personal data, so this Actor does not collect them.

**What is `installsEstimate`?** The more precise number Google Play keeps next to the public bucket (`1,000,000,000+`). It is Google's figure, not an exact install count.

### Related Actors

- [App Store Top Charts Tracker](https://apify.com/pampa-data/app-store-top-charts): daily top free and top paid chart ranks in 170+ countries, with rank changes.
- [Apple App Store Scraper](https://apify.com/pampa-data/app-store-scraper): the same data for iPhone, iPad and Mac apps, with keyword search.
- [Website Tech Stack Detector](https://apify.com/pampa-data/website-tech-stack-detector): the tech stack of the developers' websites.
- [Keyword Suggestions Scraper](https://apify.com/pampa-data/keyword-suggestions-scraper): keyword ideas from Google, YouTube and Bing autocomplete for ASO.
- [Google Trends Scraper](https://apify.com/pampa-data/google-trends-scraper): search interest for an app or category over time.
