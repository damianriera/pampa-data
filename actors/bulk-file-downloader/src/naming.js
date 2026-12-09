// File names from a template like "{index}-{name}.{ext}", made safe for key-value store keys and ZIP paths.

export const TOKENS = ['name', 'ext', 'index', 'host', 'hash', 'field'];
const MAX_KEY = 250;

/** Throws a message when the template uses an unknown token or cannot make unique names. */
export function checkTemplate(template) {
    const used = [...template.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
    const bad = used.filter((t) => !TOKENS.includes(t));
    if (bad.length) return `unknown placeholder {${bad[0]}}; use ${TOKENS.map((t) => `{${t}}`).join(', ')}`;
    if (!used.length) return 'use at least one placeholder, for example {name}.{ext}';
    return null;
}

/** "Red Shoes (1)" -> "Red-Shoes-(1)". Keeps only characters a key-value store key allows. */
export function safePart(value) {
    let s = String(value ?? '');
    s = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/[^a-zA-Z0-9!\-_.'()]+/g, '-').replace(/-{2,}/g, '-').replace(/^[-.]+|[-.]+$/g, '');
    return s;
}

/** The original file name without its extension, or "" when the URL has no usable name. */
export function stemOf(fileName) {
    const s = String(fileName ?? '').replace(/\.[a-z0-9]{1,8}$/i, '');
    return safePart(s);
}

/**
 * Renders the template into a relative path ("folder/name.ext"); "/" in the template makes folders inside a ZIP.
 * vars: { fileName, ext, index, host, sha256, field }.
 */
export function renderTemplate(template, vars) {
    const values = {
        name: stemOf(vars.fileName) || `file-${vars.index}`,
        ext: vars.ext,
        index: String(vars.index).padStart(vars.indexWidth ?? 1, '0'),
        host: safePart(vars.host),
        hash: (vars.sha256 ?? '').slice(0, 12),
        field: safePart(String(vars.field ?? '').slice(0, 120)) || `file-${vars.index}`,
    };
    const parts = template.split('/').map((part) => part.replace(/\{(\w+)\}/g, (_, t) => values[t] ?? '')).map((p) => p.replace(/[^a-zA-Z0-9!\-_.'()]+/g, '-').replace(/^[-.]+|[-]+$/g, '')).filter(Boolean);
    let path = parts.join('/');
    if (!path) path = `file-${vars.index}.${vars.ext}`;
    return path;
}

/** Gives each file its own name; a repeated name gets "-2", "-3" before the extension. */
export class Namer {
    constructor(prefix = '') {
        this.prefix = prefix;
        this.used = new Set();
    }

    /** Returns { key, zipPath }: key for the key-value store (no "/"), zipPath for the ZIP (keeps folders). */
    next(path) {
        const m = /^(.*?)(\.[a-zA-Z0-9]{1,8})?$/.exec(path);
        const base = m[1];
        const ext = m[2] ?? '';
        const room = MAX_KEY - this.prefix.length - ext.length - 6;
        const trimmed = base.slice(0, room);
        let candidate = `${trimmed}${ext}`;
        for (let i = 2; this.used.has(candidate.toLowerCase()) || this.used.has(this.flat(candidate).toLowerCase()); i++) candidate = `${trimmed}-${i}${ext}`;
        this.used.add(candidate.toLowerCase());
        this.used.add(this.flat(candidate).toLowerCase());
        return { key: `${this.prefix}${this.flat(candidate)}`, zipPath: candidate };
    }

    flat(path) {
        return path.replace(/\//g, '_');
    }
}
