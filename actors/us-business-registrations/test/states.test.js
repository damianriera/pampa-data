import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATES, day, parseNaics } from '../src/states.js';
import { categorize } from '../src/types.js';
import { fixture } from './helpers.js';

const PERSONAL = /TEST PERSON NAME|REDACTED|owner@example\.com/;
const mapAll = (code, name) => fixture(name).map((r) => STATES[code].map(r));

for (const [code, name] of [['NY', 'ny_recent'], ['CO', 'co_recent'], ['OR', 'or_recent'], ['CT', 'ct_recent'], ['TX', 'tx_recent'], ['CO', 'co_pizza']]) {
    test(`${code} (${name}): every row maps to a company with id, name, type, date and city; no personal fields`, () => {
        const items = mapAll(code, name);
        assert.equal(items.length, 40);
        const keys = Object.keys(items[0]);
        for (const it of items) {
            assert.equal(it.state, code);
            assert.ok(it.entityId && it.name && it.entityType && it.entityCategory, JSON.stringify(it));
            assert.match(it.formationDate, /^\d{4}-\d{2}-\d{2}$/);
            assert.ok(it.city, `city missing for ${it.name}`);
            assert.deepEqual(Object.keys(it), keys, 'same fields on every row');
            assert.doesNotMatch(JSON.stringify(it), PERSONAL);
        }
    });
}

test('NY: active corporation with service-of-process address and county', () => {
    const it = mapAll('NY', 'ny_recent')[0];
    assert.equal(it.status, 'Active');
    assert.equal(it.active, true);
    assert.equal(it.addressType, 'service of process');
    assert.ok(it.county);
    assert.ok(it.formationDate >= '2026-12-18');
});

test('CO: type codes spelled out, link to the state record, mailing address kept as one line', () => {
    const items = mapAll('CO', 'co_pizza');
    assert.ok(items.every((i) => !/^[A-Z]{2,5}$/.test(i.entityType)));
    assert.ok(items.some((i) => i.name.toUpperCase().includes('PIZZA')));
    assert.match(items[0].detailsUrl, /coloradosos\.gov\/biz\/BusinessEntityDetail\.do\?masterFileId=\d+/);
    assert.ok(items.some((i) => i.active === false), 'activeOnly=false keeps dissolved entities');
});

test('OR: principal place of business rows with an https details link', () => {
    const items = mapAll('OR', 'or_recent');
    assert.ok(items.every((i) => i.addressType === 'principal place of business'));
    assert.ok(items.every((i) => i.detailsUrl.startsWith('https://egov.sos.state.or.us/')));
    assert.ok(items.every((i) => i.entityType !== 'Assumed Business Name'));
});

test('CT: NAICS split into code and title, no e-mail, status with sub-status', () => {
    const items = mapAll('CT', 'ct_recent');
    const withNaics = items.filter((i) => i.naicsCode);
    assert.ok(withNaics.length > 0);
    for (const i of withNaics) assert.match(i.naicsCode, /^\d{2,6}$/);
    assert.ok(items.every((i) => i.status.startsWith('Active')));
    assert.ok(items.every((i) => !('email' in i)));
});

test('TX: type codes, county names and formation dates from charter or franchise start', () => {
    const items = mapAll('TX', 'tx_recent');
    assert.ok(items.every((i) => !/^[A-Z]{1,2}$/.test(i.entityType)));
    assert.ok(items.every((i) => i.formationDate >= '2026-12-01'));
    const dates = items.map((i) => i.formationDate);
    assert.deepEqual(dates, [...dates].sort().reverse(), 'newest first');
    assert.equal(STATES.TX.map({ taxpayer_number: '1', taxpayer_name: 'JOHN DOE', taxpayer_organizational_type: 'IS' }), null);
    const harris = STATES.TX.map({ taxpayer_number: '2', taxpayer_name: 'X LLC', taxpayer_organizational_type: 'CL', taxpayer_county_code: '101', right_to_transact_business_code: 'A', sos_status_code: 'A' });
    assert.equal(harris.county, 'Harris');
    assert.equal(harris.foreign, false);
    assert.equal(harris.jurisdiction, 'TX');
});

test('helpers: dates, NAICS and categories', () => {
    assert.equal(day('0001-01-01T00:00:00.000'), null);
    assert.equal(day('2026-12-20T00:00:00.000'), '2026-12-20');
    assert.deepEqual(parseNaics('Offices of Other Holding Companies (551112)'), { naicsCode: '551112', naicsTitle: 'Offices of Other Holding Companies' });
    assert.deepEqual(parseNaics('524210'), { naicsCode: '524210', naicsTitle: null });
    assert.equal(categorize('DOMESTIC PROFESSIONAL SERVICE LIMITED LIABILITY COMPANY'), 'Professional');
    assert.equal(categorize('DOMESTIC NOT-FOR-PROFIT CORPORATION'), 'Nonprofit');
    assert.equal(categorize('Domestic Limited Liability Limited Partnership'), 'Partnership');
    assert.equal(categorize('FOREIGN REGISTERED LIMITED LIABILITY PARTNERSHIP'), 'LLP');
    assert.equal(categorize('Foreign Limited Liability Company'), 'LLC');
    assert.equal(categorize('Stock corporation'), 'Corporation');
    assert.equal(categorize('Domestic Cooperative (Article 56)'), 'Cooperative');
    assert.equal(categorize(''), 'Other');
});
