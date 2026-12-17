// One company row: the website's contact data, logo, language and technologies, the domain's DNS (email provider),
// its Tranco popularity and the Wikidata facts, merged with clear precedence rules.
import { countryCode, countryFromTld, countryName } from './country.js';
import { lookupDns } from './dns.js';
import { readLimited, USER_AGENT } from './fetch.js';
import { extractCandidates } from './logos.js';
import { pickBestIcon, pickFavicon, pickLogo } from './pick.js';
import { processWebsite } from './site.js';
import { CATEGORIES, detectTechnologies } from './tech.js';
import { tierOf } from './tranco.js';

export class NoDataError extends Error {
    constructor(message, statusCode = null) {
        super(message);
        this.statusCode = statusCode;
    }
}

const SOCIAL_FIELDS = ['linkedin', 'twitter', 'facebook', 'instagram', 'youtube', 'tiktok', 'github', 'pinterest'];

/** Whether /favicon.ico exists and is an image (checked only when the page declares no icon). */
async function faviconIcoExists(origin, fetchImpl) {
    try {
        const res = await fetchImpl(`${origin}/favicon.ico`, {
            redirect: 'follow',
            signal: AbortSignal.timeout(8000),
            headers: { 'user-agent': USER_AGENT, accept: 'image/*' },
        });
        const type = res.headers.get('content-type') ?? '';
        const ok = res.ok && (/image|icon|octet-stream/i.test(type) || !type);
        if (ok) await readLimited(res, 64 * 1024);
        else res.body?.cancel?.().catch(() => {});
        return ok ? res.url || `${origin}/favicon.ico` : null;
    } catch {
        return null;
    }
}

/** Homepage branding: logo, favicon, language and description. */
async function branding(home, fetchImpl, checkFavicon = true) {
    const found = extractCandidates(home.html, home.url, { includeHeaderSvg: false });
    const candidates = found.candidates;
    let favicon = pickFavicon(candidates)?.url ?? null;
    if (!favicon && checkFavicon) favicon = await faviconIcoExists(new URL(home.url).origin, fetchImpl);
    const bestIcon = pickBestIcon(candidates);
    const logo = pickLogo(candidates, bestIcon);
    return {
        logo: logo?.url && !logo.url.startsWith('data:') ? logo.url : null,
        icon: bestIcon?.url && !bestIcon.url.startsWith('data:') ? bestIcon.url : null,
        favicon: favicon?.startsWith('data:') ? null : favicon,
        language: found.language,
        description: found.description,
        siteName: found.siteName,
        themeColor: found.themeColor,
    };
}

function emptyTech() {
    return Object.fromEntries(CATEGORIES.map((c) => [c, ['cms', 'websiteBuilder', 'ecommerce', 'cdn', 'hosting', 'webServer'].includes(c) ? null : []]));
}

/**
 * @param target {input, url, domain, hostname}
 * @param opts normalized input
 * @param ctx {ranks: Map, trancoList, wikidata: Map, fetchImpl, dnsImpl}
 */
export async function enrichCompany(target, opts, { ranks = null, trancoList = null, wikidata = null, fetchImpl = fetch, dnsImpl = lookupDns, retryDelayMs } = {}) {
    const facts = wikidata?.get(target.domain) ?? null;
    const dnsPromise = opts.includeDns ? dnsImpl(target.domain).catch(() => null) : Promise.resolve(null);

    let site = null;
    let websiteError = null;
    try {
        site = await processWebsite(target, opts, { fetchImpl, retryDelayMs });
    } catch (err) {
        websiteError = { message: err.message, statusCode: err.statusCode ?? null };
    }
    const dns = await dnsPromise;
    // Without the website, a row is only worth returning (and charging) when Wikidata knows the company.
    if (!site && !facts) throw new NoDataError(websiteError.message, websiteError.statusCode);

    const brand = site ? await branding(site.home, fetchImpl) : null;
    const tech = site && opts.includeTechStack ? detectTechnologies(site.home) : null;
    if (site?.javascriptOnly && !brand?.description && !facts) {
        throw new NoDataError('The homepage shows its content only with JavaScript (this Actor reads plain HTML)', site.home.statusCode);
    }

    const finalHost = site ? new URL(site.url).hostname.replace(/^www\./, '') : null;
    const address = site?.addressDetails ?? null;
    const fromAddress = countryCode(address?.country);
    const fromTld = countryFromTld(finalHost ?? target.domain);
    // Wikidata's country is the headquarters country; a website address can be a local office (stripe.com shows
    // Singapore to a visitor from Asia), so it comes second.
    const country = facts?.country ?? fromAddress ?? fromTld;
    const countrySource = facts?.country ? 'wikidata' : fromAddress ? 'website address' : fromTld ? 'domain' : null;

    const rank = ranks ? ranks.get(target.domain) ?? null : undefined;
    const techSummary = tech?.summary ?? (opts.includeTechStack ? emptyTech() : null);

    const item = {
        input: target.input,
        domain: target.domain,
        url: site?.url ?? target.url,
        // Wikidata's label is the clean common name ("Shopify", not "Shopify: the all-in-one commerce platform").
        companyName: facts?.wikidataName ?? site?.companyName ?? null,
        websiteName: site?.companyName ?? null,
        legalName: site?.legalName ?? null,
        description: brand?.description ?? site?.description ?? facts?.wikidataDescription ?? null,
        industries: facts?.industries ?? [],
        country,
        countryName: countryName(country),
        countrySource,
        city: facts?.headquarters ?? (fromAddress === country || !fromAddress ? address?.locality ?? null : null),
        address: site?.address ?? null,
        addressDetails: address,
        foundedYear: facts?.foundedYear ?? yearOf(site?.organizations?.find((o) => o.foundingDate)?.foundingDate),
        employees: facts?.employees ?? null,
        employeesDate: facts?.employeesDate ?? null,
        stockTicker: facts?.stockTicker ?? null,
        parentCompany: facts?.parentCompany ?? null,
        logo: brand?.logo ?? site?.logo ?? null,
        icon: brand?.icon ?? null,
        favicon: brand?.favicon ?? null,
        language: brand?.language ?? null,
        email: site?.email ?? null,
        emails: site?.emails ?? [],
        phone: site?.phone ?? null,
        phones: site?.phones ?? [],
        ...Object.fromEntries(SOCIAL_FIELDS.map((f) => [f, site?.[f] ?? null])),
        socialLinks: site?.socialLinks ?? [],
        emailProvider: dns?.emailProvider ?? null,
        mxHosts: dns?.mxHosts ?? [],
        saasTools: dns?.dnsTools ?? [],
        ...(techSummary ?? {}),
        technologies: tech?.technologies ?? [],
        trancoRank: rank ?? null,
        popularityTier: rank === undefined ? null : tierOf(rank),
        trancoListDate: trancoList?.createdOn ?? null,
        wikidataId: facts?.wikidataId ?? null,
        wikidataUrl: facts?.wikidataUrl ?? null,
        wikipediaUrl: facts?.wikipediaUrl ?? null,
        wikidataDescription: facts?.wikidataDescription ?? null,
        headquarters: facts?.headquarters ?? null,
        stockListings: facts?.stockListings ?? [],
        legalForm: facts?.legalForm ?? null,
        vatId: site?.vatId ?? null,
        contactPageUrl: site?.contactPageUrl ?? null,
        aboutPageUrl: site?.aboutPageUrl ?? null,
        legalNoticeUrl: site?.legalNoticeUrl ?? null,
        pagesVisited: [...new Set(site?.pagesVisited ?? [])],
        websiteError: websiteError?.message ?? null,
        personalEmailsDropped: site?.personalEmailsDropped ?? 0,
        checkedAt: new Date().toISOString(),
    };
    if (!opts.includeTechStack) {
        delete item.technologies;
    }
    if (!opts.includeDns) {
        delete item.emailProvider;
        delete item.mxHosts;
        delete item.saasTools;
    }
    return item;
}

function yearOf(value) {
    const m = /^(\d{4})/.exec(String(value ?? ''));
    return m ? Number(m[1]) : null;
}
