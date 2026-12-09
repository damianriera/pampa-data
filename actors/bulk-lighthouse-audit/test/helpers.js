import fs from 'node:fs';

export const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
export const ALL = ['performance', 'accessibility', 'best-practices', 'seo'];
