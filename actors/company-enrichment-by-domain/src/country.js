// Country of a company as an ISO 3166-1 alpha-2 code, from a schema.org address ("DE", "Germany", "Deutschland"),
// from Wikidata, or from a country-code top-level domain (.de, .com.ar).

const REGIONS = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');

const NAME_LANGS = ['en', 'de', 'fr', 'es', 'it', 'pt', 'nl'];
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

const BY_NAME = new Map();
for (const lang of NAME_LANGS) {
    const names = new Intl.DisplayNames([lang], { type: 'region' });
    for (const code of REGIONS) {
        const name = names.of(code);
        if (name && name !== code) BY_NAME.set(fold(name), code);
    }
}
for (const [alias, code] of Object.entries({
    usa: 'US', unitedstatesofamerica: 'US', us: 'US', america: 'US', uk: 'GB', greatbritain: 'GB', england: 'GB', scotland: 'GB',
    wales: 'GB', northernireland: 'GB', holland: 'NL', thenetherlands: 'NL', southkorea: 'KR', korea: 'KR', russia: 'RU',
    czechia: 'CZ', czechrepublic: 'CZ', uae: 'AE', deutschland: 'DE', espana: 'ES', brasil: 'BR', turkiye: 'TR', schweiz: 'CH',
    osterreich: 'AT', oesterreich: 'AT', suisse: 'CH', svizzera: 'CH', italia: 'IT', mexico: 'MX', nederland: 'NL',
})) BY_NAME.set(alias, code);

const REGION_SET = new Set(REGIONS);

/** "DE", "de", "Germany", "Deutschland", {name: "Germany"} -> "DE"; null when unknown. */
export function countryCode(value) {
    if (value == null) return null;
    if (typeof value === 'object') return countryCode(value.name ?? value['@id'] ?? value.identifier ?? null);
    const s = String(value).trim();
    if (!s) return null;
    const upper = s.toUpperCase();
    if (/^[A-Z]{2}$/.test(upper)) return upper === 'UK' ? 'GB' : REGION_SET.has(upper) ? upper : null;
    if (/^[A-Z]{3}$/.test(upper)) return { USA: 'US', GBR: 'GB', DEU: 'DE', FRA: 'FR', ESP: 'ES', ITA: 'IT', ARG: 'AR', BRA: 'BR', MEX: 'MX', CAN: 'CA', AUS: 'AU', NLD: 'NL', CHE: 'CH', AUT: 'AT', IRL: 'IE', JPN: 'JP', CHN: 'CN', IND: 'IN' }[upper] ?? null;
    return BY_NAME.get(fold(s)) ?? null;
}

// ccTLDs that are mostly used as generic domains, not by companies of that country.
const GENERIC_CCTLDS = new Set(['io', 'co', 'ai', 'me', 'tv', 'ly', 'fm', 'gg', 'sh', 'to', 'cc', 'ws', 'app', 'so', 'vc', 'gd', 'is', 'la', 'tk', 'ac', 'am', 'xyz', 'dev', 'nu', 'st', 'im', 'cx', 'ms', 'tech']);

/** "otto.de" -> "DE", "example.com.ar" -> "AR", "example.co.uk" -> "GB"; null for generic TLDs (.com, .io, .ai). */
export function countryFromTld(domain) {
    const tld = String(domain ?? '').toLowerCase().split('.').pop();
    if (!tld || tld.length !== 2) return null;
    if (GENERIC_CCTLDS.has(tld)) return null;
    if (tld === 'uk') return 'GB';
    if (tld === 'eu') return null;
    const code = tld.toUpperCase();
    return REGION_SET.has(code) ? code : null;
}

const NAMES_EN = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code) => (code ? NAMES_EN.of(code) ?? null : null);
