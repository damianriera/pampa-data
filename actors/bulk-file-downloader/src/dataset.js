// Reads file URLs from another run's dataset: one or more fields, dotted paths, arrays and objects with a url field.

/** All values at a dotted path; arrays along the way are flattened ("images.url" over [{url}, {url}]). */
export function valuesAt(item, path) {
    let current = [item];
    for (const key of path.split('.')) {
        const next = [];
        for (const v of current) {
            if (v == null) continue;
            const items = Array.isArray(v) ? v : [v];
            for (const it of items) if (it != null && typeof it === 'object' && key in it) next.push(it[key]);
        }
        current = next;
    }
    return current.flat(2);
}

/** Link-like strings from a field value: strings, or objects with url / href / src / downloadUrl. */
export function linksOf(value) {
    const out = [];
    const visit = (v) => {
        if (v == null) return;
        if (Array.isArray(v)) v.forEach(visit);
        else if (typeof v === 'string') out.push(v);
        else if (typeof v === 'object') {
            const link = v.url ?? v.href ?? v.src ?? v.downloadUrl ?? v.link;
            if (typeof link === 'string') out.push(link);
        }
    };
    visit(value);
    return out;
}

/** Per item: [{ value, itemIndex, field }] for every link in the URL fields, plus the name field's text. */
export function extractFromItem(item, itemIndex, urlFields, nameField) {
    const name = nameField ? valuesAt(item, nameField).find((v) => typeof v === 'string' || typeof v === 'number') : undefined;
    const found = [];
    for (const field of urlFields) {
        for (const link of linksOf(valuesAt(item, field))) found.push({ value: link, itemIndex, field, name: name == null ? undefined : String(name) });
    }
    return found;
}

/**
 * Pages through a dataset with `getPage(offset, limit)` -> { items, total } and returns the links found,
 * stopping after `maxLinks`. Also returns how many items were read and how many had no link.
 */
export async function readDatasetLinks(getPage, { urlFields, nameField, maxLinks, pageSize = 1000 }) {
    const links = [];
    let offset = 0;
    let itemsRead = 0;
    let itemsWithoutLink = 0;
    for (;;) {
        const { items } = await getPage(offset, pageSize);
        if (!items.length) break;
        for (const [i, item] of items.entries()) {
            const found = extractFromItem(item, offset + i, urlFields, nameField);
            if (!found.length) itemsWithoutLink++;
            links.push(...found);
        }
        itemsRead += items.length;
        offset += items.length;
        if (links.length >= maxLinks || items.length < pageSize) break;
    }
    return { links: links.slice(0, maxLinks), itemsRead, itemsWithoutLink };
}
