import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    bucketCode, bucketFromCode, bucketLabel, domainOfHost, encodeLine, formatVisits, monthRange, parseLine, shardKey, visitsRange,
} from '../src/crux.js';

test('bucket codes round-trip and unknown ranks map to 0', () => {
    for (const b of [1000, 5000, 10000, 50000, 100000, 500000, 1000000]) assert.equal(bucketFromCode(bucketCode(String(b))), b);
    assert.equal(bucketCode('rank'), 0);
    assert.equal(bucketCode('2000'), 0);
    assert.equal(bucketFromCode(0), null);
    assert.equal(bucketLabel(null), 'Below top 1M');
    assert.equal(bucketLabel(50000), 'Top 50K');
});

test('monthRange crosses years', () => {
    assert.deepEqual(monthRange('202211', '202302'), ['202211', '202212', '202301', '202302']);
    assert.deepEqual(monthRange('202206', '202206'), ['202206']);
});

test('domainOfHost keeps hosting suffixes apart', () => {
    assert.equal(domainOfHost('www.mercadolibre.com.ar'), 'mercadolibre.com.ar');
    assert.equal(domainOfHost('news.bbc.co.uk'), 'bbc.co.uk');
    assert.equal(domainOfHost('someuser.github.io'), 'someuser.github.io');
    assert.equal(domainOfHost('hatenablog.jp'), 'hatenablog.jp');
    assert.equal(domainOfHost('192.168.0.1'), null);
});

test('shardKey has 4 digits and is stable', () => {
    assert.match(shardKey('github.com'), /^shard-\d{4}$/);
    assert.equal(shardKey('github.com'), shardKey('github.com'));
    assert.notEqual(shardKey('github.com'), shardKey('gitlab.com'));
});

test('encodeLine and parseLine round-trip', () => {
    const line = encodeLine('example.com', {
        h: '0034',
        c: new Map([['ar', 2], ['us', 6]]),
        n: 2,
        o: [['https://www.example.com', 4], ['https://shop.example.com', 6]],
    });
    assert.equal(line, 'example.com\t0034\tar2,us6\t2\thttps://www.example.com 4|https://shop.example.com 6');
    assert.deepEqual(parseLine(line), {
        domain: 'example.com',
        history: '0034',
        countries: { ar: 5000, us: 500000 },
        originCount: 2,
        origins: [{ origin: 'https://www.example.com', bucket: 50000 }, { origin: 'https://shop.example.com', bucket: 500000 }],
    });
    assert.deepEqual(parseLine('only.country\t000\tuy7\t0\t').origins, []);
});

test('visit ranges are labelled', () => {
    assert.equal(formatVisits(visitsRange(1000)), '50M+');
    assert.equal(formatVisits(visitsRange(10000)), '5M-10M');
    assert.equal(formatVisits(visitsRange(1000000)), '30K-100K');
    assert.equal(visitsRange(null), null);
});
