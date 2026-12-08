// Combined files for LLM tools, following the llms.txt proposal (https://llmstxt.org): an index of pages with one-line
// descriptions, and llms-full.txt with every page's Markdown.

export const MAX_COMBINED_BYTES = 40 * 1024 * 1024;

const oneLine = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Groups pages by website, in crawl order. */
function bySite(pages) {
    const sites = new Map();
    for (const p of pages) {
        const host = new URL(p.url).hostname.replace(/^www\./, '');
        if (!sites.has(host)) sites.set(host, []);
        sites.get(host).push(p);
    }
    return sites;
}

/** llms.txt: "# site", then "- [Title](url): description" per page. */
export function buildLlmsTxt(pages) {
    const parts = [];
    for (const [host, list] of bySite(pages)) {
        const home = list.find((p) => new URL(p.url).pathname === '/') ?? list[0];
        parts.push(`# ${host}`);
        if (home?.description) parts.push(`> ${oneLine(home.description)}`);
        parts.push('## Pages');
        // A description shared by many pages is the site's default, not a page summary.
        const counts = new Map();
        for (const p of list) counts.set(oneLine(p.description), (counts.get(oneLine(p.description)) ?? 0) + 1);
        const own = (p) => p.description && (counts.get(oneLine(p.description)) === 1 || p === home);
        parts.push(list.map((p) => `- [${oneLine(p.title) || p.url}](${p.url})${own(p) ? `: ${oneLine(p.description)}` : ''}`).join('\n'));
    }
    return `${parts.join('\n\n')}\n`;
}

/**
 * Appends pages to llms-full.txt text until the size limit. Returns { text, pagesIncluded, truncated }.
 * Each page starts with its Markdown (which opens with the page H1) and a Source line.
 */
export class FullTextBuilder {
    constructor(maxBytes = MAX_COMBINED_BYTES) {
        this.maxBytes = maxBytes;
        this.parts = [];
        this.bytes = 0;
        this.pagesIncluded = 0;
        this.truncated = false;
    }

    add(page) {
        if (this.truncated) return false;
        const part = `${page.markdown.trim()}\n\nSource: ${page.url}\n`;
        const size = Buffer.byteLength(part) + 6;
        if (this.bytes + size > this.maxBytes) {
            this.truncated = true;
            return false;
        }
        this.parts.push(part);
        this.bytes += size;
        this.pagesIncluded++;
        return true;
    }

    toString() {
        return this.parts.join('\n---\n\n');
    }
}
