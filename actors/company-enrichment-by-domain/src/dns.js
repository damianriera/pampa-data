// DNS records of the company domain: the email provider (MX) and SaaS tools the domain is verified with or sends
// email through (TXT verification tokens and SPF includes). Public records, no network beyond DNS.
import { Resolver } from 'node:dns/promises';

const MX_PROVIDERS = [
    [/google\.com$|googlemail\.com$|smtp\.google\.com$/i, 'Google Workspace'],
    [/outlook\.com$|protection\.outlook\.com$/i, 'Microsoft 365'],
    [/pphosted\.com$/i, 'Proofpoint'],
    [/mimecast\.com$|mimecast\.co\.za$/i, 'Mimecast'],
    [/barracudanetworks\.com$/i, 'Barracuda'],
    [/messagelabs\.com$/i, 'Broadcom Email Security'],
    [/iphmx\.com$/i, 'Cisco Secure Email'],
    [/zoho\.(com|eu|in)$/i, 'Zoho Mail'],
    [/secureserver\.net$/i, 'GoDaddy'],
    [/mail\.protection\.outlook\.com$/i, 'Microsoft 365'],
    [/protonmail\.ch$/i, 'Proton Mail'],
    [/messagingengine\.com$/i, 'Fastmail'],
    [/yandex\.(net|ru)$/i, 'Yandex Mail'],
    [/qq\.com$/i, 'Tencent Exmail'],
    [/amazonaws\.com$|awsapps\.com$/i, 'Amazon WorkMail / SES'],
    [/ovh\.net$/i, 'OVHcloud'],
    [/ionos\.(com|de|es|co\.uk)$|kundenserver\.de$/i, 'IONOS'],
    [/hostinger\.com$/i, 'Hostinger'],
];

const TXT_TOOLS = [
    [/^google-site-verification=/i, 'Google Search Console'],
    [/^MS=ms\d+/i, 'Microsoft 365'],
    [/^facebook-domain-verification=/i, 'Meta Business'],
    [/^atlassian-domain-verification=/i, 'Atlassian'],
    [/^docusign=/i, 'DocuSign'],
    [/^adobe-idp-site-verification=|^adobe-sign-verification=/i, 'Adobe'],
    [/^apple-domain-verification=/i, 'Apple'],
    [/^stripe-verification=/i, 'Stripe'],
    [/^zoom-domain-verification|^ZOOM_verify_/i, 'Zoom'],
    [/^slack-domain-verification=/i, 'Slack'],
    [/^miro-verification=/i, 'Miro'],
    [/^notion-domain-verification/i, 'Notion'],
    [/^dropbox-domain-verification=/i, 'Dropbox'],
    [/^hubspot-developer-verification=|^hubspot-domain-verification/i, 'HubSpot'],
    [/^salesforce-domain-verification|^sfdc-domain-verification/i, 'Salesforce'],
    [/^openai-domain-verification=/i, 'OpenAI'],
    [/^anthropic-domain-verification/i, 'Anthropic'],
    [/^cursor-domain-verification/i, 'Cursor'],
    [/^github-verification|^_github-challenge/i, 'GitHub'],
    [/^figma-domain-verification/i, 'Figma'],
    [/^canva-site-verification/i, 'Canva'],
    [/^webexdomainverification/i, 'Webex'],
    [/^citrix-verification-code/i, 'Citrix'],
    [/^onetrust-domain-verification/i, 'OneTrust'],
    [/^klaviyo-site-verification/i, 'Klaviyo'],
    [/^mailchimp=|^mandrill_verify/i, 'Mailchimp'],
    [/^intercom-domain-validation/i, 'Intercom'],
    [/^segment-site-verification/i, 'Segment'],
    [/^twilio-domain-verification/i, 'Twilio'],
    [/^yandex-verification/i, 'Yandex'],
    [/^globalsign-domain-verification|^_globalsign/i, 'GlobalSign'],
    [/^Dynatrace-site-verification/i, 'Dynatrace'],
    [/^wrike-verification/i, 'Wrike'],
    [/^asana-verification/i, 'Asana'],
    [/^loom-site-verification/i, 'Loom'],
    [/^teamviewer-sso-verification/i, 'TeamViewer'],
    [/^workplace-domain-verification/i, 'Workplace'],
    [/^amazonses:/i, 'Amazon SES'],
    [/^pardot\d*=|^pardot_/i, 'Salesforce Pardot'],
];

const SPF_TOOLS = [
    [/_spf\.google\.com/i, 'Google Workspace'],
    [/spf\.protection\.outlook\.com/i, 'Microsoft 365'],
    [/sendgrid\.net/i, 'SendGrid'],
    [/mailgun\.org/i, 'Mailgun'],
    [/amazonses\.com/i, 'Amazon SES'],
    [/servers\.mcsv\.net|mailchimp/i, 'Mailchimp'],
    [/spf\.mandrillapp\.com/i, 'Mailchimp Transactional'],
    [/_spf\.salesforce\.com|exacttarget\.com|cust-spf\.exacttarget/i, 'Salesforce'],
    [/hubspotemail\.net|hubspot/i, 'HubSpot'],
    [/mktomail\.com/i, 'Marketo'],
    [/zendesk\.com/i, 'Zendesk'],
    [/freshdesk\.com/i, 'Freshdesk'],
    [/intercom\.io|intercom\.com/i, 'Intercom'],
    [/helpscoutemail\.com/i, 'Help Scout'],
    [/spf\.mtasv\.net/i, 'Postmark'],
    [/sparkpostmail\.com/i, 'SparkPost'],
    [/zoho\.(com|eu)/i, 'Zoho'],
    [/spf\.brevo\.com|sendinblue\.com/i, 'Brevo'],
    [/klaviyo/i, 'Klaviyo'],
    [/customer\.io|customeriomail/i, 'Customer.io'],
    [/atlassian\.net/i, 'Atlassian'],
    [/pphosted\.com/i, 'Proofpoint'],
    [/mimecast/i, 'Mimecast'],
    [/stripe\.com/i, 'Stripe'],
    [/shopify\.com/i, 'Shopify'],
    [/greenhouse\.io/i, 'Greenhouse'],
    [/workday\.com/i, 'Workday'],
    [/docusign\.net/i, 'DocuSign'],
];

/** "aspmx.l.google.com" -> "Google Workspace"; the first MX with a known provider wins (lowest priority first). */
export function emailProviderFromMx(mx = []) {
    const sorted = [...mx].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
    for (const { exchange } of sorted) {
        const host = String(exchange ?? '').toLowerCase().replace(/\.$/, '');
        for (const [re, name] of MX_PROVIDERS) if (re.test(host)) return name;
    }
    if (!sorted.length) return null;
    return 'Other (own mail server)';
}

/** Tools named by TXT verification records and SPF includes, deduplicated. */
export function toolsFromTxt(txt = []) {
    const tools = new Set();
    for (const record of txt) {
        const value = Array.isArray(record) ? record.join('') : String(record);
        for (const [re, name] of TXT_TOOLS) if (re.test(value.trim())) tools.add(name);
        if (/^v=spf1/i.test(value.trim())) {
            for (const [re, name] of SPF_TOOLS) if (re.test(value)) tools.add(name);
        }
    }
    return [...tools].sort();
}

const resolver = new Resolver({ timeout: 4000, tries: 2 });

/** DNS over HTTPS (Cloudflare's public JSON API), used when the local resolver returns nothing. */
export async function dohLookup(domain, type, { fetchImpl = fetch } = {}) {
    const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`;
    const res = await fetchImpl(url, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`DoH HTTP ${res.status}`);
    const data = await res.json();
    const answers = (data.Answer ?? []).filter((a) => a.type === (type === 'MX' ? 15 : 16));
    if (type === 'MX') {
        return answers.map((a) => {
            const [priority, exchange] = String(a.data).split(/\s+/);
            return { priority: Number(priority), exchange: (exchange ?? '').replace(/\.$/, '') };
        }).filter((r) => r.exchange);
    }
    // TXT data comes quoted, long records split into several quoted strings.
    return answers.map((a) => [String(a.data).replace(/^"|"$/g, '').replace(/"\s*"/g, '')]);
}

/** MX and TXT of a domain; failures give empty lists (a domain without MX simply has no email provider). */
export async function lookupDns(domain, { resolverImpl = resolver, fetchImpl = fetch } = {}) {
    let [mx, txt] = await Promise.all([
        resolverImpl.resolveMx(domain).catch(() => []),
        resolverImpl.resolveTxt(domain).catch(() => []),
    ]);
    if (!mx.length && !txt.length) {
        [mx, txt] = await Promise.all([
            dohLookup(domain, 'MX', { fetchImpl }).catch(() => []),
            dohLookup(domain, 'TXT', { fetchImpl }).catch(() => []),
        ]);
    }
    return {
        mxHosts: [...mx].sort((a, b) => a.priority - b.priority).map((r) => r.exchange.toLowerCase().replace(/\.$/, '')).slice(0, 5),
        emailProvider: emailProviderFromMx(mx),
        dnsTools: toolsFromTxt(txt),
    };
}
