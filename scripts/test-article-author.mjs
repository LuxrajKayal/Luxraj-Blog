import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { injectArticleAuthor } from './injectors/article-author-injector.mjs';

const path = 'categories/buying-advice/phones/standard-article/buying-a-phone-which-features-are-worth-paying-for.html';
const source = await readFile(new URL('../site/' + path, import.meta.url), 'utf8');
const run = (html, file = path) => injectArticleAuthor(html, file, '../../../../');
const output = run(source);
for (const expected of ['data-author-bar-built', 'Luxraj Kayal (Subrata)', '../../../../assets/images/authors/LuxrajKayal.webp', '../../../../authors/@LuxrajKayal.html', 'https://blog.luxraj.com/authors/@LuxrajKayal.html', 'Nov 23, 2026', 'data-article-copy', 'data-author-bar-instagram']) assert.ok(output.includes(expected), expected);
for (const token of ['{{AUTHOR_NAME}}','{{AUTHOR_PROFILE_URL}}','{{PUBLISHED_ISO_8601}}','{{MODIFIED_ISO_8601}}','{{AUTHOR_X_HANDLE}}']) assert.ok(!output.includes(token), token);
const getGraph = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const before = getGraph(source), after = getGraph(output);
for (let i=0;i<before.length;i++) {
  if (before[i]['@type'] === 'BlogPosting') {
    assert.deepEqual(after[i], {...before[i], author:{'@type':'Person',name:'Luxraj Kayal (Subrata)',url:'https://blog.luxraj.com/authors/@LuxrajKayal.html'},datePublished:'2026-11-23',dateModified:'2026-11-23'});
  } else assert.deepEqual(after[i], before[i]);
}
assert.throws(()=>run(source.replace('data-author-id="author-luxraj-kayal"','data-author-id="missing"')), /unknown or incomplete/);
assert.throws(()=>run(source.replace('data-published-date="2026-11-23"','data-published-date="2026-02-30"')), /invalid publication/);
assert.throws(()=>run(source.replace('data-modified-date="2026-11-23"','data-modified-date="2025-01-01"')), /invalid publication/);
const custom = run(source.replace('"BlogPosting"', '"NewsArticle"'), 'categories/buying-advice/phones/custom-article/test.html');
assert.ok(custom.includes('data-author-bar-built'));
assert.ok(custom.includes('"NewsArticle"'));
console.log('Build-time author identity, profile paths, dates, metadata, JSON-LD preservation and invalid input guards passed.');
