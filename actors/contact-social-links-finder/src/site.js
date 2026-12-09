// One website: homepage -> contact, legal notice and about pages (same site, robots.txt respected) -> one merged row.
import { extractPage, isChallengePage, NETWORKS } from './extract.js';
import { fetchPage, fetchRobots, FetchError } from './fetch.js';
import { isAllowed, parseRobots } from './robots.js';

export class NothingFoundError extends Error {}

const KIND_ORDER = ['contact', 'imprint', 'about', 'locations', 'support'];
const EMAIL_PRIORITY = ['info', 'contact', 'hello', 'sales', 'support', 'office', 'enquiries', 'inquiries', 'help', 'service', 'press', 'media'];

/** example.co.uk / shop.example.com -> example.co.uk / example.com (good enough to tell "same company" emails). */
export function rootDomain(host) {
    const labels = host.toLowerCase().replace(/^www\./, '').split('.');
    const n = /^(co|com|org|net|gov|ac|edu|or|ne|go)\.[a-z]{2}$/.test(labels.slice(-2).join('.')) ? 3 : 2;
    return labels.slice(-n).join('.');
}

function domainLabel(host) {
    return rootDomain(host).split('.')[0].replace(/[^a-z0-9]/g, '');
}

/**
 * Keeps the company's own accounts: links in schema.org sameAs, the header or the footer, or with a handle that
 * contains the domain name. Plain links in the page body are kept only when a network has no such link and at most two
 * body links (a blog post that links ten people's X accounts is not the company's social profile list).
 */
export function companySocials(socials, host) {
    const label = domainLabel(host);
    const matches = (s) => label.length >= 3 && s.handle.toLowerCase().replace(/[^a-z0-9]/g, '').includes(label);
    const strong = (s) => s.inJsonLd || s.inFooter || s.inHeader || matches(s);
    const kept = [];
    for (const network of NETWORKS) {
        const all = socials.filter((s) => s.network === network);
        const good = all.filter(strong);
        kept.push(...(good.length ? good : all.length <= 2 ? all : []));
    }
    const score = (s) => (s.inJsonLd ? 6 : 0) + (s.inFooter ? 3 : 0) + (s.inHeader ? 2 : 0) + Math.min(s.count, 5) + (matches(s) ? 4 : 0);
    const best = {};
    for (const network of NETWORKS) {
        const candidates = kept.filter((s) => s.network === network);
        best[network] = candidates.length ? candidates.reduce((a, b) => (score(b) > score(a) ? b : a)).url : null;
    }
    kept.sort((a, b) => NETWORKS.indexOf(a.network) - NETWORKS.indexOf(b.network) || score(b) - score(a));
    return { best, kept, dropped: socials.length - kept.length };
}

export function sortEmails(emails, host) {
    const root = rootDomain(host);
    const rank = (e) => {
        const [local, domain] = e.split('@');
        const same = rootDomain(domain) === root ? 0 : 100;
        const p = EMAIL_PRIORITY.indexOf(local);
        return same + (p === -1 ? EMAIL_PRIORITY.length : p);
    };
    return [...emails].sort((a, b) => rank(a) - rank(b));
}

function mergeSocials(pages) {
    const byUrl = new Map();
    for (const p of pages) {
        for (const s of p.data.socials) {
            const key = s.url.toLowerCase();
            const prev = byUrl.get(key);
            if (!prev) byUrl.set(key, { ...s });
            else {
                prev.count += s.count;
                prev.inJsonLd ||= s.inJsonLd;
                prev.inFooter ||= s.inFooter;
                prev.inHeader ||= s.inHeader;
            }
        }
    }
    return [...byUrl.values()];
}

const pageName = (url) => new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? '';

function choosePages(links, visited, budget) {
    const picked = [];
    const seen = new Set(visited);
    const names = new Set([...visited].map(pageName));
    const take = (link) => {
        picked.push(link);
        seen.add(link.url);
        names.add(pageName(link.url));
    };
    // One page of each kind first (contact, legal notice, about, ...), then more pages of those kinds, skipping the
    // same page in other languages (/de/contact after /contact).
    for (const kind of KIND_ORDER) {
        const link = links.find((l) => l.kind === kind && !seen.has(l.url) && !names.has(pageName(l.url)));
        if (link && picked.length < budget) take(link);
    }
    for (const kind of KIND_ORDER) {
        for (const link of links.filter((l) => l.kind === kind && !seen.has(l.url) && !names.has(pageName(l.url)))) {
            if (picked.length >= budget) return picked;
            take(link);
        }
    }
    return picked;
}

/**
 * @param target {input, url, hostname}
 * @param opts {maxPagesPerSite, includeEmails, includePhones, sameDomainEmailsOnly, respectRobotsTxt}
 */
export async function processWebsite(target, opts, { fetchImpl = fetch, retryDelayMs } = {}) {
    const home = await fetchPage(target.url, { fetchImpl, retryDelayMs });
    if (isChallengePage(home.html)) throw new FetchError('Blocked by bot protection (not bypassed)', home.statusCode);
    const finalUrl = new URL(home.url);
    const host = finalUrl.hostname;
    const site = rootDomain(host);
    const pages = [{ url: home.url, kind: 'home', data: extractPage(home.html, home.url, site) }];
    const skipped = [];
    const pageErrors = [];

    let robots = null;
    if (opts.respectRobotsTxt && opts.maxPagesPerSite > 1) robots = parseRobots(await fetchRobots(finalUrl.origin, { fetchImpl }));
    const allowed = (url) => !robots || isAllowed(robots, url, 'pampa-data-contact-finder');

    const visited = new Set([home.url, target.url]);
    const allLinks = [...pages[0].data.pageLinks];
    if (!allLinks.some((l) => l.kind === 'contact')) {
        allLinks.push({ url: new URL('/contact', finalUrl.origin).href, kind: 'contact', guessed: true });
    }

    while (pages.length + pageErrors.length + skipped.length < opts.maxPagesPerSite) {
        const budget = opts.maxPagesPerSite - pages.length - pageErrors.length - skipped.length;
        const next = choosePages(allLinks, visited, budget);
        if (!next.length) break;
        for (const link of next) {
            visited.add(link.url);
            if (!allowed(link.url)) {
                skipped.push(link.url);
                continue;
            }
            try {
                const page = await fetchPage(link.url, { fetchImpl, retries: 0, timeoutMs: 20000 });
                if (isChallengePage(page.html)) throw new FetchError('Blocked by bot protection');
                if (visited.has(page.url) && page.url !== link.url) continue; // redirected back to a page we have
                visited.add(page.url);
                const data = extractPage(page.html, page.url, site);
                pages.push({ url: page.url, kind: link.kind, data });
                for (const l of data.pageLinks) if (!allLinks.some((x) => x.url === l.url)) allLinks.push(l);
            } catch (err) {
                if (!link.guessed) pageErrors.push({ url: link.url, error: err.message });
            }
        }
    }

    const orgs = pages.flatMap((p) => p.data.organizations);
    const org = orgs[0] ?? null;
    let emails = [...new Set(pages.flatMap((p) => p.data.emails))];
    if (opts.sameDomainEmailsOnly) emails = emails.filter((e) => rootDomain(e.split('@')[1]) === rootDomain(host));
    emails = opts.includeEmails ? sortEmails(emails, host) : [];
    const phoneMap = new Map();
    for (const p of pages) for (const ph of p.data.phones) if (!phoneMap.has(ph.digits)) phoneMap.set(ph.digits, ph);
    const phones = opts.includePhones ? [...phoneMap.values()] : [];
    const { best, kept: socials, dropped: otherProfilesDropped } = companySocials(mergeSocials(pages), host);
    const address = orgs.find((o) => o.address)?.address ?? null;
    const pageOf = (kind) => pages.find((p) => p.kind === kind)?.url ?? allLinks.find((l) => l.kind === kind && !l.guessed)?.url ?? null;

    const socialCount = socials.length;
    if (!emails.length && !phones.length && !socialCount && !address) {
        if (pages[0].data.linkCount < 5) {
            throw new NothingFoundError('The homepage shows its content only with JavaScript (this Actor reads plain HTML)');
        }
        throw new NothingFoundError(`No company contact data found on ${pages.length} page(s)`);
    }

    // "Capture, organize ... | Trello" -> "Trello": the title part that contains the domain name, else the first part.
    const titleParts = (pages[0].data.title ?? '').split(/\s[|\-–—:·]\s/).map((t) => t.trim()).filter(Boolean);
    const label = domainLabel(host);
    // A long slogan with no name in it ("Capture, organize, and tackle your to-dos") falls back to the domain name.
    const titleName = titleParts.find((t) => t.toLowerCase().replace(/[^a-z0-9]/g, '').includes(label))
        ?? (titleParts[0] && titleParts[0].split(' ').length <= 4 ? titleParts[0] : label.charAt(0).toUpperCase() + label.slice(1));
    return {
        input: target.input,
        domain: target.hostname.replace(/^www\./, ''),
        url: home.url,
        companyName: pages[0].data.organizations[0]?.name ?? pages[0].data.siteName ?? org?.name ?? titleName,
        legalName: orgs.find((o) => o.legalName)?.legalName ?? null,
        email: emails[0] ?? null,
        emails,
        phone: phones[0]?.phone ?? null,
        phones: phones.map((p) => ({ phone: p.phone, digits: p.digits })),
        ...best,
        socialLinks: socials.map((s) => ({ network: s.network, url: s.url, handle: s.handle })),
        socialProfileCount: socialCount,
        address: address?.full ?? null,
        addressDetails: address,
        contactPageUrl: pageOf('contact'),
        aboutPageUrl: pageOf('about'),
        legalNoticeUrl: pageOf('imprint'),
        logo: orgs.find((o) => o.logo)?.logo ?? null,
        description: org?.description?.slice(0, 500) ?? null,
        vatId: orgs.find((o) => o.vatID)?.vatID ?? null,
        pagesVisited: pages.map((p) => p.url),
        pagesSkippedByRobotsTxt: skipped,
        pageErrors,
        personalEmailsDropped: new Set(pages.flatMap((p) => p.data.personalEmails)).size,
        personalProfilesDropped: pages.reduce((n, p) => n + p.data.personalProfiles, 0) + otherProfilesDropped,
    };
}

export { FetchError };
