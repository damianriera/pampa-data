import assert from 'node:assert/strict';
import test from 'node:test';

import { fetchAshby } from '../src/ats/ashby.js';
import { fetchGreenhouse } from '../src/ats/greenhouse.js';
import { fetchLever } from '../src/ats/lever.js';
import { fetchWorkable } from '../src/ats/workable.js';
import { fakeHttp, fixture } from './helpers.js';

const KEYS = ['company', 'ats', 'boardSlug', 'jobId', 'title', 'department', 'team', 'location', 'locations', 'country',
    'workplaceType', 'isRemote', 'employmentType', 'salaryMin', 'salaryMax', 'salaryCurrency', 'salaryInterval', 'salaryText',
    'postedAt', 'updatedAt', 'url', 'applyUrl', 'requisitionId'];

test('greenhouse: company name, pay range and no description in the index', async () => {
    const jobs = await fetchGreenhouse({ slug: 'airbnb' }, { http: fakeHttp({ '/airbnb/jobs': fixture('greenhouse_board.json') }) });
    assert.equal(jobs.length, 3);
    assert.deepEqual(Object.keys(jobs[0]), KEYS);
    assert.equal(jobs[0].company, 'Airbnb');
    assert.equal(jobs[0].ats, 'greenhouse');
    assert.ok(jobs[0].salaryMin > 0 && jobs[0].salaryMax >= jobs[0].salaryMin);
    assert.ok(jobs[0].salaryCurrency);
    assert.equal(jobs[2].salaryMin, null);
    assert.match(jobs[0].postedAt, /^\d{4}-\d\d-\d\dT/);
    assert.ok(jobs.every((j) => !('description' in j)));
});

test('lever: postings become jobs with commitment and team', async () => {
    const jobs = await fetchLever({ slug: 'spotify' }, { http: fakeHttp({ 'postings/spotify': fixture('lever_postings.json') }) });
    assert.equal(jobs.length, 3);
    assert.deepEqual(Object.keys(jobs[0]), KEYS);
    assert.equal(jobs[0].ats, 'lever');
    assert.ok(jobs[0].title && jobs[0].url.startsWith('https://jobs.lever.co/spotify/'));
    assert.ok(jobs[0].postedAt);
});

test('ashby: compensation and remote flag', async () => {
    const jobs = await fetchAshby({ slug: 'ramp' }, { http: fakeHttp({ 'job-board/ramp': fixture('ashby_board.json') }) });
    assert.equal(jobs.length, 3);
    assert.ok(jobs[0].salaryMin > 0);
    assert.equal(jobs[0].salaryCurrency, 'USD');
    assert.equal(jobs[2].isRemote, true);
});

test('workable: widget feed with locations, remote flag and company name', async () => {
    const jobs = await fetchWorkable({ slug: 'huggingface' }, { http: fakeHttp({ 'accounts/huggingface': fixture('workable_account.json') }) });
    assert.equal(jobs.length, 3);
    assert.deepEqual(Object.keys(jobs[0]), KEYS);
    assert.equal(jobs[0].company, 'Hugging Face');
    assert.equal(jobs[0].ats, 'workable');
    assert.equal(jobs[0].isRemote, true);
    assert.equal(jobs[0].workplaceType, 'remote');
    assert.equal(jobs[0].location, 'Paris, Île-de-France, France');
    assert.equal(jobs[0].country, 'FR');
    assert.equal(jobs[0].postedAt, '2026-05-29T00:00:00.000Z');
    assert.match(jobs[0].applyUrl, /\/apply$/);
});

test('salary parsing handles European thousands separators', async () => {
    const { parseMoneyRange } = await import('../src/text.js');
    assert.deepEqual(parseMoneyRange('€67.000', '€106.000 EUR'), { min: 67000, max: 106000, currency: 'EUR' });
    assert.deepEqual(parseMoneyRange('791.300 kr', '1.251.700 kr NOK'), { min: 791300, max: 1251700, currency: 'NOK' });
    assert.deepEqual(parseMoneyRange('307 800 zł', '486 900 zł PLN'), { min: 307800, max: 486900, currency: 'PLN' });
    assert.deepEqual(parseMoneyRange('$85.50', '$95.25'), { min: 85.5, max: 95.25, currency: 'USD' });
    assert.deepEqual(parseMoneyRange('$204K', '$280K'), { min: 204000, max: 280000, currency: 'USD' });
});
