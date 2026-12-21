// "Only new since the last run": the entity ids each state already returned, kept in a named key-value store of the
// user's account so a daily schedule returns (and charges) each new company once.

export const SEEN_STORE = 'pampa-data-us-business-registrations';
export const MAX_SEEN_PER_STATE = 200000;

export const seenKey = (stateKey, state) => `${stateKey}-${state}`;

/** Add this run's ids (with the run time) and keep the newest MAX_SEEN_PER_STATE. */
export function mergeSeen(previous, ids, at, max = MAX_SEEN_PER_STATE) {
    const all = { ...(previous?.ids ?? {}) };
    for (const id of ids) all[id] = at;
    let entries = Object.entries(all);
    if (entries.length > max) {
        entries.sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0));
        entries = entries.slice(0, max);
    }
    return { updatedAt: at, ids: Object.fromEntries(entries) };
}
