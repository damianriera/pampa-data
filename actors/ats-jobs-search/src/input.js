import { SENIORITY_LEVELS } from './enrich.js';

export class InputError extends Error {}

export const ATS = ['greenhouse', 'lever', 'ashby', 'workable'];
const WORKPLACE = ['remote', 'hybrid', 'onsite'];

const list = (v, name) => {
    if (v === undefined || v === null || v === '') return [];
    const arr = Array.isArray(v) ? v : String(v).split(',');
    if (!arr.every((x) => typeof x === 'string')) throw new InputError(`${name} must be a list of text values`);
    return [...new Set(arr.map((x) => x.trim()).filter(Boolean))];
};

/** "https://boards.greenhouse.io/stripe", "jobs.lever.co/spotify/abc" or "Stripe" -> "stripe" */
export function companyKey(value) {
    const s = value.trim().toLowerCase();
    const m = s.match(/^(?:https?:\/\/)?(?:boards|job-boards|jobs|apply)(?:\.eu)?\.(?:greenhouse\.io|lever\.co|ashbyhq\.com|workable\.com)\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : s;
}

export function normalizeInput(raw) {
    const keywords = list(raw.keywords, 'keywords');
    const excludeKeywords = list(raw.excludeKeywords, 'excludeKeywords');
    const locations = list(raw.locations, 'locations');
    const departments = list(raw.departments, 'departments');
    const companies = list(raw.companies, 'companies').map(companyKey);
    const atsSources = list(raw.atsSources, 'atsSources').map((a) => a.toLowerCase());
    const bad = atsSources.find((a) => !ATS.includes(a));
    if (bad) throw new InputError(`atsSources: unknown source "${bad}". Use ${ATS.join(', ')}.`);
    const workplaceTypes = list(raw.workplaceTypes, 'workplaceTypes').map((w) => w.toLowerCase().replace(/[\s_-]/g, ''));
    const badWp = workplaceTypes.find((w) => !WORKPLACE.includes(w));
    if (badWp) throw new InputError(`workplaceTypes: unknown value "${badWp}". Use remote, hybrid or onsite.`);
    if (raw.remoteOnly === true && !workplaceTypes.includes('remote')) workplaceTypes.push('remote');

    let postedWithinDays = null;
    if (raw.postedWithinDays !== undefined && raw.postedWithinDays !== null && raw.postedWithinDays !== '' && raw.postedWithinDays !== 0) {
        postedWithinDays = Number(raw.postedWithinDays);
        if (!Number.isInteger(postedWithinDays) || postedWithinDays < 1 || postedWithinDays > 365) throw new InputError('postedWithinDays must be a whole number from 1 to 365');
    }
    const seniorityLevels = list(raw.seniorityLevels, 'seniorityLevels').map((x) => x.toLowerCase());
    const badLevel = seniorityLevels.find((x) => !SENIORITY_LEVELS.includes(x));
    if (badLevel) throw new InputError(`seniorityLevels: unknown level "${badLevel}". Use ${SENIORITY_LEVELS.join(', ')}.`);
    const salaryCurrencies = list(raw.salaryCurrencies, 'salaryCurrencies').map((x) => x.toUpperCase());
    let minYearlySalary = null;
    if (raw.minYearlySalary !== undefined && raw.minYearlySalary !== null && raw.minYearlySalary !== '' && raw.minYearlySalary !== 0) {
        minYearlySalary = Number(raw.minYearlySalary);
        if (!Number.isFinite(minYearlySalary) || minYearlySalary < 0) throw new InputError('minYearlySalary must be a positive number, e.g. 100000');
    }
    const alertName = String(raw.alertName ?? '').trim();
    if (alertName && !/^[\w .-]{1,60}$/.test(alertName)) throw new InputError('alertName may only use letters, numbers, spaces, dots, dashes and underscores (60 characters at most)');

    const maxResults = raw.maxResults === undefined || raw.maxResults === null ? 1000 : Number(raw.maxResults);
    if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > 50000) throw new InputError('maxResults must be a whole number from 1 to 50000');

    return {
        keywords: keywords.map((k) => k.toLowerCase()),
        excludeKeywords: excludeKeywords.map((k) => k.toLowerCase()),
        locations, departments, companies, atsSources, workplaceTypes,
        salaryOnly: raw.salaryOnly === true,
        seniorityLevels,
        salaryCurrencies,
        minYearlySalary,
        onlyNewJobs: raw.onlyNewJobs === true,
        alertName,
        postedWithinDays,
        maxResults,
    };
}
