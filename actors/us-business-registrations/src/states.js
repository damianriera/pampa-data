// One entry per state register: where its open data lives, how to filter it with SoQL, and how to map a row to our schema.
// Company level only: names and contact details of registered agents, officers, CEOs, authorized representatives
// and owners are never read into the output.

import { CO_ACTIVE_STATUSES, CO_TYPES, TX_ACTIVE_RIGHT, TX_PERSONAL_TYPES, TX_SOS_STATUS, TX_TYPES, categorize, isForeignType } from './types.js';
import { TX_COUNTIES } from './tx-counties.js';

const clean = (v) => {
    if (v == null) return null;
    const s = String(v).replace(/\s+/g, ' ').trim().replace(/^[,\s]+|[,\s]+$/g, '');
    return s || null;
};
/** Socrata floating timestamps to YYYY-MM-DD; Connecticut uses 0001-01-01 for "no date". */
export const day = (v) => {
    const s = clean(v);
    if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s) || s.startsWith('0001')) return null;
    return s.slice(0, 10);
};
const titleCase = (s) => (s ? s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()) : s);
const joinAddress = (...parts) => {
    const list = parts.map(clean).filter(Boolean);
    return list.length ? list.join(', ') : null;
};

export function parseNaics(v) {
    const s = clean(v);
    if (!s) return { naicsCode: null, naicsTitle: null };
    const m = s.match(/^(.*?)\s*\((\d{2,6})\)\s*$/);
    if (m) return { naicsCode: m[2], naicsTitle: m[1] || null };
    if (/^\d{2,6}$/.test(s)) return { naicsCode: s, naicsTitle: null };
    return { naicsCode: null, naicsTitle: s };
}

function base(state, extra) {
    return {
        state: state.code,
        stateName: state.name,
        entityId: null,
        sosFileNumber: null,
        name: null,
        entityType: null,
        entityCategory: null,
        foreign: null,
        jurisdiction: null,
        status: null,
        active: null,
        formationDate: null,
        street: null,
        street2: null,
        city: null,
        addressState: null,
        zip: null,
        country: null,
        county: null,
        addressType: null,
        mailingAddress: null,
        naicsCode: null,
        naicsTitle: null,
        detailsUrl: null,
        source: state.source,
        sourceDatasetUrl: `https://${state.host}/d/${state.dataset}`,
        ...extra,
    };
}

export const STATES = {
    NY: {
        code: 'NY',
        name: 'New York',
        host: 'data.ny.gov',
        dataset: 'n9v6-gdp6',
        source: 'New York Department of State, Active Corporations (data.ny.gov)',
        fields: { id: 'dos_id', name: 'current_entity_name', date: 'initial_dos_filing_date', city: 'dos_process_city', zip: 'dos_process_zip' },
        activeOnlyDataset: true,
        notes: 'Active entities only. The address is the one filed for service of process (often a registered agent), unless a business location is on file.',
        map(r) {
            const loc = clean(r.location_address_1);
            const type = clean(r.entity_type);
            const jurisdiction = clean(r.jurisdiction);
            return base(this, {
                entityId: clean(r.dos_id),
                name: clean(r.current_entity_name),
                entityType: titleCase(type),
                entityCategory: categorize(type),
                foreign: isForeignType(type) || (jurisdiction ? jurisdiction.toUpperCase() !== 'NEW YORK' : null),
                jurisdiction,
                status: 'Active',
                active: true,
                formationDate: day(r.initial_dos_filing_date),
                street: loc ?? clean(r.dos_process_address_1),
                street2: loc ? clean(r.location_address_2) : clean(r.dos_process_address_2),
                city: clean(loc ? r.location_city : r.dos_process_city),
                addressState: clean(loc ? r.location_state : r.dos_process_state),
                zip: clean(loc ? r.location_zip : r.dos_process_zip),
                country: 'US',
                county: clean(r.county),
                addressType: loc ? 'business location' : 'service of process',
            });
        },
    },
    CO: {
        code: 'CO',
        name: 'Colorado',
        host: 'data.colorado.gov',
        dataset: '4ykn-tg5h',
        source: 'Colorado Department of State, Business Entities in Colorado (data.colorado.gov, public domain)',
        fields: { id: 'entityid', name: 'entityname', date: 'entityformdate', city: 'principalcity', zip: 'principalzipcode' },
        activeWhere: () => `entitystatus in (${CO_ACTIVE_STATUSES.map(lit).join(', ')})`,
        notes: 'All entities since 1864, any status.',
        map(r) {
            const code = clean(r.entitytype);
            const type = CO_TYPES[code] ?? code;
            const jurisdiction = clean(r.jurisdictonofformation);
            const status = clean(r.entitystatus);
            const id = clean(r.entityid);
            return base(this, {
                entityId: id,
                name: clean(r.entityname),
                entityType: type,
                entityCategory: categorize(type),
                foreign: isForeignType(type) || (jurisdiction ? jurisdiction.toUpperCase() !== 'CO' : null),
                jurisdiction,
                status,
                active: status ? CO_ACTIVE_STATUSES.includes(status) : null,
                formationDate: day(r.entityformdate),
                street: clean(r.principaladdress1),
                street2: clean(r.principaladdress2),
                city: clean(r.principalcity),
                addressState: clean(r.principalstate),
                zip: clean(r.principalzipcode),
                country: clean(r.principalcountry),
                addressType: r.principaladdress1 ? 'principal office' : null,
                mailingAddress: joinAddress(r.mailingaddress1, r.mailingaddress2, r.mailingcity, joinAddress(r.mailingstate, r.mailingzipcode)?.replace(', ', ' '), r.mailingcountry),
                detailsUrl: id ? `https://www.coloradosos.gov/biz/BusinessEntityDetail.do?masterFileId=${id}` : null,
            });
        },
    },
    OR: {
        code: 'OR',
        name: 'Oregon',
        host: 'data.oregon.gov',
        dataset: 'tckn-sxa6',
        source: 'Oregon Secretary of State, Active Businesses (data.oregon.gov)',
        fields: { id: 'registry_number', name: 'business_name', date: 'registry_date', city: 'city', zip: 'zip' },
        // One row per entity: its principal place of business. Assumed business names (DBAs, often one person's trade
        // name) are left out; registered agents and authorized representatives are never read.
        baseWhere: () => `associated_name_type = 'PRINCIPAL PLACE OF BUSINESS' AND entity_type != 'ASSUMED BUSINESS NAME'`,
        activeOnlyDataset: true,
        notes: 'Active entities only, without assumed business names.',
        map(r) {
            const type = clean(r.entity_type);
            const jurisdiction = clean(r.jurisdiction);
            const url = clean(r.business_details?.url ?? r.business_details);
            return base(this, {
                entityId: clean(r.registry_number),
                name: clean(r.business_name),
                entityType: titleCase(type),
                entityCategory: categorize(type),
                foreign: isForeignType(type) || (jurisdiction ? jurisdiction.toUpperCase() !== 'OR' : null),
                jurisdiction,
                status: 'Active',
                active: true,
                formationDate: day(r.registry_date),
                street: clean(r.address),
                street2: clean(r.address_continued),
                city: clean(r.city),
                addressState: clean(r.state),
                zip: clean(r.zip),
                country: 'US',
                addressType: 'principal place of business',
                detailsUrl: url ? url.replace(/^http:/, 'https:') : null,
            });
        },
    },
    CT: {
        code: 'CT',
        name: 'Connecticut',
        host: 'data.ct.gov',
        dataset: 'n7gp-d28j',
        source: 'Connecticut Secretary of the State, Business Registry (data.ct.gov, public domain)',
        fields: { id: 'accountnumber', name: 'name', date: 'date_registration', city: 'billingcity', zip: 'billingpostalcode' },
        activeWhere: () => `status = 'Active'`,
        notes: 'All entities, any status. Business e-mail and owner demographics are left out (often a private person).',
        map(r) {
            const type = clean(r.business_type);
            const citizenship = clean(r.citizenship);
            const status = clean(r.status);
            const sub = clean(r.sub_status);
            const mailing = clean(String(r.mailing_address ?? '').split(',').map((x) => x.trim()).filter(Boolean).join(', '));
            return base(this, {
                entityId: clean(r.accountnumber),
                name: clean(r.name),
                entityType: type,
                entityCategory: categorize(type === 'Stock' ? 'Stock corporation' : type),
                foreign: citizenship ? citizenship.toLowerCase() === 'foreign' : null,
                jurisdiction: clean(r.state_or_territory_formation) ?? clean(r.formation_place) ?? (citizenship?.toLowerCase() === 'domestic' ? 'Connecticut' : null),
                status: sub && status ? `${status} (${sub})` : status,
                active: status ? status === 'Active' : null,
                formationDate: day(r.date_registration),
                street: clean(r.billingstreet),
                street2: clean(r.billing_unit),
                city: clean(r.billingcity),
                addressState: clean(r.billingstate),
                zip: clean(r.billingpostalcode),
                country: clean(r.billingcountry),
                addressType: r.billingstreet ? 'business address' : null,
                mailingAddress: mailing,
                ...parseNaics(r.naics_code),
            });
        },
    },
    TX: {
        code: 'TX',
        name: 'Texas',
        host: 'data.texas.gov',
        dataset: '9cir-efmm',
        source: 'Texas Comptroller of Public Accounts, Active Franchise Taxpayers (data.texas.gov, public domain)',
        fields: { id: 'taxpayer_number', name: 'taxpayer_name', date: 'sos_charter_date', city: 'taxpayer_city', zip: 'taxpayer_zip' },
        baseWhere: () => `trim(taxpayer_organizational_type) not in (${TX_PERSONAL_TYPES.map(lit).join(', ')})`,
        // Entities with only a Comptroller file number have no charter date; their franchise tax start date stands in.
        dateExpr: 'coalesce(sos_charter_date, responsibility_beginning_date)',
        activeWhere: () => `right_to_transact_business_code in (${TX_ACTIVE_RIGHT.map(lit).join(', ')})`,
        notes: 'Entities registered for Texas franchise tax. New entities appear one to three weeks after the charter date.',
        map(r) {
            const code = clean(r.taxpayer_organizational_type);
            if (TX_PERSONAL_TYPES.includes(code)) return null;
            const type = TX_TYPES[code] ?? code;
            const sos = clean(r.sos_status_code);
            const right = clean(r.right_to_transact_business_code);
            const countyCode = Number(r.taxpayer_county_code);
            const foreign = isForeignType(type) ? true : /^Texas /.test(type ?? '') ? false : null;
            const id = clean(r.taxpayer_number);
            return base(this, {
                entityId: id,
                sosFileNumber: clean(r.secretary_of_state_sos_or_coa_file_number),
                name: clean(r.taxpayer_name),
                entityType: type,
                entityCategory: categorize(type),
                foreign,
                jurisdiction: foreign === false ? 'TX' : null,
                status: (sos && TX_SOS_STATUS[sos]) ?? (right && TX_ACTIVE_RIGHT.includes(right) ? 'Active' : right ? 'Not active' : null),
                active: right ? TX_ACTIVE_RIGHT.includes(right) : null,
                formationDate: day(r.sos_charter_date) ?? day(r.responsibility_beginning_date),
                street: clean(r.taxpayer_address),
                city: clean(r.taxpayer_city),
                addressState: clean(r.taxpayer_state),
                zip: clean(r.taxpayer_zip),
                country: 'US',
                county: countyCode >= 1 && countyCode <= 254 ? TX_COUNTIES[countyCode] : null,
                addressType: 'taxpayer address',
                naicsCode: clean(r._621111),
                detailsUrl: id ? `https://comptroller.texas.gov/taxes/franchise/account-status/search/${id}` : null,
            });
        },
    },
};

export const STATE_CODES = Object.keys(STATES);

/** A SoQL string literal. */
export function lit(s) {
    return `'${String(s).replace(/'/g, "''")}'`;
}
