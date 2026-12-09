/**
 * Fields derived from the job title and salary, so users can filter by level and by a yearly salary floor
 * even though every ATS writes them differently.
 */

export const SENIORITY_LEVELS = ['intern', 'junior', 'mid', 'senior', 'lead', 'manager', 'director'];

const RULES = [
    ['intern', /\b(intern|internship|trainee|apprentice(ship)?|werkstudent|working student|co-?op|stagiaire|praktikant(in)?|becari[oa])\b/i],
    ['director', /\b(director|vp|svp|evp|vice[- ]president|head of|chief|c[tefmpo]o|ciso|founding partner|general manager)\b/i],
    // "Product Manager" and "Account Manager" are roles, not people managers.
    ['manager', /\b(?<!(product|project|program|programme|account|customer success|partner|success|community|office|case|territory|category|brand|content|social media|channel)\s)(manager|management lead)\b/i],
    ['lead', /\b(lead|staff|principal|architect|team lead|tech lead|distinguished)\b/i],
    ['senior', /\b(senior|sr\.?|iii|iv|expert)\b/i],
    ['junior', /\b(junior|jr\.?|entry[- ]level|graduate|new grad|early career|associate)\b|\bI$/i],
];

/** Estimated seniority from the job title: intern, junior, mid, senior, lead, manager or director. */
export function seniorityOf(title) {
    const t = String(title ?? '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    for (const [level, re] of RULES) if (re.test(t)) return level;
    return 'mid';
}

const PER_YEAR = { year: 1, month: 12, week: 52, day: 260, hour: 2080 };

/** Maps the interval spellings of each ATS ("1 YEAR", "per-hour-wage", "yearly", "annual") to a key of PER_YEAR. */
export function intervalKey(interval) {
    const s = String(interval ?? '').toLowerCase();
    if (!s) return null;
    if (/year|annual|annum/.test(s)) return 'year';
    if (/month/.test(s)) return 'month';
    if (/week/.test(s)) return 'week';
    if (/day|daily/.test(s)) return 'day';
    if (/hour/.test(s)) return 'hour';
    return null;
}

/**
 * Salary converted to a yearly amount (full-time: 2,080 hours, 260 days). When the ATS gives no interval,
 * amounts of 10,000 or more are taken as yearly and smaller ones are left out, rather than guessed.
 */
export function yearlySalary(job) {
    const min = typeof job.salaryMin === 'number' ? job.salaryMin : null;
    const max = typeof job.salaryMax === 'number' ? job.salaryMax : null;
    if (min === null && max === null) return { min: null, max: null };
    let key = intervalKey(job.salaryInterval);
    if (!key && Math.max(min ?? 0, max ?? 0) >= 10000) key = 'year';
    if (!key) return { min: null, max: null };
    const f = PER_YEAR[key];
    return {
        min: min === null ? null : Math.round(min * f),
        max: max === null ? null : Math.round(max * f),
    };
}
