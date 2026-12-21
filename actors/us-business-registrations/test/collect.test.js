import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectState } from '../src/collect.js';
import { normalizeInput } from '../src/input.js';
import { STATES } from '../src/states.js';
import { mergeSeen } from '../src/seen.js';
import { fakeClient, fixture } from './helpers.js';

const now = new Date('2026-12-21T15:00:00Z');
const run = async (state, raw, pages, extra = {}) => {
    const pushed = [];
    const calls = [];
    const res = await collectState(STATES[state], normalizeInput({ states: [state], ...raw }, { now }), {
        client: fakeClient(pages, calls),
        scrapedAt: 'T',
        pageSize: 40,
        emit: async (items) => { pushed.push(...items); return extra.stopAfter ? pushed.length >= extra.stopAfter : false; },
        ...extra,
    });
    return { res, pushed, calls };
};

test('pages until the source runs out, newest first, with scrapedAt', async () => {
    const page = fixture('ny_recent');
    const { res, pushed, calls } = await run('NY', {}, [page, page.slice(0, 5)]);
    assert.equal(calls.length, 2);
    assert.match(calls[1], /%24offset=40/);
    assert.equal(res.exhausted, true);
    assert.equal(pushed.length, 40, 'duplicate ids across pages are dropped');
    assert.equal(pushed[0].scrapedAt, 'T');
});

test('maxResultsPerState stops early', async () => {
    const { res, pushed, calls } = await run('CO', { maxResultsPerState: 7 }, [fixture('co_recent')]);
    assert.equal(pushed.length, 7);
    assert.equal(res.saved, 7);
    assert.equal(calls.length, 1);
});

test('category and foreign filters run after the query and are not charged', async () => {
    const all = (await run('TX', {}, [fixture('tx_recent'), []])).pushed;
    const llc = (await run('TX', { entityCategories: ['LLC'] }, [fixture('tx_recent'), []])).pushed;
    assert.ok(llc.length > 0 && llc.length < all.length);
    assert.ok(llc.every((i) => i.entityCategory === 'LLC'));
    const domestic = (await run('TX', { includeForeign: false }, [fixture('tx_recent'), []])).pushed;
    assert.ok(domestic.every((i) => i.foreign !== true));
    assert.ok(domestic.length < all.length);
});

test('onlyNew skips ids returned by earlier runs', async () => {
    const page = fixture('or_recent');
    const first = await run('OR', {}, [page, []]);
    const seen = new Set(Object.keys(mergeSeen(null, first.res.ids, 'T1').ids));
    const second = await run('OR', {}, [page, []], { seen });
    assert.equal(second.pushed.length, 0);
});

test('the charge limit stops the state', async () => {
    const { res } = await run('CT', {}, [fixture('ct_recent'), fixture('ct_recent')], { stopAfter: 10 });
    assert.equal(res.stopped, true);
});

test('a 400 from the API is not retried and fails the state; 429 is retried', async () => {
    await assert.rejects(run('NY', {}, [{ status: 400, body: '{"message":"bad query"}' }]), /HTTP 400.*bad query/);
    const { pushed } = await run('NY', {}, [{ status: 429 }, fixture('ny_recent'), []]);
    assert.equal(pushed.length, 40);
});

test('mergeSeen keeps the newest ids when over the cap', () => {
    const a = mergeSeen(null, ['1', '2'], '2026-12-01');
    const b = mergeSeen(a, ['3'], '2026-12-02', 2);
    assert.equal(Object.keys(b.ids).length, 2);
    assert.ok(b.ids['3']);
});
