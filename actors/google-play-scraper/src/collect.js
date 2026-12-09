import { NotFoundError } from './play.js';
import { toApp } from './transform.js';

const opts = (input, country) => ({ country, language: input.language });

/**
 * The apps to fetch in one country: apps from developer and category pages (up to maxAppsPerList each),
 * then the apps the user listed. An app is fetched once per country, with the first place it was found.
 * Returns { jobs, lists, failures }.
 */
export async function planCountry(input, country, client) {
    const jobs = [];
    const seen = new Set();
    const lists = [];
    const failures = [];
    const add = (appId, source) => {
        if (seen.has(appId)) return false;
        seen.add(appId);
        jobs.push({ appId, country, ...source });
        return true;
    };

    const listTasks = [
        ...input.developers.map((dev) => ({ kind: 'developer', ref: dev, label: dev.value, load: () => client.developerApps(dev, opts(input, country)) })),
        ...input.categories.map((code) => ({ kind: 'category', ref: code, label: code, load: () => client.categoryApps(code, opts(input, country)) })),
    ];
    for (const t of listTasks) {
        try {
            const ids = (await t.load()).slice(0, input.maxAppsPerList);
            let added = 0;
            ids.forEach((appId, i) => {
                const source = t.kind === 'developer'
                    ? { source: 'developer', developerQuery: t.label, position: i + 1 }
                    : { source: 'category', category: t.label, position: i + 1 };
                if (add(appId, source)) added++;
            });
            lists.push({ type: t.kind, query: t.label, country, appsOnPage: ids.length, newApps: added });
            if (!ids.length) failures.push({ type: t.kind, query: t.label, country, error: 'No apps on this page' });
        } catch (err) {
            failures.push({ type: t.kind, query: t.label, country, error: err instanceof NotFoundError ? 'Page not found on Google Play' : err.message });
        }
    }
    for (const appId of input.apps) add(appId, { source: 'app' });
    return { jobs, lists, failures };
}

/** Fetches one app's details page and returns the output row (throws NotFoundError or HttpError). */
export async function fetchApp(job, client, input, scrapedAt = new Date().toISOString()) {
    const d = await client.details(job.appId, opts(input, job.country));
    const { appId, country, ...source } = job;
    return {
        ...toApp(d, { country, language: input.language, includeDescription: input.includeDescription, includeScreenshots: input.includeScreenshots }),
        ...source,
        scrapedAt,
    };
}
