import { fetchJson } from '../http.js';
import { toIso, uniq, workplaceFromText } from '../text.js';
import { makeJob } from '../job.js';

const place = (l) => [l.city, l.region, l.country].filter(Boolean).join(', ');

export function normalizeWorkableJob(j, { boardSlug, companyName }) {
    const locs = (j.locations ?? []).filter((l) => !l.hidden);
    const main = place({ city: j.city, region: j.state, country: j.country }) || (locs[0] ? place(locs[0]) : null);
    const remote = j.telecommuting === true;
    return makeJob({
        company: companyName || boardSlug,
        ats: 'workable',
        boardSlug,
        jobId: j.shortcode,
        title: j.title,
        department: j.department,
        location: main,
        locations: uniq([main, ...locs.map(place)]),
        country: locs[0]?.countryCode || j.country,
        workplaceType: remote ? 'remote' : workplaceFromText(j.title, main),
        isRemote: remote,
        employmentType: j.employment_type,
        postedAt: toIso(j.published_on || j.created_at),
        url: j.url || j.shortlink,
        applyUrl: j.application_url,
        requisitionId: j.code,
    });
}

/** Workable's public job widget feed: the same JSON the embeddable careers widget reads. */
export async function fetchWorkable(board, { http = fetchJson } = {}) {
    const data = await http(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(board.slug)}`);
    return (data.jobs ?? []).map((j) => normalizeWorkableJob(j, { boardSlug: board.slug, companyName: data.name }));
}
