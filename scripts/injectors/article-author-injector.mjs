/**
 * Build-time rendering of categorized articles' existing author bar.
 * Author identity comes exclusively from the website Author Library.
 * Only assembled output receives author metadata.
 */
import { AUTHORS_BY_ID } from '../../site/assets/js/author-library.js';
import { ICONS, formatArticleDate } from '../../site/assets/js/author-bar.js';

// The existing sitemap uses this production origin. Visible profile and image
// paths remain relative so GitHub Pages development deployments also work.
const SITE_URL = 'https://blog.luxraj.com/';
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);

function attr(tag, name) {
  return tag.match(new RegExp('\\s' + name + '\\s*=\\s*(["\\x27])([\\s\\S]*?)\\1', 'i'))?.[2];
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function resolveAuthorPath(value, rootPrefix) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing author URL');
  const url = new URL(value, SITE_URL);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid author URL');
  return { absolute: url.href, visible: /^(?:https?:)?\/\//i.test(value) ? url.href : rootPrefix + url.pathname.slice(1) + url.search + url.hash };
}

function shareLink(platform, url, icon, label) {
  return '<a class="author-bar__social author-bar__social--' + platform + '" href="' +
    escapeHtml(url.href) + '" target="_blank" rel="noopener noreferrer" title="' +
    escapeHtml(label) + '" aria-label="' + escapeHtml(label) + '">' + icon + '</a>';
}

function renderBar(author, profile, image, published, modified, articleUrl) {
  const name = escapeHtml(author.name);
  const handle = escapeHtml(author.handle);
  const profileHref = escapeHtml(profile.visible);
  const imageSrc = escapeHtml(image.visible);
  const xUrl = new URL('https://twitter.com/intent/tweet');
  xUrl.searchParams.set('url', articleUrl);
  const facebookUrl = new URL('https://www.facebook.com/sharer/sharer.php');
  facebookUrl.searchParams.set('u', articleUrl);
  return [
    '<div class="author-bar" data-author-bar data-author-bar-built data-author-id="' + escapeHtml(author.id) + '" data-published-date="' + published + '" data-modified-date="' + modified + '" role="group" aria-label="' + escapeHtml('Article author and sharing information for ' + author.name) + '">',
    '<div class="author-bar__profile"><a class="author-bar__avatar-link" href="' + profileHref + '" aria-label="' + escapeHtml("Visit " + author.name + "'s author page") + '"><img class="author-bar__avatar" src="' + imageSrc + '" alt="' + escapeHtml(author.name + ' profile photograph') + '" width="48" height="48" loading="eager" decoding="async"></a>',
    '<div class="author-bar__identity"><div class="author-bar__name-line"><a class="author-bar__name" href="' + profileHref + '">' + name + '</a><a class="author-bar__handle" href="' + profileHref + '" aria-label="' + escapeHtml('Author page for ' + author.name) + '">' + handle + '</a></div>',
    '<div class="author-bar__date-line"><span class="author-bar__date-item"><span class="author-bar__date-label">Published</span> ' + escapeHtml(formatArticleDate(published)) + '</span><span class="author-bar__date-separator" aria-hidden="true">·</span><span class="author-bar__date-item"><span class="author-bar__date-label">Updated</span> ' + escapeHtml(formatArticleDate(modified)) + '</span></div></div></div>',
    '<div class="author-bar__sharing"><span class="author-bar__share-label">SHARE</span>' +
    shareLink('x', xUrl, ICONS.x, 'Share article on X') +
    shareLink('facebook', facebookUrl, ICONS.facebook, 'Share article on Facebook') +
    '<button class="author-bar__social author-bar__social--instagram" type="button" data-author-bar-instagram aria-label="Share article using your device&#39;s share options" title="Share using device options">' + ICONS.instagram + '</button>' +
    '<button class="author-bar__social author-bar__social--copy" type="button" data-article-copy aria-label="Copy article link" title="Copy article link">' + ICONS.link + '</button></div>',
    '<span class="author-bar__status" data-author-bar-status role="status" aria-live="polite"></span></div>'
  ].join('\n');
}

export function injectArticleAuthor(html, relativeFile, rootPrefix) {
  // Called only for articles explicitly assembled by the existing layout engine.
  const matches = [...html.matchAll(/<div\b(?=[^>]*\sdata-author-bar(?:\s|=|>))[^>]*>\s*<\/div>/gi)];
  if (matches.length !== 1) throw new Error(relativeFile + ': expected exactly one empty author bar');
  const bar = matches[0][0];
  const open = bar.slice(0, bar.indexOf('>') + 1);
  const id = attr(open, 'data-author-id');
  const published = attr(open, 'data-published-date');
  const modified = attr(open, 'data-modified-date');
  const author = Object.hasOwn(AUTHORS_BY_ID, id || '') ? AUTHORS_BY_ID[id] : null;
  if (!author?.name || !author.handle || !author.profileUrl || !author.image) {
    throw new Error(relativeFile + ': unknown or incomplete author record ' + (id || '(missing ID)'));
  }
  if (!validDate(published) || !validDate(modified) || modified < published) {
    throw new Error(relativeFile + ': invalid publication or modification date');
  }
  const profile = resolveAuthorPath(author.profileUrl, rootPrefix);
  const image = resolveAuthorPath(author.image, rootPrefix);
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i);
  if (!head) throw new Error(relativeFile + ': missing article head');
  const canonical = [...head[0].matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).find(tag=>attr(tag,'rel')==='canonical');
  const canonicalValue = canonical && attr(canonical,'href');
  // Development templates may have an unresolved canonical placeholder.
  // The live sharing script uses the visitor's URL without author lookup.
  const articleUrl = /^https?:\/\//i.test(canonicalValue || '') ? new URL(canonicalValue).href : new URL(relativeFile, SITE_URL).href;
  let newHead = head[0];
  const values = new Map([
    ['author', author.name],
    ['article:author', profile.absolute],
    ['article:published_time', published],
    ['article:modified_time', modified],
    ['twitter:creator', author.xHandle || null]
  ]);
  const counts = new Map();
  // Do not infer an X account from a website username.
  newHead = newHead.replace(/<meta\b[^>]*>/gi, tag => {
    const key = attr(tag,'name') || attr(tag,'property');
    if (!values.has(key)) return tag;
    counts.set(key, (counts.get(key) || 0) + 1);
    const value = values.get(key);
    if (value === null) return '';
    if (!/\scontent\s*=\s*(["'])[\s\S]*?\1/i.test(tag)) throw new Error(relativeFile + ': missing content on ' + key);
    return tag.replace(/(\scontent\s*=\s*)(["'])[\s\S]*?\2/i, (_, prefix) => prefix + '"' + escapeHtml(value) + '"');
  });
  for (const key of ['author','article:author','article:published_time','article:modified_time']) {
    if (counts.get(key) !== 1) throw new Error(relativeFile + ': expected exactly one ' + key + ' metadata field');
  }
  let articleNodes = 0;
  newHead = newHead.replace(/(<script\b[^>]*\btype\s*=\s*(["'])application\/ld\+json\2[^>]*>)([\s\S]*?)(<\/script\s*>)/gi, (whole, opening, quote, raw, closing) => {
    const data = JSON.parse(raw);
    const nodes = Array.isArray(data) ? data : Array.isArray(data['@graph']) ? data['@graph'] : [data];
    let changed = false;
    for (const node of nodes) {
      if (!node || ![node['@type']].flat().some(type=>type==='BlogPosting'||type==='NewsArticle'||type==='Article')) continue;
      node.author = { '@type': 'Person', name: author.name, url: profile.absolute };
      node.datePublished = published;
      node.dateModified = modified;
      articleNodes++;
      changed = true;
    }
    if (!changed) return whole;
    return opening + '\n' + JSON.stringify(data,null,4).replace(/</g,'\\u003c') + '\n' + closing;
  });
  if (articleNodes !== 1) throw new Error(relativeFile + ': expected one article JSON-LD node');
  return html.replace(head[0], () => newHead).replace(bar, () => renderBar(author, profile, image, published, modified, articleUrl));
}
