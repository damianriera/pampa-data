import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Namer, checkTemplate, renderTemplate } from '../src/naming.js';

const vars = { fileName: 'Résumé Final (v2).PDF', ext: 'pdf', index: 7, indexWidth: 3, host: 'files.example.com', sha256: 'abcdef0123456789ff' };

test('renderTemplate fills placeholders and cleans names', () => {
    assert.equal(renderTemplate('{name}.{ext}', vars), 'Resume-Final-(v2).pdf');
    assert.equal(renderTemplate('{index}-{name}.{ext}', vars), '007-Resume-Final-(v2).pdf');
    assert.equal(renderTemplate('{host}/{hash}.{ext}', vars), 'files.example.com/abcdef012345.pdf');
    assert.equal(renderTemplate('{name}.{ext}', { ...vars, fileName: null }), 'file-7.pdf');
    assert.equal(renderTemplate('{field}.{ext}', { ...vars, field: 'Acme Inc. / Logo' }), 'Acme-Inc.-Logo.pdf');
});

test('checkTemplate rejects unknown placeholders', () => {
    assert.equal(checkTemplate('{name}.{ext}'), null);
    assert.match(checkTemplate('{title}.{ext}'), /unknown placeholder \{title\}/);
    assert.match(checkTemplate('static.pdf'), /at least one placeholder/);
});

test('Namer makes names unique, flattens folders for keys, keeps them for ZIP paths', () => {
    const namer = new Namer('run1-');
    assert.deepEqual(namer.next('a.com/logo.png'), { key: 'run1-a.com_logo.png', zipPath: 'a.com/logo.png' });
    assert.deepEqual(namer.next('a.com/logo.png'), { key: 'run1-a.com_logo-2.png', zipPath: 'a.com/logo-2.png' });
    assert.deepEqual(namer.next('A.com/Logo.png'), { key: 'run1-A.com_Logo-3.png', zipPath: 'A.com/Logo-3.png' });
    assert.equal(namer.next('x'.repeat(400) + '.pdf').key.length <= 256, true);
});
