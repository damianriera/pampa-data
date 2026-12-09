import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CruxKeyError, fetchCrux, parseCrux } from '../src/crux.js';
import { fixture } from './helpers.js';

const record = fixture('crux-origin-phone.json').record;

test('parseCrux flattens p75 values and the Core Web Vitals verdict', () => {
    const out = parseCrux(record, 'origin');
    assert.equal(out.scope, 'origin');
    assert.equal(out.collectionPeriodEnd, '2026-11-30');
    assert.equal(out.lcpP75Ms, 2781);
    assert.equal(out.inpP75Ms, 196);
    assert.equal(out.clsP75, 0.04);
    assert.equal(out.ttfbP75Ms, 1012);
    assert.equal(out.lcpGoodShare, 0.701);
    assert.equal(out.passesCoreWebVitals, false); // LCP 2.8 s is over 2.5 s
});

const reply = (status, body) => ({ status, ok: status === 200, json: async () => body, text: async () => JSON.stringify(body) });

test('fetchCrux falls back from the page to the origin', async () => {
    const calls = [];
    const fake = async (url, opts) => {
        const body = JSON.parse(opts.body);
        calls.push(body);
        return body.url ? reply(404, { error: { message: 'chrome ux report data not found' } }) : reply(200, { record });
    };
    const out = await fetchCrux('https://www.example.org/pricing', 'desktop', 'AIzaKEY', fake);
    assert.deepEqual(calls, [{ url: 'https://www.example.org/pricing', formFactor: 'DESKTOP' }, { origin: 'https://www.example.org', formFactor: 'DESKTOP' }]);
    assert.equal(out.scope, 'origin');
});

test('fetchCrux returns null without data and throws CruxKeyError on a bad key', async () => {
    assert.equal(await fetchCrux('https://a.com/', 'mobile', 'k', async () => reply(404, {})), null);
    await assert.rejects(fetchCrux('https://a.com/', 'mobile', 'k', async () => reply(400, { error: { message: 'API key not valid' } })), CruxKeyError);
});
