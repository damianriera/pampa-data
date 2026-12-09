import assert from 'node:assert/strict';
import test from 'node:test';

import { alertKey, SeenJobs } from '../src/alerts.js';
import { intervalKey, seniorityOf, yearlySalary } from '../src/enrich.js';
import { normalizeInput, InputError } from '../src/input.js';
import { buildMatcher, expandJob, jobKey } from '../src/search.js';
import { searchIndex } from '../src/search-run.js';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const row = (o) => ({ company: 'Acme', ats: 'greenhouse', boardSlug: 'acme', jobId: '1', title: 'Software Engineer', location: 'New York, NY', postedAt: '2026-12-06T00:00:00.000Z', url: 'https://x/1', ...o });

test('seniority from titles', () => {
    const cases = {
        'Software Engineering Intern': 'intern',
        'Werkstudent Marketing': 'intern',
        'VP of Engineering': 'director',
        'Head of Data': 'director',
        'Director, Product Design': 'director',
        'Engineering Manager, Payments': 'manager',
        'Senior Engineering Manager': 'manager',
        'Senior Product Manager': 'senior',
        'Product Manager': 'mid',
        'Account Manager': 'mid',
        'Staff Software Engineer': 'lead',
        'Principal Data Scientist': 'lead',
        'Sr. Backend Engineer': 'senior',
        'Software Engineer III': 'senior',
        'Junior Frontend Developer': 'junior',
        'Software Engineer I': 'junior',
        'Software Engineer II': 'mid',
        'New Grad Software Engineer': 'junior',
        'Data Analyst': 'mid',
    };
    for (const [title, level] of Object.entries(cases)) assert.equal(seniorityOf(title), level, title);
    assert.equal(seniorityOf(''), null);
});

test('salary is converted to a yearly amount', () => {
    assert.equal(intervalKey('1 HOUR'), 'hour');
    assert.equal(intervalKey('per-year-salary'), 'year');
    assert.equal(intervalKey('per-month-salary'), 'month');
    assert.deepEqual(yearlySalary({ salaryMin: 50, salaryMax: 60, salaryInterval: 'hour' }), { min: 104000, max: 124800 });
    assert.deepEqual(yearlySalary({ salaryMin: 5000, salaryMax: null, salaryInterval: 'month' }), { min: 60000, max: null });
    assert.deepEqual(yearlySalary({ salaryMin: 120000, salaryMax: 150000, salaryInterval: null }), { min: 120000, max: 150000 });
    assert.deepEqual(yearlySalary({ salaryMin: 45, salaryMax: 55, salaryInterval: null }), { min: null, max: null });
    assert.deepEqual(yearlySalary({}), { min: null, max: null });
});

test('input: new filters are validated', () => {
    const i = normalizeInput({ seniorityLevels: ['Senior', 'lead'], salaryCurrencies: 'usd, eur', minYearlySalary: 100000, onlyNewJobs: true, alertName: 'Remote data jobs' });
    assert.deepEqual(i.seniorityLevels, ['senior', 'lead']);
    assert.deepEqual(i.salaryCurrencies, ['USD', 'EUR']);
    assert.equal(i.minYearlySalary, 100000);
    assert.equal(i.onlyNewJobs, true);
    assert.throws(() => normalizeInput({ seniorityLevels: ['ninja'] }), InputError);
    assert.throws(() => normalizeInput({ minYearlySalary: -5 }), InputError);
    assert.throws(() => normalizeInput({ alertName: 'a/b' }), InputError);
    assert.equal(normalizeInput({}).onlyNewJobs, false);
});

test('matcher: seniority, currency and minimum yearly salary', () => {
    const m = buildMatcher(normalizeInput({ seniorityLevels: ['senior'], salaryCurrencies: ['USD'], minYearlySalary: 150000 }), NOW);
    const paid = { salaryMin: 140000, salaryMax: 180000, salaryCurrency: 'USD', salaryInterval: 'year' };
    assert.ok(m(row({ title: 'Senior Software Engineer', ...paid })));
    assert.ok(!m(row({ title: 'Software Engineer', ...paid })));
    assert.ok(!m(row({ title: 'Senior Software Engineer', ...paid, salaryCurrency: 'EUR' })));
    assert.ok(!m(row({ title: 'Senior Software Engineer', ...paid, salaryMax: 149000 })));
    assert.ok(m(row({ title: 'Senior Software Engineer', salaryMin: 80, salaryMax: 90, salaryCurrency: 'usd', salaryInterval: '1 HOUR' })));
    assert.ok(!m(row({ title: 'Senior Software Engineer' })));
});

test('expandJob adds seniority and yearly salary', () => {
    const j = expandJob(row({ title: 'Staff Engineer', salaryMin: 10000, salaryMax: 12000, salaryInterval: 'month' }), '2026-12-07T00:00:00Z');
    assert.equal(j.seniority, 'lead');
    assert.equal(j.salaryYearlyMin, 120000);
    assert.equal(j.salaryYearlyMax, 144000);
});

test('alert key follows the filters, not their order, and the name wins', () => {
    const a = normalizeInput({ keywords: ['data', 'ml'], locations: ['Remote'] });
    const b = normalizeInput({ keywords: ['ml', 'data'], locations: ['Remote'], maxResults: 10 });
    const c = normalizeInput({ keywords: ['data'], locations: ['Remote'] });
    assert.equal(alertKey(a), alertKey(b));
    assert.notEqual(alertKey(a), alertKey(c));
    assert.equal(alertKey(normalizeInput({ alertName: 'My Daily Alert' })), 'alert-my-daily-alert');
});

test('seen jobs are remembered for 90 days', () => {
    const s = new SeenJobs(null);
    assert.ok(s.isFirstRun);
    s.add('greenhouse:acme:1', NOW - 100 * 86400000);
    s.add('greenhouse:acme:2', NOW);
    const again = new SeenJobs(s.toRecord(NOW));
    assert.ok(!again.isFirstRun);
    assert.ok(!again.has('greenhouse:acme:1'));
    assert.ok(again.has('greenhouse:acme:2'));
});

test('only new jobs: seen jobs do not take the newest-first slots', async () => {
    const rows = [
        row({ jobId: '1', postedAt: '2026-12-07T00:00:00Z' }),
        row({ jobId: '2', postedAt: '2026-12-06T00:00:00Z' }),
        row({ jobId: '3', postedAt: '2026-12-05T00:00:00Z' }),
    ];
    const reader = {
        getMeta: async () => ({ updatedAt: '2026-12-07T06:00:00Z', jobs: 3, shards: [{ key: 's0', jobs: 3 }] }),
        scanShard: async (_key, cb) => { rows.forEach(cb); return rows.length; },
    };
    const seen = new SeenJobs({ jobs: { [jobKey(rows[0])]: NOW } });
    const res = await searchIndex(normalizeInput({ maxResults: 1 }), reader, { now: NOW, seen });
    assert.equal(res.matched, 2);
    assert.deepEqual(res.rows.map((r) => r.jobId), ['2']);
});
