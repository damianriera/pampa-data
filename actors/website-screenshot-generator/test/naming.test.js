import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KeyNamer, slug } from '../src/naming.js';

test('slug from URL', () => {
    assert.equal(slug('https://www.example.com/'), 'example.com');
    assert.equal(slug('https://example.com/blog/post?id=1&x=ü'), 'example.com-blog-post-id-1-x-C3-BC');
});

test('unique keys per device', () => {
    const n = new KeyNamer('run1-');
    assert.equal(n.next('https://example.com/', 'desktop', 'png'), 'run1-example.com-desktop.png');
    assert.equal(n.next('https://example.com/', 'phone', 'png'), 'run1-example.com-phone.png');
    assert.equal(n.next('http://example.com/', 'desktop', 'png'), 'run1-example.com-desktop-2.png');
    const long = n.next(`https://example.com/${'a'.repeat(400)}`, 'desktop', 'webp');
    assert.ok(long.length <= 256);
    assert.match(long, /^[a-zA-Z0-9!\-_.'()]+$/);
});
