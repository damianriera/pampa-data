import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, stateRecordKey, toSnapshot } from '../src/history.js';

const e = (ids) => ids.map((appId, i) => ({ appId, rank: i + 1, name: `App ${appId}` }));

test('no previous run: change fields are null', () => {
    const { changes, droppedOut } = compare(e(['a', 'b']), null, 100);
    assert.deepEqual(changes.get('a'), { previousRank: null, rankChange: null, isNewEntry: null, previousRunAt: null });
    assert.deepEqual(droppedOut, []);
});

test('moves up, down, new entries and drop-outs', () => {
    const previous = toSnapshot(e(['a', 'b', 'c', 'd']), '2026-12-14T00:00:00.000Z');
    const { changes, droppedOut } = compare(e(['c', 'a', 'x']), previous, 100);
    assert.deepEqual(changes.get('c'), { previousRank: 3, rankChange: 2, isNewEntry: false, previousRunAt: '2026-12-14T00:00:00.000Z' });
    assert.equal(changes.get('a').rankChange, -1);
    assert.equal(changes.get('x').isNewEntry, true);
    assert.equal(changes.get('x').previousRank, null);
    assert.deepEqual(droppedOut, [{ appId: 'b', name: 'App b', previousRank: 2 }, { appId: 'd', name: 'App d', previousRank: 4 }]);
});

test('a smaller maxRank ignores previous ranks below the cut', () => {
    const previous = toSnapshot(e(['a', 'b', 'c']), 't');
    const { changes, droppedOut } = compare(e(['c', 'a']), previous, 2);
    assert.equal(changes.get('c').isNewEntry, true);
    assert.deepEqual(droppedOut.map((d) => d.appId), ['b']);
});

test('state keys', () => {
    assert.equal(stateRecordKey('default', 'us', 'top-free'), 'default--us--top-free');
});
