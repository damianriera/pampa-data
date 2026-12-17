// A small, hand-written technology detector for the homepage response: the CMS or shop platform, analytics, ad pixels,
// marketing and sales tools, live chat, payments, CDN and hosting. It covers the tools that matter for company
// enrichment; the Website Tech Stack Detector Actor checks 7,700+ fingerprints when you need everything.

// Each signature: an html regex (tested on the raw homepage HTML, so script and link URLs count), header name -> regex,
// a cookie name regex and a meta generator regex. Any match detects the technology.
export const SIGNATURES = [
    // CMS and website builders
    { name: 'WordPress', category: 'cms', generator: /wordpress/i, html: /\/wp-(content|includes)\//i, header: { link: /api\.w\.org/i } },
    { name: 'Drupal', category: 'cms', generator: /drupal/i, header: { 'x-generator': /drupal/i, 'x-drupal-cache': /./ }, html: /\/sites\/(default|all)\/(files|themes|modules)\//i },
    { name: 'Joomla', category: 'cms', generator: /joomla/i, html: /\/media\/jui\/|\/components\/com_/i },
    { name: 'TYPO3', category: 'cms', generator: /typo3/i, html: /\/typo3(conf|temp)\//i },
    { name: 'Ghost', category: 'cms', generator: /ghost/i, html: /ghost-(portal|sdk)|content\/images\/size\//i },
    { name: 'HubSpot CMS', category: 'cms', generator: /hubspot/i, header: { 'x-hs-hub-id': /./ }, html: /hs-scripts\.com\/|hubspotusercontent/i },
    { name: 'Contentful', category: 'cms', html: /ctfassets\.net/i },
    { name: 'Sanity', category: 'cms', html: /cdn\.sanity\.io/i },
    { name: 'Storyblok', category: 'cms', html: /a\.storyblok\.com/i },
    { name: 'Prismic', category: 'cms', html: /images\.prismic\.io|cdn\.prismic\.io/i },
    { name: 'Webflow', category: 'websiteBuilder', generator: /webflow/i, html: /data-wf-(page|site)=|assets\.website-files\.com|cdn\.prod\.website-files\.com/i },
    { name: 'Wix', category: 'websiteBuilder', generator: /wix\.com/i, header: { 'x-wix-request-id': /./ }, html: /static\.wixstatic\.com|static\.parastorage\.com/i },
    { name: 'Squarespace', category: 'websiteBuilder', generator: /squarespace/i, html: /static1\.squarespace\.com|squarespace-cdn\.com/i },
    { name: 'Framer', category: 'websiteBuilder', generator: /framer/i, html: /framerusercontent\.com|framer\.com\/m\//i },
    { name: 'Duda', category: 'websiteBuilder', html: /dudaone\.com|irp\.cdn-website\.com/i },
    { name: 'Weebly', category: 'websiteBuilder', html: /weebly\.com\/|editmysite\.com/i },
    { name: 'GoDaddy Website Builder', category: 'websiteBuilder', generator: /go daddy|godaddy/i, html: /img1\.wsimg\.com\/isteam/i },
    { name: 'Jimdo', category: 'websiteBuilder', html: /jimdo(cdn|static)?\.com/i },
    { name: 'Tilda', category: 'websiteBuilder', html: /static\.tildacdn\.com/i },
    // Ecommerce
    { name: 'Shopify', category: 'ecommerce', header: { 'x-shopid': /./, 'x-shopify-stage': /./, powered_by: /shopify/i }, html: /cdn\.shopify\.com|Shopify\.shop\s*=/i },
    { name: 'WooCommerce', category: 'ecommerce', html: /\/wp-content\/plugins\/woocommerce\/|woocommerce-(no-)?js|wc_add_to_cart_params|wc-block-(components|grid)/i },
    { name: 'Magento', category: 'ecommerce', html: /Magento_|mage\/cookies|\/static\/version\d+\/frontend\//i, cookie: /^(mage-|X-Magento-Vary)/i },
    { name: 'BigCommerce', category: 'ecommerce', html: /cdn\d*\.bigcommerce\.com|bigcommerce\.com\/s-/i },
    { name: 'PrestaShop', category: 'ecommerce', generator: /prestashop/i, html: /prestashop/i, cookie: /^PrestaShop-/i },
    { name: 'Salesforce Commerce Cloud', category: 'ecommerce', html: /demandware\.(static|store)|\/on\/demandware\./i, cookie: /^dwsid$/i },
    { name: 'Shopware', category: 'ecommerce', html: /shopware/i, cookie: /^sw-(context|states)/i },
    { name: 'VTEX', category: 'ecommerce', html: /vteximg\.com\.br|vtexassets\.com|vtex\.com\.br/i, header: { powered_by: /vtex/i } },
    { name: 'Tiendanube', category: 'ecommerce', html: /mitiendanube\.com|d26lpennugtm8s\.cloudfront\.net|tiendanube/i },
    { name: 'Ecwid', category: 'ecommerce', html: /app\.ecwid\.com/i },
    // Analytics and tag managers
    { name: 'Google Analytics', category: 'analytics', html: /google-analytics\.com\/(analytics|ga)\.js|googletagmanager\.com\/gtag\/js|gtag\(\s*['"]config['"]\s*,\s*['"]G-/i },
    { name: 'Google Tag Manager', category: 'tagManager', html: /googletagmanager\.com\/(gtm\.js|ns\.html)/i },
    { name: 'Adobe Analytics', category: 'analytics', html: /omtrdc\.net|assets\.adobedtm\.com|AppMeasurement/i },
    { name: 'Segment', category: 'analytics', html: /cdn\.segment\.(com|io)\/analytics\.js|analytics\.load\(/i },
    { name: 'Mixpanel', category: 'analytics', html: /cdn\.mxpnl\.com|mixpanel\.init/i },
    { name: 'Amplitude', category: 'analytics', html: /cdn\.amplitude\.com|amplitude\.getInstance|@amplitude\//i },
    { name: 'Heap', category: 'analytics', html: /cdn\.heapanalytics\.com|heap\.load\(/i },
    { name: 'Hotjar', category: 'analytics', html: /static\.hotjar\.com|hotjar\.com\/c\/hotjar/i },
    { name: 'Microsoft Clarity', category: 'analytics', html: /clarity\.ms\/tag/i },
    { name: 'Plausible', category: 'analytics', html: /plausible\.io\/js/i },
    { name: 'Matomo', category: 'analytics', html: /matomo\.(js|php)|piwik\.(js|php)/i },
    { name: 'PostHog', category: 'analytics', html: /posthog\.(init|com\/static)|us\.i\.posthog\.com|eu\.i\.posthog\.com/i },
    { name: 'FullStory', category: 'analytics', html: /fullstory\.com\/s\/fs\.js|edge\.fullstory\.com/i },
    { name: 'Tealium', category: 'tagManager', html: /tags\.tiqcdn\.com/i },
    // Advertising
    { name: 'Meta Pixel', category: 'advertising', html: /connect\.facebook\.net\/[^"']*\/fbevents\.js|fbq\(\s*['"]init/i },
    { name: 'Google Ads', category: 'advertising', html: /googleadservices\.com|gtag\(\s*['"]config['"]\s*,\s*['"]AW-/i },
    { name: 'LinkedIn Insight Tag', category: 'advertising', html: /snap\.licdn\.com\/li\.lms-analytics|_linkedin_partner_id/i },
    { name: 'TikTok Pixel', category: 'advertising', html: /analytics\.tiktok\.com/i },
    { name: 'X (Twitter) Pixel', category: 'advertising', html: /static\.ads-twitter\.com|twq\(\s*['"]init/i },
    { name: 'Pinterest Tag', category: 'advertising', html: /s\.pinimg\.com\/ct\/core\.js|pintrk\(/i },
    { name: 'Microsoft Advertising', category: 'advertising', html: /bat\.bing\.com\/bat\.js/i },
    { name: 'Reddit Pixel', category: 'advertising', html: /redditstatic\.com\/ads\/pixel\.js|rdt\(\s*['"]init/i },
    { name: 'Criteo', category: 'advertising', html: /static\.criteo\.net/i },
    // Marketing automation and CRM
    { name: 'HubSpot', category: 'marketing', html: /js\.hs-scripts\.com|js\.hsforms\.net|js\.hs-analytics\.net|hbspt\.forms/i },
    { name: 'Marketo', category: 'marketing', html: /munchkin\.marketo\.net|mktoForms|marketo\.com\/js\/forms2/i },
    { name: 'Salesforce Pardot', category: 'marketing', html: /pi\.pardot\.com|pardot\.com\/pd\.js|piAId/i },
    { name: 'Mailchimp', category: 'marketing', html: /chimpstatic\.com|list-manage\.com/i },
    { name: 'Klaviyo', category: 'marketing', html: /static\.klaviyo\.com|klaviyo\.com\/onsite/i },
    { name: 'ActiveCampaign', category: 'marketing', html: /trackcmp\.net|activehosted\.com/i },
    { name: 'Brevo', category: 'marketing', html: /sibautomation\.com|sendinblue\.com|brevo\.com\/js/i },
    { name: 'Customer.io', category: 'marketing', html: /assets\.customer\.io/i },
    { name: 'Braze', category: 'marketing', html: /js\.appboycdn\.com|sdk\.iad-\d+\.braze\.com/i },
    { name: 'Salesforce', category: 'marketing', html: /force\.com\/(servlet|lightning)|salesforce-sites\.com|webto(lead|case)/i },
    { name: 'Zoho', category: 'marketing', html: /zohopublic\.com|salesiq\.zoho|zohostatic\.com/i },
    { name: 'Optimizely', category: 'abTesting', html: /cdn\.optimizely\.com/i },
    { name: 'VWO', category: 'abTesting', html: /dev\.visualwebsiteoptimizer\.com/i },
    // Live chat and support
    { name: 'Intercom', category: 'liveChat', html: /widget\.intercom\.io|js\.intercomcdn\.com|intercomSettings/i },
    { name: 'Drift', category: 'liveChat', html: /js\.driftt\.com|drift\.load\(/i },
    { name: 'Zendesk', category: 'liveChat', html: /static\.zdassets\.com|zopim\.com|zendesk\.com\/embeddable/i },
    { name: 'LiveChat', category: 'liveChat', html: /cdn\.livechatinc\.com/i },
    { name: 'Tawk.to', category: 'liveChat', html: /embed\.tawk\.to/i },
    { name: 'Crisp', category: 'liveChat', html: /client\.crisp\.chat/i },
    { name: 'Freshchat', category: 'liveChat', html: /wchat\.freshchat\.com|freshworks\.com\/widget/i },
    { name: 'Tidio', category: 'liveChat', html: /code\.tidio\.co/i },
    { name: 'Gorgias', category: 'liveChat', html: /config\.gorgias\.chat/i },
    { name: 'Qualified', category: 'liveChat', html: /js\.qualified\.com/i },
    // Payments
    { name: 'Stripe', category: 'payments', html: /js\.stripe\.com/i },
    { name: 'PayPal', category: 'payments', html: /paypal\.com\/sdk\/js|paypalobjects\.com/i },
    { name: 'Klarna', category: 'payments', html: /klarnaservices\.com|x\.klarnacdn\.net/i },
    { name: 'Afterpay', category: 'payments', html: /afterpay\.com|static\.afterpay/i },
    { name: 'Adyen', category: 'payments', html: /checkoutshopper-live\.adyen\.com|adyen\.com\/checkout/i },
    { name: 'Mercado Pago', category: 'payments', html: /sdk\.mercadopago\.com|mercadopago\.com\/integrations/i },
    { name: 'Shop Pay', category: 'payments', html: /shop-pay|shopify-payment-button/i },
    // Consent
    { name: 'OneTrust', category: 'consent', html: /cdn\.cookielaw\.org|optanon/i },
    { name: 'Cookiebot', category: 'consent', html: /consent\.cookiebot\.com/i },
    { name: 'Usercentrics', category: 'consent', html: /app\.usercentrics\.eu|usercentrics\.eu\/browser-ui/i },
    { name: 'Didomi', category: 'consent', html: /sdk\.privacy-center\.org|didomi/i },
    { name: 'TrustArc', category: 'consent', html: /consent\.trustarc\.com/i },
    { name: 'Osano', category: 'consent', html: /cmp\.osano\.com/i },
    // JavaScript frameworks
    { name: 'Next.js', category: 'framework', html: /__NEXT_DATA__|\/_next\/static\//i, header: { 'x-powered-by': /next\.js/i } },
    { name: 'Nuxt', category: 'framework', html: /__NUXT__|\/_nuxt\//i },
    { name: 'Gatsby', category: 'framework', generator: /gatsby/i, html: /___gatsby/i },
    { name: 'Astro', category: 'framework', generator: /astro/i, html: /astro-island|\/_astro\//i },
    { name: 'SvelteKit', category: 'framework', html: /__sveltekit|\/_app\/immutable\//i },
    { name: 'Angular', category: 'framework', html: /ng-version=/i },
    { name: 'Remix', category: 'framework', html: /__remixContext|__remixManifest/i },
    { name: 'Laravel', category: 'framework', cookie: /^laravel_session$/i },
    { name: 'Ruby on Rails', category: 'framework', html: /csrf-param" content="authenticity_token"/i },
    // CDN, hosting and web servers (mostly from response headers)
    { name: 'Cloudflare', category: 'cdn', header: { server: /cloudflare/i, 'cf-ray': /./ } },
    { name: 'Fastly', category: 'cdn', header: { 'x-served-by': /cache-/i, 'fastly-debug-digest': /./, via: /varnish.*fastly|fastly/i } },
    { name: 'Akamai', category: 'cdn', header: { 'x-akamai-transformed': /./, server: /akamai/i, 'akamai-grn': /./ } },
    { name: 'Amazon CloudFront', category: 'cdn', header: { 'x-amz-cf-id': /./, via: /cloudfront/i } },
    { name: 'Google Cloud CDN', category: 'cdn', header: { via: /1\.1 google/i } },
    { name: 'Bunny CDN', category: 'cdn', header: { server: /bunnycdn/i } },
    { name: 'Vercel', category: 'hosting', header: { server: /vercel/i, 'x-vercel-id': /./ } },
    { name: 'Netlify', category: 'hosting', header: { server: /netlify/i, 'x-nf-request-id': /./ } },
    { name: 'GitHub Pages', category: 'hosting', header: { server: /github\.com/i } },
    { name: 'Heroku', category: 'hosting', header: { via: /vegur/i } },
    { name: 'WP Engine', category: 'hosting', header: { 'x-powered-by': /wp engine/i, 'wpe-backend': /./ } },
    { name: 'Kinsta', category: 'hosting', header: { 'x-kinsta-cache': /./ } },
    { name: 'Pantheon', category: 'hosting', header: { 'x-pantheon-styx-hostname': /./ } },
    { name: 'Amazon S3', category: 'hosting', header: { server: /amazons3/i } },
    { name: 'Nginx', category: 'webServer', header: { server: /^nginx/i } },
    { name: 'Apache', category: 'webServer', header: { server: /^apache/i } },
    { name: 'Microsoft IIS', category: 'webServer', header: { server: /microsoft-iis/i } },
    { name: 'LiteSpeed', category: 'webServer', header: { server: /litespeed/i } },
    { name: 'Envoy', category: 'webServer', header: { server: /^envoy/i } },
    { name: 'PHP', category: 'programmingLanguage', header: { 'x-powered-by': /php/i }, cookie: /^PHPSESSID$/i },
    { name: 'ASP.NET', category: 'programmingLanguage', header: { 'x-powered-by': /asp\.net/i, 'x-aspnet-version': /./ }, cookie: /^ASP\.NET_SessionId$/i },
];

// Summary fields: categories with a single value take the first match, the others list every match.
const SINGLE = ['cms', 'websiteBuilder', 'ecommerce', 'cdn', 'hosting', 'webServer'];
const MULTI = ['analytics', 'tagManager', 'advertising', 'marketing', 'liveChat', 'payments', 'consent', 'abTesting', 'framework', 'programmingLanguage'];
export const CATEGORIES = [...SINGLE, ...MULTI];

function cookieNames(setCookies = []) {
    return setCookies.map((line) => line.split(';')[0].split('=')[0].trim()).filter(Boolean);
}

/**
 * @param page {html, headers: {name: value}, setCookies: string[]}
 * @returns {{technologies: {name, category}[], summary: object}}
 */
export function detectTechnologies({ html = '', headers = {}, setCookies = [] }) {
    const h = {};
    for (const [k, v] of Object.entries(headers ?? {})) h[k.toLowerCase()] = String(v);
    h.powered_by = h['powered-by'] ?? h['x-powered-by'] ?? '';
    const generator = [...html.matchAll(/<meta[^>]+name=["']generator["'][^>]*>/gi)]
        .map((m) => /content=["']([^"']*)["']/i.exec(m[0])?.[1] ?? '').join(' ');
    const cookies = cookieNames(setCookies);
    const head = html.length > 2_000_000 ? html.slice(0, 2_000_000) : html;

    const found = [];
    for (const sig of SIGNATURES) {
        let hit = false;
        if (sig.generator && generator && sig.generator.test(generator)) hit = true;
        if (!hit && sig.html && sig.html.test(head)) hit = true;
        if (!hit && sig.header) hit = Object.entries(sig.header).some(([name, re]) => h[name] !== undefined && h[name] !== '' && re.test(h[name]));
        if (!hit && sig.cookie) hit = cookies.some((c) => sig.cookie.test(c));
        if (hit) found.push({ name: sig.name, category: sig.category });
    }
    // HubSpot CMS only when the generator or a hub-id header says so (the HubSpot tracking script alone is marketing).
    const filtered = found.filter((t) => t.name !== 'HubSpot CMS' || /hubspot/i.test(generator) || h['x-hs-hub-id']);
    const summary = {};
    for (const c of SINGLE) summary[c] = filtered.find((t) => t.category === c)?.name ?? null;
    for (const c of MULTI) summary[c] = filtered.filter((t) => t.category === c).map((t) => t.name);
    return { technologies: filtered, summary };
}
