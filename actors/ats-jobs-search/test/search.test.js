import assert from 'node:assert/strict';
import test from 'node:test';

import { encodeShard, decodeShard } from '../src/index-format.js';
import { normalizeInput, companyKey, InputError } from '../src/input.js';
import { compactJob, crawlBoards, keepPrevious, pickBoards } from '../src/refresh.js';
import { buildMatcher, expandJob, NewestFirst, wordRegex } from '../src/search.js';
import { searchIndex } from '../src/search-run.js';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const row = (o) => ({ company: 'Acme', ats: 'greenhouse', boardSlug: 'acme', jobId: '1', title: 'Software Engineer', location: 'New York, NY', postedAt: '2026-12-06T00:00:00.000Z', url: 'https://x/1', ...o });

test('input: defaults, lists from text, board URLs become company keys', () => {
    const i = normalizeInput({ keywords: 'Engineer, data', companies: ['https://boards.greenhouse.io/Stripe', 'jobs.lever.co/spotify/abc', 'Hugging Face'], remoteOnly: true });
    assert.deepEqual(i.keywords, ['engineer', 'data']);
    assert.deepEqual(i.companies, ['stripe', 'spotify', 'hugging face']);
    assert.deepEqual(i.workplaceTypes, ['remote']);
    assert.equal(i.maxResults, 1000);
    assert.equal(i.postedWithinDays, null);
    assert.equal(companyKey('https://apply.workable.com/huggingface/j/123'), 'huggingface');
    assert.throws(() => normalizeInput({ atsSources: ['indeed'] }), InputError);
    assert.throws(() => normalizeInput({ postedWithinDays: 0.5 }), InputError);
    assert.throws(() => normalizeInput({ maxResults: 0 }), InputError);
});

test('keywords match the start of words', () => {
    const re = wordRegex(['engineer', 'c++']);
    assert.ok(re.test('Senior Engineering Manager'));
    assert.ok(re.test('C++ Developer'));
    assert.ok(!re.test('Reengineering lead'));
});

test('matcher applies every filter', () => {
    const f = normalizeInput({ keywords: ['engineer'], excludeKeywords: ['manager'], locations: ['new york', 'remote'], postedWithinDays: 3 });
    const m = buildMatcher(f, NOW);
    assert.ok(m(row()));
    assert.ok(!m(row({ title: 'Engineering Manager' })));
    assert.ok(!m(row({ location: 'Berlin' })));
    assert.ok(m(row({ location: 'Berlin', locations: ['Berlin', 'Remote, US'] })));
    assert.ok(!m(row({ postedAt: '2026-11-01T00:00:00Z' })));
    assert.ok(!m(row({ postedAt: undefined })));

    const remote = buildMatcher(normalizeInput({ workplaceTypes: ['remote'], atsSources: ['lever'], salaryOnly: true }), NOW);
    assert.ok(remote(row({ ats: 'lever', isRemote: true, salaryMin: 100 })));
    assert.ok(!remote(row({ ats: 'lever', isRemote: true })));
    assert.ok(!remote(row({ isRemote: true, salaryMin: 100 })));

    const company = buildMatcher(normalizeInput({ companies: ['acme', 'Hugging Face'], departments: ['eng'] }), NOW);
    assert.ok(company(row({ department: 'Engineering' })));
    assert.ok(company(row({ boardSlug: 'huggingface', company: 'Hugging Face', department: 'Engineering' })));
    assert.ok(!company(row({ boardSlug: 'other', company: 'Other', department: 'Engineering' })));
    assert.ok(!company(row({ department: 'Sales' })));
});

test('NewestFirst keeps only the newest rows', () => {
    const n = new NewestFirst(2);
    for (let d = 1; d <= 9; d++) n.add(row({ jobId: String(d), postedAt: `2026-12-0${d}T00:00:00Z` }));
    n.add(row({ jobId: 'x', postedAt: undefined }));
    assert.equal(n.matched, 10);
    assert.deepEqual(n.result().map((r) => r.jobId), ['9', '8']);
});

test('compact and expand round-trip keeps every field', () => {
    const full = { ...row(), department: null, locations: ['New York, NY'], isRemote: false, applyUrl: 'https://x/1', salaryMin: null };
    const c = compactJob(full);
    assert.deepEqual(Object.keys(c).sort(), ['ats', 'boardSlug', 'company', 'isRemote', 'jobId', 'location', 'postedAt', 'title', 'url'].sort());
    const e = expandJob(decodeShard(encodeShard([c]))[0], '2026-12-07T06:00:00Z');
    assert.deepEqual(e.locations, ['New York, NY']);
    assert.equal(e.applyUrl, 'https://x/1');
    assert.equal(e.department, null);
    assert.equal(e.isRemote, false);
    assert.equal(e.indexedAt, '2026-12-07T06:00:00Z');
});

test('crawlBoards: per-ATS queues, stats and failures', async () => {
    const seen = [];
    const fetchers = {
        greenhouse: async ({ slug }) => (slug === 'gone' ? Promise.reject(Object.assign(new Error('HTTP 404'), { status: 404 })) : [row({ boardSlug: slug })]),
        lever: async () => [],
    };
    const { stats, failed } = await crawlBoards({ greenhouse: ['a', 'gone', 'b'], lever: ['c'] }, {
        fetchers, sleepImpl: async () => {}, onBoard: (b, jobs) => seen.push([b.slug, jobs.length]),
    });
    assert.deepEqual(stats.greenhouse, { boards: 3, active: 2, empty: 0, failed: 1, jobs: 2 });
    assert.deepEqual(stats.lever, { boards: 1, active: 0, empty: 1, failed: 0, jobs: 0 });
    assert.deepEqual(failed, [{ ats: 'greenhouse', slug: 'gone', status: 404, error: 'HTTP 404' }]);
    assert.equal(seen.length, 3);
});

test('searchIndex reads every shard and returns the newest matches', async () => {
    const shards = { s1: [row({ jobId: 'a', postedAt: '2026-12-01T00:00:00Z' }), row({ jobId: 'b', title: 'Sales' })], s2: [row({ jobId: 'c', postedAt: '2026-12-05T00:00:00Z' })] };
    const reader = {
        getMeta: async () => ({ updatedAt: '2026-12-07T06:00:00Z', jobs: 3, shards: [{ key: 's1' }, { key: 's2' }] }),
        scanShard: async (k, onRow) => {
            const rows = decodeShard(encodeShard(shards[k]));
            rows.forEach(onRow);
            return rows.length;
        },
    };
    const r = await searchIndex(normalizeInput({ keywords: ['engineer'], maxResults: 10 }), reader, { now: NOW });
    assert.equal(r.scanned, 3);
    assert.equal(r.matched, 2);
    assert.deepEqual(r.rows.map((x) => x.jobId), ['c', 'a']);
    await assert.rejects(searchIndex(normalizeInput({}), { getMeta: async () => null }), /not available/);
});

test('crawlBoards: request starts are spaced by intervalMs across workers', async () => {
    const waits = [];
    let clock = 0;
    const realNow = Date.now;
    Date.now = () => clock;
    try {
        await crawlBoards({ lever: ['a', 'b', 'c', 'd'] }, {
            fetchers: { lever: async () => [] },
            crawl: { lever: { workers: 3, intervalMs: 1000 } },
            sleepImpl: async (ms) => { waits.push(ms); },
            onBoard: () => {},
        });
    } finally {
        Date.now = realNow;
    }
    // First start is immediate, then each worker waits for its own later slot.
    assert.deepEqual(waits, [1000, 2000, 3000]);
});

test('pickBoards: rolling slice for limited ATSs, wraps around', () => {
    const boards = { workable: ['a', 'b', 'c', 'd', 'e'], greenhouse: ['x', 'y'] };
    const first = pickBoards(boards, {}, { workable: 2 });
    assert.deepEqual(first.picked, { workable: ['a', 'b'], greenhouse: ['x', 'y'] });
    assert.deepEqual(first.nextRotation, { workable: 2 });
    const third = pickBoards(boards, { workable: 4 }, { workable: 2 });
    assert.deepEqual(third.picked.workable, ['e', 'a']);
    assert.equal(third.nextRotation.workable, 1);
});

test('keepPrevious: keeps recent jobs of boards not answered this run', () => {
    const answered = new Set(['workable:a']);
    const listed = new Set(['workable:a', 'workable:b']);
    const opts = { answered, listed, now: NOW };
    assert.equal(keepPrevious(row({ ats: 'workable', boardSlug: 'b', seenAt: '2026-12-05T00:00:00Z' }), opts), true);
    assert.equal(keepPrevious(row({ ats: 'workable', boardSlug: 'a', seenAt: '2026-12-05T00:00:00Z' }), opts), false);
    assert.equal(keepPrevious(row({ ats: 'workable', boardSlug: 'b', seenAt: '2026-11-20T00:00:00Z' }), opts), false);
    assert.equal(keepPrevious(row({ ats: 'workable', boardSlug: 'gone', seenAt: '2026-12-05T00:00:00Z' }), opts), false);
    assert.equal(keepPrevious(row({ ats: 'workable', boardSlug: 'b' }), opts), false);
});

test('scanShardStream reads a gzipped shard line by line', async () => {
    const { scanShardStream } = await import('../src/index-format.js');
    const body = new Blob([encodeShard([row({ jobId: 'a' }), row({ jobId: 'b' })])]).stream();
    const seen = [];
    assert.equal(await scanShardStream(body, (r) => seen.push(r.jobId)), 2);
    assert.deepEqual(seen, ['a', 'b']);
});
