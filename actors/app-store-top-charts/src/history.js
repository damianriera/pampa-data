// Rank changes since the previous run, kept in a named key-value store of the user's account.

export const STATE_STORE = 'pampa-data-app-store-top-charts';
export const stateRecordKey = (stateKey, country, chart) => `${stateKey}--${country}--${chart}`;

/** A compact snapshot: app id -> rank, plus names for apps that drop out. */
export function toSnapshot(entries, at) {
    return { at, ranks: Object.fromEntries(entries.map((e) => [e.appId, [e.rank, e.name]])) };
}

/**
 * Compare the current chart with a previous snapshot. rankChange is positive when an app moved up.
 * Only ranks inside `maxRank` count on both sides, so a smaller maxRank does not invent new entries.
 */
export function compare(entries, previous, maxRank) {
    const prevRanks = new Map();
    for (const [id, [rank, name]] of Object.entries(previous?.ranks ?? {})) {
        if (rank <= maxRank) prevRanks.set(id, { rank, name });
    }
    const changes = new Map();
    for (const e of entries) {
        const p = prevRanks.get(e.appId);
        changes.set(e.appId, previous
            ? { previousRank: p?.rank ?? null, rankChange: p ? p.rank - e.rank : null, isNewEntry: !p, previousRunAt: previous.at ?? null }
            : { previousRank: null, rankChange: null, isNewEntry: null, previousRunAt: null });
    }
    const current = new Set(entries.map((e) => e.appId));
    const droppedOut = previous
        ? [...prevRanks].filter(([id]) => !current.has(id)).map(([appId, p]) => ({ appId, name: p.name, previousRank: p.rank }))
        : [];
    return { changes, droppedOut };
}
