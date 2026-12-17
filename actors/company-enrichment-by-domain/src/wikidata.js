// Company facts from Wikidata (CC0): the item whose "official website" (P856) is the domain, then its founding date,
// country, headquarters city, industries, employees, stock listings, parent company and legal form. Facts about
// people (founders, executives) are not requested.

export const SPARQL_URL = 'https://query.wikidata.org/sparql';
const USER_AGENT = 'pampa-data-company-enrichment/0.1 (https://apify.com/pampa-data; Apify Actor)';
export const BATCH_SIZE = 20;

// Classes and properties that mark an item as an organization (a company, nonprofit, university ...) rather than a
// product, website, podcast or software that shares the same official website.
const ORG_CLASSES = ['Q4830453', 'Q783794', 'Q891723', 'Q6881511', 'Q43229', 'Q163740', 'Q18388277', 'Q167037', 'Q1058914',
    'Q3918', 'Q2085381', 'Q161726', 'Q1589009', 'Q210167', 'Q15911314', 'Q1331793', 'Q22687', 'Q31855', 'Q327333',
    'Q2659904', 'Q7278', 'Q4671277', 'Q5341295', 'Q1616075', 'Q11032', 'Q46970', 'Q507619'];
const ORG_PROPS = ['P452', 'P159', 'P1128', 'P414', 'P1454', 'P749', 'P355', 'P127', 'P2139', 'P3320'];

export class WikidataError extends Error {}

/** stripe.com -> the 8 forms Wikidata editors use for an official website (http/https, www or not, trailing slash). */
export function siteVariants(domain) {
    const out = [];
    for (const host of [domain, `www.${domain}`]) {
        for (const scheme of ['https', 'http']) for (const slash of ['/', '']) out.push(`${scheme}://${host}${slash}`);
    }
    return out;
}

const iri = (u) => `<${u.replace(/[<>"{}|^`\\\s]/g, '')}>`;
const qid = (uri) => uri?.replace(/^.*\/entity\//, '') ?? null;

export function matchQuery(domains) {
    const values = domains.flatMap(siteVariants).map(iri).join(' ');
    return `SELECT ?item ?site ?isOrg ?hasEnwiki WHERE {
  VALUES ?site { ${values} }
  ?item wdt:P856 ?site .
  BIND(EXISTS { ?item wdt:P31 ?c . VALUES ?c { ${ORG_CLASSES.map((q) => `wd:${q}`).join(' ')} } }
    || EXISTS { ?item ${ORG_PROPS.map((p) => `wdt:${p}`).join('|')} ?x } AS ?isOrg)
  BIND(EXISTS { ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> } AS ?hasEnwiki)
}`;
}

export function factsQuery(qids) {
    const label = (v, l) => `${v} rdfs:label ${l} FILTER(LANG(${l}) = "en")`;
    return `SELECT ?item (SAMPLE(?l) AS ?label) (SAMPLE(?d) AS ?description) (SAMPLE(?a) AS ?article) (MIN(?inc) AS ?inception)
  (GROUP_CONCAT(DISTINCT CONCAT(?cc, "@", ?cl); SEPARATOR="|") AS ?countries)
  (GROUP_CONCAT(DISTINCT ?hql; SEPARATOR="|") AS ?headquarters)
  (GROUP_CONCAT(DISTINCT ?pl; SEPARATOR="|") AS ?parents)
  (GROUP_CONCAT(DISTINCT ?lfl; SEPARATOR="|") AS ?legalForms)
  (GROUP_CONCAT(DISTINCT ?il; SEPARATOR="|") AS ?industries)
  (GROUP_CONCAT(DISTINCT CONCAT(STR(?emp), "@", COALESCE(STR(?empDate), "")); SEPARATOR="|") AS ?employees)
  (GROUP_CONCAT(DISTINCT CONCAT(COALESCE(?ticker, ""), "@", ?exl); SEPARATOR="|") AS ?listings)
WHERE {
  VALUES ?item { ${qids.map((q) => `wd:${q}`).join(' ')} }
  OPTIONAL { ${label('?item', '?l')} }
  OPTIONAL { ?item schema:description ?d FILTER(LANG(?d) = "en") }
  OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }
  OPTIONAL { ?item wdt:P571 ?inc }
  OPTIONAL { ?item wdt:P17 ?country . ?country wdt:P297 ?cc . ${label('?country', '?cl')} }
  OPTIONAL { ?item wdt:P159 ?hq . ${label('?hq', '?hql')} }
  OPTIONAL { ?item wdt:P749 ?parent . ${label('?parent', '?pl')} }
  OPTIONAL { ?item wdt:P1454 ?lf . ${label('?lf', '?lfl')} }
  OPTIONAL { ?item wdt:P452 ?ind . ${label('?ind', '?il')} }
  OPTIONAL { ?item p:P1128 ?es . ?es ps:P1128 ?emp . OPTIONAL { ?es pq:P585 ?empDate } }
  OPTIONAL { ?item p:P414 ?ls . ?ls ps:P414 ?ex . ${label('?ex', '?exl')} OPTIONAL { ?ls pq:P249 ?ticker } }
}
GROUP BY ?item`;
}

const bindingValue = (b, k) => b?.[k]?.value ?? null;
const split = (s) => (s ? s.split('|').map((x) => x.trim()).filter(Boolean) : []);

/** Which Wikidata item belongs to each domain: organizations first, then items with an English Wikipedia article. */
export function pickMatches(bindings, domains) {
    const byDomain = new Map();
    for (const b of bindings) {
        const site = bindingValue(b, 'site');
        if (!site) continue;
        let host;
        try {
            host = new URL(site).hostname.toLowerCase().replace(/^www\./, '');
        } catch {
            continue;
        }
        if (!domains.includes(host)) continue;
        const cand = { qid: qid(bindingValue(b, 'item')), isOrg: bindingValue(b, 'isOrg') === 'true', hasEnwiki: bindingValue(b, 'hasEnwiki') === 'true' };
        const list = byDomain.get(host) ?? [];
        if (!list.some((c) => c.qid === cand.qid)) list.push(cand);
        byDomain.set(host, list);
    }
    const out = new Map();
    for (const [domain, list] of byDomain) {
        const orgs = list.filter((c) => c.isOrg);
        if (!orgs.length) continue; // only products, podcasts or websites use this domain: no company facts
        const num = (c) => Number(c.qid.slice(1));
        orgs.sort((a, b) => Number(b.hasEnwiki) - Number(a.hasEnwiki) || num(a) - num(b));
        out.set(domain, { qid: orgs[0].qid, otherMatches: orgs.length - 1 });
    }
    return out;
}

/** The most recent employee count: dated values first (latest date), else the largest undated value. */
export function latestEmployees(values) {
    const parsed = values.map((v) => {
        const [n, date] = v.split('@');
        return { count: Math.round(Number(n)), date: date ? date.slice(0, 10) : null };
    }).filter((e) => Number.isFinite(e.count) && e.count > 0);
    if (!parsed.length) return { employees: null, employeesDate: null };
    const dated = parsed.filter((e) => e.date).sort((a, b) => b.date.localeCompare(a.date));
    const best = dated[0] ?? parsed.reduce((a, b) => (b.count > a.count ? b : a));
    return { employees: best.count, employeesDate: best.date };
}

export function parseFacts(binding) {
    const id = qid(bindingValue(binding, 'item'));
    const inception = bindingValue(binding, 'inception');
    const countries = split(bindingValue(binding, 'countries')).map((c) => {
        const [code, name] = c.split('@');
        return { code: code || null, name: name || null };
    });
    const listings = split(bindingValue(binding, 'listings')).map((l) => {
        const [ticker, exchange] = l.split('@');
        return { ticker: ticker || null, exchange: exchange || null };
    }).filter((l) => l.exchange);
    // One row per exchange: a listing with a ticker beats the same exchange without one.
    const byExchange = new Map();
    for (const l of listings) if (!byExchange.get(l.exchange)?.ticker) byExchange.set(l.exchange, l);
    const stockListings = [...byExchange.values()];
    const year = inception && /^-?\d{4}/.test(inception) ? Number(inception.slice(0, inception.startsWith('-') ? 5 : 4)) : null;
    return {
        wikidataId: id,
        wikidataUrl: id ? `https://www.wikidata.org/wiki/${id}` : null,
        wikipediaUrl: bindingValue(binding, 'article'),
        wikidataName: bindingValue(binding, 'label'),
        wikidataDescription: bindingValue(binding, 'description'),
        foundedYear: year && year > 0 && year <= new Date().getUTCFullYear() ? year : null,
        country: countries[0]?.code ?? null,
        countryName: countries[0]?.name ?? null,
        headquarters: split(bindingValue(binding, 'headquarters'))[0] ?? null,
        industries: split(bindingValue(binding, 'industries')).slice(0, 8),
        ...latestEmployees(split(bindingValue(binding, 'employees'))),
        stockTicker: stockListings.find((l) => l.ticker)?.ticker ?? null,
        stockListings,
        parentCompany: split(bindingValue(binding, 'parents'))[0] ?? null,
        legalForm: split(bindingValue(binding, 'legalForms'))[0] ?? null,
    };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Client for the Wikidata Query Service. Queries run one at a time (the service allows 5 parallel queries per IP
 * and asks bots to be gentle) with retries on 429 and 5xx, honouring Retry-After.
 */
export class WikidataClient {
    constructor({ fetchImpl = fetch, maxRetries = 4, sleepImpl = sleep, timeoutMs = 60000 } = {}) {
        this.fetchImpl = fetchImpl;
        this.maxRetries = maxRetries;
        this.sleep = sleepImpl;
        this.timeoutMs = timeoutMs;
        this.queue = Promise.resolve();
    }

    async query(sparql) {
        const run = this.queue.then(() => this.#query(sparql));
        this.queue = run.catch(() => {});
        return run;
    }

    async #query(sparql) {
        for (let attempt = 0; ; attempt++) {
            let res;
            try {
                res = await this.fetchImpl(SPARQL_URL, {
                    method: 'POST',
                    signal: AbortSignal.timeout(this.timeoutMs),
                    headers: {
                        'user-agent': USER_AGENT,
                        accept: 'application/sparql-results+json',
                        'content-type': 'application/x-www-form-urlencoded',
                    },
                    body: new URLSearchParams({ query: sparql }).toString(),
                });
            } catch (err) {
                if (attempt >= this.maxRetries) throw new WikidataError(`Wikidata unreachable: ${err.message}`);
                await this.sleep(2000 * 2 ** attempt);
                continue;
            }
            if (res.status === 429 || res.status >= 500) {
                res.body?.cancel?.().catch(() => {});
                if (attempt >= this.maxRetries) throw new WikidataError(`Wikidata answered HTTP ${res.status}`);
                const retryAfter = Number(res.headers.get('retry-after'));
                await this.sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 2000 * 2 ** attempt);
                continue;
            }
            if (!res.ok) throw new WikidataError(`Wikidata answered HTTP ${res.status}`);
            const data = await res.json();
            return data?.results?.bindings ?? [];
        }
    }

    /** domain -> facts for every domain Wikidata knows as a company's official website. */
    async lookup(domains) {
        const unique = [...new Set(domains)];
        const facts = new Map();
        for (let i = 0; i < unique.length; i += BATCH_SIZE) {
            const batch = unique.slice(i, i + BATCH_SIZE);
            const matches = pickMatches(await this.query(matchQuery(batch)), batch);
            if (!matches.size) continue;
            const qids = [...new Set([...matches.values()].map((m) => m.qid))];
            const byQid = new Map((await this.query(factsQuery(qids))).map((b) => [qid(bindingValue(b, 'item')), parseFacts(b)]));
            for (const [domain, m] of matches) if (byQid.has(m.qid)) facts.set(domain, byQid.get(m.qid));
        }
        return facts;
    }
}
