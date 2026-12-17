import assert from 'node:assert/strict';
import { test } from 'node:test';

import { countryCode, countryFromTld, countryName } from '../src/country.js';

test('countryCode reads codes and names in several languages', () => {
    assert.equal(countryCode('DE'), 'DE');
    assert.equal(countryCode('Deutschland'), 'DE');
    assert.equal(countryCode('España'), 'ES');
    assert.equal(countryCode('United States'), 'US');
    assert.equal(countryCode('USA'), 'US');
    assert.equal(countryCode('UK'), 'GB');
    assert.equal(countryCode({ '@type': 'Country', name: 'Argentina' }), 'AR');
    assert.equal(countryCode('Atlantis'), null);
    assert.equal(countryCode(null), null);
});

test('countryFromTld ignores generic ccTLDs', () => {
    assert.equal(countryFromTld('otto.de'), 'DE');
    assert.equal(countryFromTld('mercadolibre.com.ar'), 'AR');
    assert.equal(countryFromTld('bbc.co.uk'), 'GB');
    assert.equal(countryFromTld('repubblica.it'), 'IT');
    for (const d of ['stripe.com', 'linear.app', 'vercel.io', 'perplexity.ai', 'notion.so', 'europa.eu']) assert.equal(countryFromTld(d), null, d);
    assert.equal(countryName('AR'), 'Argentina');
});
