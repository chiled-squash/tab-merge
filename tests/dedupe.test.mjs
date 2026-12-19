import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, planTabDeduplication } from '../dedupe.js';

test('normalizeUrl strips query parameters and hash fragments', () => {
  assert.equal(
    normalizeUrl('https://example.com/article?utm_source=x&page=2#comments'),
    'https://example.com/article'
  );
  assert.equal(
    normalizeUrl('https://example.com/article#section-1'),
    'https://example.com/article'
  );
  assert.equal(
    normalizeUrl('https://EXAMPLE.COM:443/Path/?a=1'),
    'https://example.com/Path/'
  );
  assert.equal(
    normalizeUrl('https://example.com'),
    'https://example.com/'
  );
});

test('normalizeUrl handles chrome://, file://, and non-authority URLs', () => {
  assert.equal(
    normalizeUrl('chrome://extensions/?id=abcdef#top'),
    'chrome://extensions/'
  );
  assert.equal(
    normalizeUrl('file:///C:/docs/index.html?lang=zh#intro'),
    'file:///C:/docs/index.html'
  );
  assert.equal(
    normalizeUrl('about:blank?foo=1#bar'),
    'about:blank'
  );
  assert.equal(normalizeUrl(''), null);
  assert.equal(normalizeUrl(undefined), null);
});

test('planTabDeduplication keeps the newest opened tab and closes earlier ones', () => {
  const tabs = [
    { id: 10, index: 0, url: 'https://github.com/a/b?tab=readme', active: false },
    { id: 12, index: 1, url: 'https://google.com/search?q=1', active: false },
    { id: 15, index: 2, url: 'https://github.com/a/b?tab=issues#top', active: false },
    { id: 20, index: 3, url: 'https://github.com/a/b', active: true },
    { id: 25, index: 4, url: 'https://google.com/search?q=2', active: false },
  ];

  const { toCloseIds, activeTabReplacementId } = planTabDeduplication(tabs);

  assert.deepEqual(toCloseIds.sort((a, b) => a - b), [10, 12, 15]);
  assert.equal(activeTabReplacementId, null);
});

test('planTabDeduplication activates the kept newest tab if the active tab was an earlier duplicate', () => {
  const tabs = [
    { id: 5, index: 0, url: 'https://example.com/post?ref=old', active: true },
    { id: 18, index: 1, url: 'https://example.com/post?ref=new#body', active: false },
  ];

  const { toCloseIds, activeTabReplacementId } = planTabDeduplication(tabs);

  assert.deepEqual(toCloseIds, [5]);
  assert.equal(activeTabReplacementId, 18);
});

test('planTabDeduplication respects tabOrderMap across Memory Saver discards', () => {
  // Tab 99 was originally opened earlier (rank 10) and later discarded/replaced with ID 99.
  // Tab 50 was opened later (rank 50), so tab 50 must be kept and tab 99 must be closed.
  const tabs = [
    { id: 99, index: 0, url: 'https://news.ycombinator.com/item?id=1', active: false },
    { id: 50, index: 1, url: 'https://news.ycombinator.com/item?id=2', active: false },
  ];
  const tabOrderMap = { '99': 10, '50': 50 };

  const { toCloseIds } = planTabDeduplication(tabs, tabOrderMap);

  assert.deepEqual(toCloseIds, [99]);
});

test('planTabDeduplication supports pendingUrl and skips tabs without URL or valid ID', () => {
  const tabs = [
    { id: 1, index: 0, url: 'https://example.com/docs?v=1', active: false },
    { id: 2, index: 1, url: '', pendingUrl: 'https://example.com/docs?v=2', active: false },
    { id: 3, index: 2, url: '', active: false },
    { id: -1, index: 3, url: 'https://example.com/docs?v=3', active: false },
  ];

  const { toCloseIds } = planTabDeduplication(tabs);

  assert.deepEqual(toCloseIds, [1]);
});

test('planTabDeduplication returns empty list when no duplicates exist', () => {
  const tabs = [
    { id: 1, index: 0, url: 'https://example.com/a', active: true },
    { id: 2, index: 1, url: 'https://example.com/b', active: false },
  ];

  const { toCloseIds, activeTabReplacementId } = planTabDeduplication(tabs);

  assert.deepEqual(toCloseIds, []);
  assert.equal(activeTabReplacementId, null);
});
