// Readable, unique key-value store keys like "example.com-pricing-desktop.png".

const MAX_KEY = 250;

/** "https://www.example.com/blog/post?id=1" -> "example.com-blog-post-id-1". */
export function slug(href) {
    const u = new URL(href);
    let s = `${u.hostname.replace(/^www\./, '')}${u.pathname === '/' ? '' : u.pathname}${u.search}`;
    s = s.replace(/[^a-zA-Z0-9.\-_]+/g, '-').replace(/-{2,}/g, '-').replace(/^[-.]+|[-.]+$/g, '');
    return s || 'page';
}

export class KeyNamer {
    constructor(prefix = '') {
        this.prefix = prefix;
        this.used = new Set();
    }

    next(href, device, extension) {
        const tail = `-${device}`;
        const room = MAX_KEY - this.prefix.length - tail.length - extension.length - 6;
        const base = `${slug(href).slice(0, room)}${tail}`;
        let key = `${this.prefix}${base}.${extension}`;
        for (let i = 2; this.used.has(key.toLowerCase()); i++) key = `${this.prefix}${base}-${i}.${extension}`;
        this.used.add(key.toLowerCase());
        return key;
    }
}
