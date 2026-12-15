// Company social profile links (copied from our Website Contact and Social Links Finder).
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

/** Store social profiles linked from the home page: the most linked profile per network. */
export function socialLinks(html) {
    const counts = new Map();
    for (const m of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
        const href = m[1].replace(/&amp;/g, '&');
        if (!/^(https?:)?\/\//i.test(href)) continue;
        const s = classifySocial(href.startsWith('//') ? `https:${href}` : href);
        if (!s || s.personal) continue;
        const key = `${s.network} ${s.url.toLowerCase()}`;
        const prev = counts.get(key);
        counts.set(key, { ...s, count: (prev?.count ?? 0) + 1 });
    }
    const best = {};
    for (const s of counts.values()) {
        if (!best[s.network] || s.count > best[s.network].count) best[s.network] = s;
    }
    const out = {};
    for (const network of NETWORKS) if (best[network]) out[network] = best[network].url;
    return out;
}
