import { addDays } from './input.js';
import { lit } from './states.js';

export const PAGE_SIZE = 1000;

/** The SoQL $where for one state and the user's filters (dates, names, places, active status). */
export function buildWhere(state, input) {
    const f = state.fields;
    const parts = [];
    if (state.baseWhere) parts.push(state.baseWhere());
    const from = input.registeredFrom;
    const to = input.registeredTo ? addDays(input.registeredTo, 1) : null; // registeredTo is inclusive
    if (from || to) {
        const col = state.dateExpr ?? f.date;
        if (from) parts.push(`${col} >= ${lit(`${from}T00:00:00`)}`);
        if (to) parts.push(`${col} < ${lit(`${to}T00:00:00`)}`);
    }
    if (input.activeOnly && state.activeWhere) parts.push(state.activeWhere());
    if (input.nameKeywords.length) parts.push(`(${input.nameKeywords.map((k) => `upper(${f.name}) like ${lit(`%${k}%`)}`).join(' OR ')})`);
    if (input.cities.length) parts.push(`upper(${f.city}) in (${input.cities.map(lit).join(', ')})`);
    if (input.zipCodes.length) parts.push(`(${input.zipCodes.map((z) => `starts_with(${f.zip}, ${lit(z)})`).join(' OR ')})`);
    return parts.join(' AND ');
}

export function buildUrl(state, input, offset, limit = PAGE_SIZE) {
    const f = state.fields;
    const order = `${state.dateExpr ?? f.date} DESC, ${f.id}`;
    const params = new URLSearchParams();
    const where = buildWhere(state, input);
    if (where) params.set('$where', where);
    params.set('$order', order);
    params.set('$limit', String(limit));
    params.set('$offset', String(offset));
    return `https://${state.host}/resource/${state.dataset}.json?${params}`;
}
