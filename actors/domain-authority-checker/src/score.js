// Turns Common Crawl web graph numbers into the 0-100 authority score and a readable result row.

/**
 * 0-100 score for one rank among all domains in the graph:
 * 100 * (1 - (log10(rank) / log10(totalDomains))^2), at least 1 for any ranked domain.
 * The squared log makes the top of the scale hard to reach, like other "domain authority" metrics:
 * rank 100 scores about 94, rank 10,000 about 76, rank 1M about 46, rank 10M about 26.
 */
export function rankScore(rank, totalDomains) {
    if (!rank || !totalDomains || rank < 1) return 0;
    const x = Math.log10(rank) / Math.log10(totalDomains);
    return Math.max(1, Math.min(100, Math.round(100 * (1 - Math.min(1, x) ** 2))));
}

/**
 * Authority score: the average of the harmonic centrality score (how close the domain is to every other
 * domain through links, hard to game) and the PageRank score (how much link weight flows into it).
 */
export function authorityScore(hcPos, prPos, totalDomains) {
    if (!hcPos || !prPos) return rankScore(hcPos || prPos, totalDomains);
    return Math.max(1, Math.round((rankScore(hcPos, totalDomains) + rankScore(prPos, totalDomains)) / 2));
}

export function tierOf(rank) {
    if (!rank) return 'Not ranked';
    if (rank <= 1000) return 'Top 1K';
    if (rank <= 10000) return 'Top 10K';
    if (rank <= 100000) return 'Top 100K';
    if (rank <= 1000000) return 'Top 1M';
    if (rank <= 10000000) return 'Top 10M';
    return 'Below top 10M';
}

/** Percentage of graph domains ranked above this one, with a precision that suits the size. */
export function topPercent(rank, totalDomains) {
    const p = (100 * rank) / totalDomains;
    if (p >= 1) return Math.round(p * 10) / 10;
    return Number(p.toPrecision(2));
}

export function buildItem(target, rec, meta, tranco) {
    const total = meta.totalDomainsInGraph;
    const item = {
        domain: target.domain,
        input: target.input,
        authorityScore: authorityScore(rec.hcPos, rec.prPos, total),
        tier: tierOf(rec.hcPos),
        referringDomains: rec.refDomains,
        harmonicCentralityRank: rec.hcPos,
        harmonicCentrality: rec.hcVal,
        pageRankRank: rec.prPos,
        pageRank: rec.prVal,
        topPercent: topPercent(rec.hcPos, total),
        subdomainsCrawled: rec.hosts,
        totalDomainsInGraph: total,
        graphRelease: meta.release,
    };
    if (tranco) {
        item.trancoRank = tranco.ranks.get(target.domain) ?? null;
        item.trancoListDate = tranco.createdOn;
    }
    return item;
}
