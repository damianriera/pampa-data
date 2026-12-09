import assert from 'node:assert/strict';
import test from 'node:test';

import { FETCHERS } from '../src/refresh.js';

const live = process.env.LIVE === '1';

for (const [ats, slug] of [['greenhouse', 'airbnb'], ['lever', 'spotify'], ['ashby', 'ramp'], ['workable', 'huggingface']]) {
    test(`live: ${ats} board ${slug} answers with jobs`, { skip: !live }, async () => {
        const jobs = await FETCHERS[ats]({ slug }, { includeDescription: false });
        assert.ok(jobs.length > 0);
        assert.ok(jobs.every((j) => j.title && j.url && j.ats === ats));
    });
}
