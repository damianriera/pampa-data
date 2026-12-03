// Parse one HTML page: company social profiles, role-based emails, phones, schema.org organization data and the
// links to the contact, about and legal-notice pages. Data about people (personal emails, LinkedIn /in/ profiles,
// schema.org Person nodes) is dropped on purpose.
import * as cheerio from 'cheerio';

// ---------- social profiles ----------

export const NETWORKS = ['linkedin', 'twitter', 'facebook', 'instagram', 'youtube', 'tiktok', 'github', 'pinterest', 'threads', 'discord', 'telegram'];

const X_RESERVED = new Set(['intent', 'share', 'home', 'search', 'hashtag', 'i', 'login', 'signup', 'explore', 'settings', 'messages',
    'notifications', 'privacy', 'tos', 'about', 'download', 'compose', 'widgets', 'twitterapi']);
const FB_RESERVED = new Set(['sharer', 'sharer.php', 'share', 'share.php', 'dialog', 'plugins', 'tr', 'login', 'login.php', 'help',
    'policies', 'privacy', 'legal', 'watch', 'events', 'groups', 'hashtag', 'business', 'ads', 'photo', 'photo.php', 'story.php',
    'permalink.php', 'l.php', 'gaming', 'marketplace', 'fundraisers', 'media', 'notes', 'pages']);
const IG_RESERVED = new Set(['p', 'reel', 'reels', 'explore', 'accounts', 'stories', 'tv', 'about', 'legal', 'developer', 'direct']);
const GH_RESERVED = new Set(['features', 'login', 'join', 'about', 'pricing', 'sponsors', 'marketplace', 'topics', 'trending', 'collections',
    'enterprise', 'team', 'customer-stories', 'security', 'site', 'contact', 'apps', 'orgs', 'settings', 'search', 'explore', 'readme', 'events']);
const PIN_RESERVED = new Set(['pin', 'search', 'ideas', 'today', 'business', 'login', 'about', 'settings', '_', 'pin-builder']);
const YT_RESERVED = new Set(['watch', 'embed', 'results', 'playlist', 'feed', 'shorts', 'live', 'redirect', 'about', 'premium', 'kids']);

function clean(segment) {
    try {
        return decodeURIComponent(segment ?? '').trim();
    } catch {
        return (segment ?? '').trim();
    }
}

/**
 * Classifies a link as a company social profile. Returns { network, url, handle } or { network, personal: true }
 * for personal profiles we do not return, or null for anything else (share buttons, posts, other sites).
 */
export function classifySocial(href) {
    let u;
    try {
        u = new URL(href);
    } catch {
        return null;
    }
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    const host = u.hostname.toLowerCase().replace(/^(www|m|mobile|[a-z]{2}(-[a-z]{2})?)\./, '');
    const parts = u.pathname.split('/').filter(Boolean).map(clean);
    const first = (parts[0] ?? '').toLowerCase();
    const make = (network, path, handle) => ({ network, url: `https://${path}`, handle });

    if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
        if (['company', 'school', 'showcase'].includes(first) && parts[1]) return make('linkedin', `www.linkedin.com/${first}/${parts[1]}`, parts[1]);
        if (['in', 'pub'].includes(first) && parts[1]) return { network: 'linkedin', personal: true };
        return null;
    }
    if (['twitter.com', 'x.com'].includes(host)) {
        if (!/^[A-Za-z0-9_]{1,15}$/.test(parts[0] ?? '') || X_RESERVED.has(first)) return null;
        return make('twitter', `x.com/${parts[0]}`, parts[0]);
    }
    if (['facebook.com', 'fb.com', 'fb.me'].includes(host)) {
        if (first === 'profile.php') {
            const id = u.searchParams.get('id');
            return id && /^\d+$/.test(id) ? make('facebook', `www.facebook.com/profile.php?id=${id}`, id) : null;
        }
        if (!parts[0] || FB_RESERVED.has(first) || !/^[\w.\-]{2,}$/.test(parts[0])) return null;
        if (first === 'people') return { network: 'facebook', personal: true };
        return make('facebook', `www.facebook.com/${parts[0]}`, parts[0]);
    }
    if (host === 'instagram.com') {
        if (!/^[\w.]{1,30}$/.test(parts[0] ?? '') || IG_RESERVED.has(first)) return null;
        return make('instagram', `www.instagram.com/${parts[0]}`, parts[0]);
    }
    if (host === 'youtube.com') {
        if (parts[0]?.startsWith('@') && parts[0].length > 1) return make('youtube', `www.youtube.com/${parts[0]}`, parts[0]);
        if (['channel', 'c', 'user'].includes(first) && parts[1]) return make('youtube', `www.youtube.com/${first}/${parts[1]}`, parts[1]);
        if (parts.length === 1 && !YT_RESERVED.has(first) && /^[\w-]{3,}$/.test(parts[0])) return make('youtube', `www.youtube.com/${parts[0]}`, parts[0]);
        return null;
    }
    if (host === 'tiktok.com') {
        if (parts[0]?.startsWith('@') && parts[0].length > 1) return make('tiktok', `www.tiktok.com/${parts[0]}`, parts[0]);
        return null;
    }
    if (host === 'github.com') {
        if (!/^[A-Za-z0-9-]{1,39}$/.test(parts[0] ?? '') || GH_RESERVED.has(first)) return null;
        return make('github', `github.com/${parts[0]}`, parts[0]);
    }
    if (host === 'pinterest.com' || /^pinterest\.[a-z.]{2,6}$/.test(host)) {
        if (!/^[\w.-]{3,}$/.test(parts[0] ?? '') || PIN_RESERVED.has(first)) return null;
        return make('pinterest', `www.pinterest.com/${parts[0]}`, parts[0]);
    }
    if (['threads.net', 'threads.com'].includes(host)) {
        if (parts[0]?.startsWith('@') && parts[0].length > 1) return make('threads', `www.threads.net/${parts[0]}`, parts[0]);
        return null;
    }
    if (host === 'discord.gg' && parts[0]) return make('discord', `discord.gg/${parts[0]}`, parts[0]);
    if (['discord.com', 'discordapp.com'].includes(host) && first === 'invite' && parts[1]) return make('discord', `discord.gg/${parts[1]}`, parts[1]);
    if (['t.me', 'telegram.me'].includes(host)) {
        if (!/^[A-Za-z0-9_]{5,32}$/.test(parts[0] ?? '') || ['share', 'joinchat', 'addstickers', 'iv'].includes(first)) return null;
        return make('telegram', `t.me/${parts[0]}`, parts[0]);
    }
    return null;
}

// ---------- emails ----------

const ROLE_WORDS = new Set(`info information infos contact contacts contactus hello hi hey howdy sales sale support help helpdesk service services
customerservice customerservices customersupport customercare care client clients office admin administration team enquiries enquiry
inquiries inquiry ask questions question press media pr news newsroom newsletter marketing partners partnership partnerships partner
business bd biz careers career jobs job recruiting recruitment hr talent people billing accounts account accounting finance invoice invoices
payments orders order shop store webshop booking bookings reservations reservation events event feedback legal privacy dpo gdpr data
dataprotection compliance security abuse webmaster postmaster hostmaster it tech technical dev developers developer api investors investor ir
sponsorship sponsors general mail reception frontdesk studio hq headquarters main global wholesale trade export import shipping
returns warranty service-desk servicedesk operations ops community social editor editorial content affiliates affiliate vendors suppliers
procurement purchasing quotes quote estimate hire hiring apply training academy school education learn membership members donations donate
volunteer office1 enquire kontakt kontakte anfrage anfragen vertrieb verkauf buero buro bestellung service-de contacto contato contatto
ventas soporte ayuda hola atencion atencionalcliente informacion comercial administracion facturacion prensa empleo rrhh contatti
commerciale vendite assistenza amministrazione bonjour accueil commercial ventes presse recrutement facturation clientes cliente
klantenservice verkoop impressum barrierefrei accessibility datenschutz presse karriere bewerbung buchhaltung
rechnung rechnungen einkauf zentrale empfang anmeldung termine kundendienst institutionen redaktion`.split(/\s+/));

const REGION_WORDS = new Set(['emea', 'apac', 'latam', 'amer', 'americas', 'europe', 'asia', 'intl', 'global', 'dach', 'nordics', 'benelux', 'iberia', 'mena', 'africa', 'north', 'south', 'east', 'west', 'local']);

const LONG_ROLE_WORDS = [...ROLE_WORDS].filter((w) => w.length >= 7);

const NO_REPLY = /^(no-?reply|do-?not-?reply|donotreply|mailer-daemon|bounce[s]?)$/;
const JUNK_DOMAINS = /(^|\.)(example\.(com|org|net)|domain\.com|yourdomain\.com|email\.com|mysite\.com|yoursite\.com|company\.com|sentry\.io|sentry-next\.wixpress\.com|wixpress\.com|sentry\.wixpress\.com|test\.com)$/;

/** Role-based mailbox (info@, sales.emea@, us-support@) rather than a person's address (john.smith@, jsmith@). */
export function isRoleEmail(email) {
    const local = email.split('@')[0].toLowerCase();
    if (ROLE_WORDS.has(local) || ROLE_WORDS.has(local.replace(/\d+$/, ''))) return true;
    const tokens = local.split(/[._+-]+/).filter(Boolean);
    // A token is a role word, or a compound that contains a long role word ("productcompliance", "customersupport").
    const isRole = (t) => ROLE_WORDS.has(t) || LONG_ROLE_WORDS.some((w) => t.includes(w));
    if (!tokens.some(isRole)) return false;
    return tokens.every((t) => isRole(t) || REGION_WORDS.has(t) || t.length <= 3 || /^\d+$/.test(t));
}

/** Lower-cases and validates an address; null for junk (image names like logo@2x.png, placeholders, no-reply). */
export function cleanEmail(raw) {
    if (!raw) return null;
    let s = raw.trim().replace(/^mailto:/i, '');
    try {
        s = decodeURIComponent(s);
    } catch { /* keep raw */ }
    s = s.split('?')[0].trim().replace(/^[<("'\s]+|[>)"'.,;:\s]+$/g, '').toLowerCase();
    const m = /^([a-z0-9][a-z0-9._%+-]{0,63})@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.([a-z]{2,24}))$/.exec(s);
    if (!m) return null;
    const [, local, domain, tld] = m;
    if (/^(png|jpe?g|gif|webp|svg|css|js|ico|avif|bmp|tiff?)$/.test(tld)) return null;
    if (NO_REPLY.test(local) || JUNK_DOMAINS.test(domain)) return null;
    if (/^(your|name|first|firstname|user|username|email|you|someone|me)(\.|$)/.test(local) && !ROLE_WORDS.has(local)) return null;
    return s;
}

const EMAIL_IN_TEXT = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/gi;

/** Finds addresses in text, including the "info [at] example [dot] com" style. */
export function emailsInText(text) {
    const deobfuscated = text
        .replace(/\s*[[({]\s*(at|ät|arroba)\s*[\])}]\s*/gi, '@')
        .replace(/\s*[[({]\s*(dot|punkt|punto|point)\s*[\])}]\s*/gi, '.');
    return deobfuscated.match(EMAIL_IN_TEXT) ?? [];
}

// ---------- phones ----------

/** "tel:+1 (555) 010-2000" -> { phone: "+1 (555) 010-2000", digits: "+15550102000" }; null when not a phone number. */
export function cleanPhone(raw) {
    if (!raw) return null;
    let s = String(raw).replace(/^(tel|callto|phone):(\/\/)?/i, '');
    try {
        s = decodeURIComponent(s);
    } catch { /* keep raw */ }
    s = s.split(/[;?]/)[0].replace(/\s+/g, ' ').trim();
    const digits = s.replace(/[^\d]/g, '');
    if (digits.length < 6 || digits.length > 16) return null;
    if (!/^[+\d\s().\-/]+$/.test(s)) return null;
    const plus = s.startsWith('+') || s.startsWith('00') ? '+' : '';
    return { phone: s, digits: plus + (s.startsWith('00') ? digits.slice(2) : digits) };
}

// ---------- schema.org ----------

const ORG_TYPE = /organization|corporation|business|store|shop|restaurant|company|ngo|school|college|university|hotel|agency|office|clinic|dentist|physician|attorney|legalservice|bank|insurance|dealer|cafe|bakery|bar|brewery|gym|salon|spa|library|museum|airline|hospital|pharmacy|contractor|plumber|electrician|realestate|lodging|foodestablishment|travelagency|autorepair|medical/i;
const NOT_ORG_TYPE = /^(person|webpage|website|product|offer|breadcrumblist|article|blogposting|newsarticle|faqpage|question|answer|imageobject|videoobject|searchaction|listitem|itemlist|review|aggregaterating|event|howto|recipe|softwareapplication|collectionpage|aboutpage|contactpage|sitenavigationelement|wpheader|wpfooter|readaction|entrypoint)$/i;

function typesOf(node) {
    const t = node?.['@type'];
    return (Array.isArray(t) ? t : [t]).filter((x) => typeof x === 'string').map((x) => x.replace(/^.*[/#]/, ''));
}

function walk(value, visit, depth = 0) {
    if (depth > 8 || value == null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
        for (const v of value) walk(v, visit, depth + 1);
        return;
    }
    visit(value);
    for (const [k, v] of Object.entries(value)) if (k !== '@context') walk(v, visit, depth + 1);
}

function text(v) {
    if (v == null) return null;
    if (Array.isArray(v)) return text(v[0]);
    if (typeof v === 'object') return text(v.name ?? v['@value'] ?? v.url ?? v['@id'] ?? null);
    const s = String(v).replace(/\s+/g, ' ').trim();
    return s || null;
}

function list(v) {
    if (v == null) return [];
    return (Array.isArray(v) ? v : [v]).map((x) => (typeof x === 'object' && x ? x.url ?? x['@id'] : x)).filter((x) => typeof x === 'string');
}

export function parseAddress(a) {
    if (!a) return null;
    if (Array.isArray(a)) return parseAddress(a[0]);
    if (typeof a === 'string') return { full: a.replace(/\s+/g, ' ').trim() };
    if (typeof a !== 'object') return null;
    const out = {
        street: text(a.streetAddress),
        locality: text(a.addressLocality),
        region: text(a.addressRegion),
        postalCode: text(a.postalCode),
        country: text(a.addressCountry),
    };
    const parts = [out.street, [out.postalCode, out.locality].filter(Boolean).join(' '), out.region, out.country].filter(Boolean);
    if (!parts.length) return null;
    return { ...out, full: parts.join(', ') };
}

/** Organization-like nodes of all JSON-LD blocks (Person nodes are ignored). */
export function organizationsFromJsonLd($) {
    const orgs = [];
    $('script[type="application/ld+json"]').each((_, el) => {
        let data;
        try {
            data = JSON.parse($(el).text().trim().replace(/^﻿/, ''));
        } catch {
            return;
        }
        walk(data, (node) => {
            const types = typesOf(node);
            if (!types.length || types.some((t) => /^person$/i.test(t))) return;
            const orgLike = types.some((t) => ORG_TYPE.test(t))
                || (types.every((t) => !NOT_ORG_TYPE.test(t)) && (node.address || node.telephone || node.sameAs));
            if (!orgLike) return;
            const contactPoints = (Array.isArray(node.contactPoint) ? node.contactPoint : node.contactPoint ? [node.contactPoint] : []);
            orgs.push({
                type: types[0],
                name: text(node.name),
                legalName: text(node.legalName),
                description: text(node.description),
                logo: text(node.logo),
                url: text(node.url),
                telephones: [node.telephone, ...contactPoints.map((c) => c?.telephone)].flat().filter((x) => typeof x === 'string'),
                emails: [node.email, ...contactPoints.map((c) => c?.email)].flat().filter((x) => typeof x === 'string'),
                address: parseAddress(node.address),
                sameAs: list(node.sameAs),
                foundingDate: text(node.foundingDate),
                vatID: text(node.vatID),
            });
        });
    });
    // Explicit Organization types first, then the ones with the most data.
    const score = (o) => (/organization|corporation/i.test(o.type) ? 10 : 0) + (o.address ? 2 : 0) + o.sameAs.length + o.telephones.length;
    return orgs.sort((a, b) => score(b) - score(a));
}

// ---------- pages to visit ----------

const PAGE_KINDS = [
    ['contact', /^\/(contact|contact-us|contactus|get-in-touch|reach-us|contact-sales|contact-support|support-contact|kontakt|kontakte|contacto|contactenos|contactanos|contato|fale-conosco|contatti|nous-contacter|contactez-nous|neem-contact)$/i,
        /^(contact|contact us|get in touch|kontakt|contacto|contáctenos|contato|contatti|nous contacter|contactez-nous)$/i],
    ['imprint', /^\/(impressum|imprint|legal-notice|legal-notices|mentions-legales|aviso-legal|nota-legal|note-legali|colofon|disclaimer-impressum)$/i,
        /^(impressum|imprint|legal notice|mentions légales|aviso legal|note legali|colofon)$/i],
    ['about', /^\/(about|about-us|aboutus|company|who-we-are|our-story|ueber-uns|uber-uns|unternehmen|quienes-somos|nosotros|sobre|sobre-nos|chi-siamo|qui-sommes-nous|a-propos|over-ons)$/i,
        /^(about|about us|company|who we are|our story|über uns|quiénes somos|nosotros|sobre nós|chi siamo|qui sommes-nous|à propos)$/i],
    ['locations', /^\/(locations|offices|our-offices|stores|store-locator|find-us|standorte|sucursales)$/i,
        /^(locations|offices|our offices|find us|store locator|standorte|sucursales)$/i],
    ['support', /^\/(support|help|customer-service|kundenservice|ayuda|soporte)$/i, /^(support|help|customer service)$/i],
];

/** Same website: the site's domain or any of its subdomains (baseHost is the registrable domain, e.g. example.co.uk). */
export function sameSite(url, baseHost) {
    const base = baseHost.toLowerCase().replace(/^www\./, '');
    const h = url.hostname.toLowerCase().replace(/^www\./, '');
    return h === base || h.endsWith(`.${base}`);
}

/** Classifies a same-site link as a contact/imprint/about/locations/support page. */
export function pageKind(url, linkText) {
    const segments = url.pathname.toLowerCase().split('/').filter(Boolean);
    if (!segments.length || segments.length > 3) return null;
    if (/\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?)$/i.test(url.pathname)) return null;
    // The page name is the last path segment, at most two levels deep (/contact, /en/contact, /company/about-us).
    const last = `/${segments.at(-1).replace(/\.(html?|php|aspx?)$/, '')}`;
    const t = (linkText ?? '').replace(/\s+/g, ' ').trim();
    for (const [kind, pathRe, textRe] of PAGE_KINDS) {
        if ((segments.length <= 2 && pathRe.test(last)) || textRe.test(t)) return kind;
    }
    return null;
}

// ---------- the page ----------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', commat: '@', period: '.', lowbar: '_', hyphen: '-', dash: '-' };

/** The page's text without scripts, styles and tags, with entities decoded (keeps "info&#64;x.com" findable). */
export function visibleText(html) {
    return html
        .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&#(x[0-9a-f]+|\d+);?/gi, (_, n) => {
            const code = n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n);
            return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
        })
        .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

/** Bot-protection interstitials (we report them, we do not try to get past them). */
export function isChallengePage(html) {
    const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim().toLowerCase() ?? '';
    return ['client challenge', 'just a moment...', 'attention required! | cloudflare', 'access denied', 'pardon our interruption',
        'are you a robot?', 'security check', 'ddos-guard', 'please wait...'].includes(title)
        || (html.length < 20000 && /captcha-delivery\.com|cf-chl-|_incapsula_resource|px-captcha|perimeterx/i.test(html));
}

/**
 * @returns {{title, siteName, emails: string[], personalEmails: string[], phones: {phone,digits}[], socials: object[],
 *   personalProfiles: number, organizations: object[], pageLinks: {url, kind, text}[]}}
 */
export function extractPage(html, pageUrl, baseHost) {
    // htmlparser2 (the `xml` option with xmlMode off) parses 2 to 5 times faster than the default parse5.
    const $ = cheerio.load(html, { xml: { xmlMode: false, decodeEntities: true } });
    const out = {
        title: $('title').first().text().replace(/\s+/g, ' ').trim() || null,
        siteName: $('meta[property="og:site_name"]').attr('content')?.trim() || null,
        emails: [],
        personalEmails: [],
        phones: [],
        socials: [],
        personalProfiles: 0,
        organizations: organizationsFromJsonLd($),
        pageLinks: [],
        linkCount: 0,
    };

    const emailSet = new Set();
    const personal = new Set();
    const addEmail = (raw) => {
        const e = cleanEmail(raw);
        if (!e || emailSet.has(e)) return;
        if (isRoleEmail(e)) {
            emailSet.add(e);
            out.emails.push(e);
        } else personal.add(e);
    };
    const phoneSet = new Set();
    const addPhone = (raw) => {
        const p = cleanPhone(raw);
        if (!p || phoneSet.has(p.digits)) return;
        phoneSet.add(p.digits);
        out.phones.push(p);
    };
    const socialByUrl = new Map();
    const addSocial = (s, where) => {
        const key = s.url.toLowerCase();
        const prev = socialByUrl.get(key);
        if (prev) {
            prev.count++;
            if (where === 'json-ld') prev.inJsonLd = true;
            if (where === 'footer') prev.inFooter = true;
            if (where === 'header') prev.inHeader = true;
            return;
        }
        const entry = { ...s, count: 1, inJsonLd: where === 'json-ld', inFooter: where === 'footer', inHeader: where === 'header' };
        socialByUrl.set(key, entry);
        out.socials.push(entry);
    };

    for (const org of out.organizations) {
        for (const e of org.emails) addEmail(e);
        for (const t of org.telephones) addPhone(t);
        for (const s of org.sameAs) {
            const c = classifySocial(s);
            if (c && !c.personal) addSocial(c, 'json-ld');
        }
    }

    const pageSeen = new Set();
    $('a[href]').each((_, el) => {
        const a = $(el);
        const href = (a.attr('href') ?? '').trim();
        if (!href) return;
        out.linkCount++;
        if (/^mailto:/i.test(href)) return addEmail(href);
        if (/^(tel|callto):/i.test(href)) return addPhone(href);
        let url;
        try {
            url = new URL(href, pageUrl);
        } catch {
            return;
        }
        if (!['http:', 'https:'].includes(url.protocol)) return;
        // On github.com, a github.com link is a page of the site, not its social profile.
        const social = sameSite(url, baseHost) ? null : classifySocial(url.href);
        if (social) {
            if (social.personal) out.personalProfiles++;
            else {
                const where = a.closest('footer, [class*="footer"], [id*="footer"]').length ? 'footer'
                    : a.closest('header, nav, [class*="header"], [id*="header"]').length ? 'header' : 'body';
                addSocial(social, where);
            }
            return;
        }
        if (!sameSite(url, baseHost)) return;
        url.hash = '';
        url.search = '';
        const kind = pageKind(url, a.text());
        if (!kind || pageSeen.has(url.href)) return;
        pageSeen.add(url.href);
        out.pageLinks.push({ url: url.href, kind, text: a.text().replace(/\s+/g, ' ').trim().slice(0, 80) });
    });

    // Addresses written in the page text. A regex pass over the HTML with tags stripped is much cheaper than walking
    // every text node, which matters on a small CPU share.
    for (const e of emailsInText(visibleText(html))) addEmail(e);

    out.personalEmails = [...personal]; // only counted, never returned
    return out;
}
