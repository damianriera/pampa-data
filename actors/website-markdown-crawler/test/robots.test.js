import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crawlDelayFor, isAllowed, parseRobots } from '../src/robots.js';
import { ROBOTS_AGENT } from '../src/crawl.js';
import { fixture } from './helpers.js';

test('real robots.txt: google.com disallows /search for every crawler', () => {
    const robots = parseRobots(fixture('robots_google').buffer.toString('utf8'));
    assert.equal(isAllowed(robots, 'https://www.google.com/search?q=x', ROBOTS_AGENT), false);
    assert.equal(isAllowed(robots, 'https://www.google.com/about', ROBOTS_AGENT), true);
});

test('Crawl-delay of the matching group', () => {
    const robots = parseRobots('User-agent: *\nCrawl-delay: 2\nDisallow: /private\n\nUser-agent: pampa-data-markdown-crawler\nCrawl-delay: 5\nDisallow:\n');
    assert.equal(crawlDelayFor(robots, ROBOTS_AGENT), 5);
    assert.equal(isAllowed(robots, 'https://ex.com/private', ROBOTS_AGENT), true);
    assert.equal(crawlDelayFor(parseRobots('User-agent: *\nCrawl-delay: 2\n'), ROBOTS_AGENT), 2);
    assert.equal(crawlDelayFor(parseRobots(''), ROBOTS_AGENT), 0);
});
