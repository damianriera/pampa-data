import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput } from '../src/input.js';
import { buildUrl, buildWhere } from '../src/query.js';
import { STATES } from '../src/states.js';

const now = new Date('2026-12-21T15:00:00Z');

test('date window is inclusive of registeredTo and newest first', () => {
    const input = normalizeInput({ states: ['NY'], registeredFrom: '2026-12-01', registeredTo: '2026-12-10' }, { now });
    const url = new URL(buildUrl(STATES.NY, input, 2000));
    assert.equal(url.searchParams.get('$where'), "initial_dos_filing_date >= '2026-12-01T00:00:00' AND initial_dos_filing_date < '2026-12-11T00:00:00'");
    assert.equal(url.searchParams.get('$order'), 'initial_dos_filing_date DESC, dos_id');
    assert.equal(url.searchParams.get('$offset'), '2000');
    assert.equal(url.searchParams.get('$limit'), '1000');
});

test('names, cities, ZIP prefixes and quotes are escaped into SoQL', () => {
    const input = normalizeInput({ nameKeywords: ["joe's", 'pizza'], cities: ['Denver'], zipCodes: ['802'] }, { now });
    const w = buildWhere(STATES.CO, input);
    assert.match(w, /entitystatus in \('Good Standing', /);
    assert.match(w, /\(upper\(entityname\) like '%JOE''S%' OR upper\(entityname\) like '%PIZZA%'\)/);
    assert.match(w, /upper\(principalcity\) in \('DENVER'\)/);
    assert.match(w, /starts_with\(principalzipcode, '802'\)/);
    assert.doesNotMatch(w, /entityformdate >=/, 'no start date for a plain name search');
    assert.match(w, /entityformdate < '2026-12-22T00:00:00'/, 'up to today');
});

test('state-specific filters: Oregon principal rows, Texas personal types and coalesced dates, CT active', () => {
    const input = normalizeInput({ registeredFrom: '2026-12-14' }, { now });
    assert.match(buildWhere(STATES.OR, input), /^associated_name_type = 'PRINCIPAL PLACE OF BUSINESS' AND entity_type != 'ASSUMED BUSINESS NAME' AND registry_date >= /);
    const tx = buildWhere(STATES.TX, input);
    assert.match(tx, /trim\(taxpayer_organizational_type\) not in \('IS', 'S', 'ES', 'PI', 'PZ'\)/);
    assert.match(tx, /coalesce\(sos_charter_date, responsibility_beginning_date\) >= '2026-12-14T00:00:00'/);
    assert.match(tx, /right_to_transact_business_code in \('A', 'D'\)/);
    assert.match(buildWhere(STATES.CT, input), /status = 'Active'/);
    const all = normalizeInput({ registeredFrom: '2026-12-14', activeOnly: false }, { now });
    assert.doesNotMatch(buildWhere(STATES.CT, all), /status/);
});
