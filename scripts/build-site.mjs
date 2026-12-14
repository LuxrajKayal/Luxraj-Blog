#!/usr/bin/env node
/**
 * Luxraj Blog static-site build.
 *
 * This builder stitches explicit shared-component markers into complete HTML.
 * It does not detect, replace, hide, or repair legacy inline components.
 * Populated source pages must already use the shared markers; invalid source
 * fails the build so duplicated markup cannot silently reach the public site.
 * Source partials are excluded from the public output.
 */
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureSeoEligibilityMarker } from './injectors/permanent-element-injector.mjs';
import { injectArticleAuthor } from './injectors/article-author-injector.mjs';
import { assertCategoryLandingPages, injectCategoryNavigation } from './injectors/category-navigation-injector.mjs';

const REPOSITORY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE_DIR = path.join(REPOSITORY_ROOT, 'site');
const PARTIAL_DIR = path.join(SITE_DIR, 'partials');
const OUTPUT_DIR = path.join(REPOSITORY_ROOT, '_site');

const PARTIALS = {
  TOPBAR: path.join(PARTIAL_DIR, 'topbar.html'),
  'MAIN-HEADER': path.join(PARTIAL_DIR, 'main-header.html'),
  FOOTER: path.join(PARTIAL_DIR, 'footer.html'),
  'ARTICLE-LAYOUT': path.join(PARTIAL_DIR, 'article-layout.html'),
  'CUSTOM-ARTICLE-LAYOUT': path.join(PARTIAL_DIR, 'custom-article-layout.html')
};
const NEWSLETTER_POPUP_PARTIAL = path.join(PARTIAL_DIR, 'newsletter-popup.html');
const SEARCH_DIALOG_PARTIAL = path.join(PARTIAL_DIR, 'search-dialog.html');
const THEME_INIT_PARTIAL = path.join(PARTIAL_DIR, 'theme-init.html');
const STANDALONE_NEWSLETTER_PAGES = new Set([
  'newsletter-thank-you.html'
]);
const STANDALONE_UNSUBSCRIBE_PAGES = new Set([
  'pages/newsletter/unsubscribe.html'
]);
// Frozen author mockup: publish unchanged until shared-shell integration is approved.
const PREBUILT_AUTHOR_MOCKUPS = new Set([
  'authors/@LuxrajKayal.html'
]);

// The source tree is mirrored into the public site. Keep retired public routes
// as generated redirects so existing newsletter links continue to work.
const LEGACY_ROUTE_REDIRECTS = [
  { from: 'unsubscribe.html', to: 'pages/newsletter/unsubscribe.html' }
];
// Prebuilt pioneer records are never read or transformed by normal site assembly.
const isPrebuiltPioneer = file => /^pioneers\/(?:pioneer-attributions|(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01]))\.html$/.test(file);
const REQUIRED_MARKER_NAMES = ['TOPBAR', 'MAIN-HEADER', 'FOOTER'];
const MARKER_NAMES = Object.keys(PARTIALS);
const markerFor = name => '<!-- SHARED:' + name + ' -->';
const ARTICLE_SLOT_NAMES = ['HEADER', 'CONTENT'];

/*
 * Collect SEO eligibility updates before writing any source changes.
 */
async function collectSourceMetadataUpdates(sourceDirectory, relativeDirectory, pendingUpdates) {
  const entries = await readdir(sourceDirectory, { withFileTypes: true });

  for (const entry of entries) {
    const relativePath = relativeDirectory
      ? path.join(relativeDirectory, entry.name)
      : entry.name;
    const normalizedRelativePath = relativePath.split(path.sep).join('/');

    // Shared HTML fragments are not individual pages and must never receive metadata.
    if (entry.isDirectory() && entry.name.toLowerCase() === 'partials') continue;

    const sourcePath = path.join(sourceDirectory, entry.name);

    if (entry.isDirectory()) {
      await collectSourceMetadataUpdates(sourcePath, relativePath, pendingUpdates);
      continue;
    }

    if (!entry.isFile() || !normalizedRelativePath.toLowerCase().endsWith('.html')) continue;

    if (isPrebuiltPioneer(normalizedRelativePath) || PREBUILT_AUTHOR_MOCKUPS.has(normalizedRelativePath)) continue;

    const sourceHtml = await readFile(sourcePath, 'utf8');

    // Empty HTML placeholders are not pages yet.
    if (!sourceHtml.trim()) continue;

    const seoResult = ensureSeoEligibilityMarker(sourceHtml, normalizedRelativePath);

    if (seoResult.injected) {
      pendingUpdates.push({
        sourcePath,
        html: seoResult.html
      });
    }
  }
}

async function injectSourceMetadataIntoSource(stats) {
  const pendingUpdates = [];
  await collectSourceMetadataUpdates(SITE_DIR, '', pendingUpdates);

  for (const update of pendingUpdates) {
    await writeFile(update.sourcePath, update.html, 'utf8');
  }

  stats.seoMarkersInjected = pendingUpdates.length;
}

function extractArticleSlot(html, name, relativeFile) {
  const startMarker = '<!-- ARTICLE:' + name + ':START -->';
  const endMarker = '<!-- ARTICLE:' + name + ':END -->';
  const startCount = html.split(startMarker).length - 1;
  const endCount = html.split(endMarker).length - 1;

  if (startCount !== 1 || endCount !== 1) {
    throw new Error(
      relativeFile + ' must contain exactly one ' + startMarker +
      ' and one ' + endMarker + '.'
    );
  }

  const startIndex = html.indexOf(startMarker);
  const contentStart = startIndex + startMarker.length;
  const endIndex = html.indexOf(endMarker, contentStart);

  if (endIndex < contentStart) {
    throw new Error(relativeFile + ' has an incorrectly ordered ARTICLE:' + name + ' slot.');
  }

  const content = html.slice(contentStart, endIndex).trim();
  if (!content) {
    throw new Error(relativeFile + ' has an empty ARTICLE:' + name + ' slot.');
  }

  return {
    html: html.slice(0, startIndex) + html.slice(endIndex + endMarker.length),
    content
  };
}

function articleLayoutKind(sourceHtml, relativeFile) {
  const standard = sourceHtml.includes(markerFor('ARTICLE-LAYOUT'));
  const custom = sourceHtml.includes(markerFor('CUSTOM-ARTICLE-LAYOUT'));
  const hasArticleSlots = /<!-- ARTICLE:(?:HEADER|CONTENT):(?:START|END) -->/.test(sourceHtml);
  const standardPath = /^categories\/[^/]+\/[^/]+\/standard-article\/[^/]+\.html$/i.test(relativeFile);
  const customPath = /^categories\/[^/]+\/[^/]+\/custom-article\/[^/]+\.html$/i.test(relativeFile);
  if (standard && custom) throw new Error(relativeFile + ' uses both article layout markers.');
  if (standard && !standardPath) throw new Error(relativeFile + ' uses standard article layout outside a standard-article directory.');
  if (custom && !customPath) throw new Error(relativeFile + ' uses custom article layout outside a custom-article directory.');
  if (!standard && !custom && hasArticleSlots) throw new Error(relativeFile + ' has article content slots but no article layout marker.');
  return standard ? 'standard' : custom ? 'custom' : null;
}

function expandArticleLayout(sourceHtml, relativeFile, partialContents) {
  const kind = articleLayoutKind(sourceHtml, relativeFile);
  if (!kind) return sourceHtml;
  const key = kind === 'standard' ? 'ARTICLE-LAYOUT' : 'CUSTOM-ARTICLE-LAYOUT';
  const marker = markerFor(key);
  const markerCount = sourceHtml.split(marker).length - 1;
  if (markerCount !== 1) throw new Error(relativeFile + ' must contain exactly one ' + marker + '; found ' + markerCount + '.');

  let html = sourceHtml;
  const slotContent = {};
  for (const name of ARTICLE_SLOT_NAMES) {
    const extracted = extractArticleSlot(html, name, relativeFile);
    html = extracted.html;
    slotContent[name] = extracted.content;
  }

  const template = partialContents[key];
  for (const name of ARTICLE_SLOT_NAMES) {
    const token = '{{ARTICLE_' + name + '}}';
    const count = template.split(token).length - 1;
    if (count !== 1) throw new Error(key + ' must contain exactly one ' + token + '; found ' + count + '.');
  }
  // One pass with callback replacement: article HTML/JS is literal data, including $ sequences.
  const layout = template.replace(/\{\{ARTICLE_(HEADER|CONTENT)\}\}/g, (_, name) => slotContent[name]);
  html = html.replace(marker, () => layout);
  if (/<!-- ARTICLE:(?:HEADER|CONTENT):(?:START|END) -->/.test(html)) {
    throw new Error(relativeFile + ' contains an unresolved article layout slot.');
  }
  return html;
}

function pageRootPrefix(html, relativeFile) {
  const bodyTag = html.match(/<body\b[^>]*>/i)?.[0] || '';
  const rootMatch = bodyTag.match(/\bdata-site-root\s*=\s*(["'])(.*?)\1/i);
  if (rootMatch) return rootMatch[2];

  const directory = path.posix.dirname(relativeFile.split(path.sep).join('/'));
  if (directory === '.') return '';
  return '../'.repeat(directory.split('/').filter(Boolean).length);
}

// Embed the early theme initializer after charset and before render-blocking resources.
// This affects generated shared pages only, never their source files.
function injectThemeInitializer(html, fragment, relativeFile) {
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i);
  if (!head) throw new Error(relativeFile + ' has no head for theme initialization.');

  const marker = 'id="luxraj-theme-init"';
  if (html.includes(marker)) {
    throw new Error(relativeFile + ' already contains the shared theme initializer.');
  }

  // Use one consistent pair of theme metadata declarations, including on articles.
  const themeMeta = /<meta\b(?=[^>]*\bname\s*=\s*(["'])(?:theme-color|color-scheme)\1)[^>]*>/gi;
  const cleaned = head[0].replace(themeMeta, '');
  const charset = cleaned.match(/<meta\b[^>]*\bcharset\s*=[^>]*>/i);
  if (!charset) throw new Error(relativeFile + ' has no charset declaration before theme initialization.');

  const at = charset.index + charset[0].length;
  const firstResource = cleaned.search(/<(?:link|style|script)\b/i);
  if (firstResource !== -1 && firstResource < at) {
    throw new Error(relativeFile + ' loads head resources before its charset declaration.');
  }

  const assembled = cleaned.slice(0, at) + '\n' + fragment.trim() + '\n' + cleaned.slice(at);
  return html.slice(0, head.index) + assembled + html.slice(head.index + head[0].length);
}

function injectFaviconLinks(html, rootPrefix, relativeFile) {
  const headEnd = html.toLowerCase().lastIndexOf('</head>');
  if (headEnd < 0) {
    throw new Error(relativeFile + ' has no closing </head> tag for the shared favicon links.');
  }

  // Replace any page-specific icon declarations so every page uses one brand icon set.
  const withoutOldIcons = html.replace(
    /<link\b(?=[^>]*\brel\s*=\s*(['"])[^'"]*\b(?:icon|apple-touch-icon)\b[^'"]*\1)[^>]*>\s*/gi,
    ''
  );
  const links = [
    '<link rel="icon" type="image/svg+xml" href="' + rootPrefix + 'assets/images/brand/Luxraj-Blog-App-Icon.svg" sizes="any">',
    '<link rel="icon" type="image/png" href="' + rootPrefix + 'favicon-96x96.png" sizes="96x96">',
    '<link rel="icon" type="image/x-icon" href="' + rootPrefix + 'favicon.ico" sizes="96x96">',
    '<link rel="apple-touch-icon" href="' + rootPrefix + 'apple-touch-icon.png" sizes="180x180">'
  ].map(link => '  ' + link).join('\n') + '\n';

  const insertionPoint = withoutOldIcons.toLowerCase().lastIndexOf('</head>');
  return withoutOldIcons.slice(0, insertionPoint) + '  <!-- Shared Luxraj Blog site icons -->\n' +
    links + withoutOldIcons.slice(insertionPoint);
}

function countMatches(html, expression) {
  return Array.from(html.matchAll(expression)).length;
}

function assertMarkerCounts(html, relativeFile) {
  for (const name of MARKER_NAMES) {
    const marker = markerFor(name);
    const count = html.split(marker).length - 1;
    const required = REQUIRED_MARKER_NAMES.includes(name);
    if ((required && count !== 1) || (!required && count > 1)) {
      const expectation = required ? 'exactly one' : 'at most one';
      throw new Error(relativeFile + ' must contain ' + expectation + ' ' + marker + '; found ' + count + '.');
    }
  }
  let withoutKnownMarkers = html;
  for (const name of MARKER_NAMES) withoutKnownMarkers = withoutKnownMarkers.replaceAll(markerFor(name), '');
  if (/<!-- SHARED:|{{ROOT}}/.test(withoutKnownMarkers)) {
    throw new Error(relativeFile + ' contains an unknown shared marker or unresolved root token.');
  }
}

function assertNoLegacyShell(html, relativeFile) {
  const legacy = [
    ['hardcoded topbar', /<aside\b[^>]*class\s*=\s*(["'])[^"']*\btopbar\b[^"']*\1/i],
    ['hardcoded main header', /<header\b[^>]*class\s*=\s*(["'])[^"']*\bsite-header\b[^"']*\1/i],
    ['hardcoded search dialog', /<dialog\b[^>]*\bid\s*=\s*(["'])search-dialog\1/i],
    ['hardcoded shared footer', /<footer\b[^>]*class\s*=\s*(["'])[^"']*\bsite-footer\b[^"']*\1/i]
  ];
  for (const [name, expression] of legacy) {
    if (expression.test(html)) {
      throw new Error(relativeFile + ' still contains a ' + name + '. Remove it from the source and use the shared marker.');
    }
  }
}

function injectFooterStylesheet(html, rootPrefix, relativeFile) {
  if (/href\s*=\s*(["'])[^"']*assets\/css\/footer\.css\1/i.test(html)) return html;
  const headEnd = html.toLowerCase().lastIndexOf('</head>');
  if (headEnd < 0) {
    throw new Error(relativeFile + ' uses the shared footer but has no closing </head> tag.');
  }
  const link = '  <link rel="stylesheet" href="' + rootPrefix + 'assets/css/footer.css">\n';
  return html.slice(0, headEnd) + link + html.slice(headEnd);
}

function injectNewsletterPlaceholder(html, relativeFile) {
  if (/id\s*=\s*(['"])house-popup-backdrop\1/i.test(html)) {
    throw new Error(relativeFile + ' already contains the newsletter popup target.');
  }
  const bodyEnd = html.toLowerCase().lastIndexOf('</body>');
  if (bodyEnd < 0) {
    throw new Error(relativeFile + ' uses the newsletter trigger but has no closing </body> tag.');
  }
  const placeholder =
    '<div id="house-popup-backdrop" data-newsletter-placeholder hidden aria-hidden="true"></div>';
  return html.slice(0, bodyEnd) + '\n' + placeholder + '\n' + html.slice(bodyEnd);
}


/*
 * The root 404 document is self-contained. Copy it without shared-component
 * injection so it can render at malformed or deeply nested request URLs.
 */
function validateStandaloneNewsletterPage(html, relativeFile) {
  if (!/<html\b/i.test(html) || !/<body\b/i.test(html) || !html.toLowerCase().includes('</html>')) {
    throw new Error(relativeFile + ' must be a complete standalone HTML document.');
  }
  if (/<!-- SHARED:|{{ROOT}}/.test(html)) {
    throw new Error(relativeFile + ' must not contain shared-component markers or root tokens.');
  }
  if (/<link\b[^>]*\brel\s*=\s*(["'])[^"']*stylesheet[^"']*\1/i.test(html)) {
    throw new Error(relativeFile + ' must not include external site stylesheets.');
  }
  if (/<script\b[^>]*\bsrc\s*=/i.test(html)) {
    throw new Error(relativeFile + ' must keep its broadcaster JavaScript inline.');
  }
  if (!/<script\b[^>]*>[\s\S]*?<\/script>/i.test(html)) {
    throw new Error(relativeFile + ' must contain its inline broadcaster JavaScript.');
  }
  return html;
}


/*
 * The unsubscribe page owns its complete visual layout and loads only Brevo's
 * form assets. It bypasses the shared site shell and newsletter popup.
 */
function validateStandaloneUnsubscribePage(html, relativeFile) {
  if (!/<html\b/i.test(html) || !/<head\b/i.test(html) ||
      !/<body\b/i.test(html) || !html.toLowerCase().includes('</html>')) {
    throw new Error(relativeFile + ' must be a complete standalone HTML document.');
  }
  if (/<!-- SHARED:|{{ROOT}}/.test(html)) {
    throw new Error(relativeFile + ' must not contain shared-component markers or root tokens.');
  }
  if (/<div\b[^>]*\bid\s*=\s*["']house-popup-backdrop["']/i.test(html)) {
    throw new Error(relativeFile + ' must not include the shared newsletter popup target.');
  }

  const stylesheetUrls = Array.from(
    html.matchAll(/<link\b[^>]*\brel\s*=\s*["'][^"']*stylesheet[^"']*["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi),
    match => match[1]
  );
  const allowedStylesheets = [
    /^https:\/\/fonts\.googleapis\.com\//,
    /^https:\/\/sibforms\.com\/forms\/end-form\/build\/sib-styles\.css$/
  ];
  if (stylesheetUrls.some(url => !allowedStylesheets.some(rule => rule.test(url)))) {
    throw new Error(relativeFile + ' may load only its approved font and Brevo form stylesheets.');
  }

  const scriptUrls = Array.from(
    html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi),
    match => match[1]
  );
  if (scriptUrls.length !== 1 ||
      scriptUrls[0] !== 'https://sibforms.com/forms/end-form/build/main.js') {
    throw new Error(relativeFile + ' must load only the official Brevo form script.');
  }

  if (!/<form\b[^>]*\bid\s*=\s*["']sib-form["'][^>]*\bdata-type\s*=\s*["']unsubscription["']/i.test(html)) {
    throw new Error(relativeFile + ' must contain the Brevo unsubscription form.');
  }
  if (!/<form\b[^>]*\baction\s*=\s*["']https:\/\/[a-z0-9-]+\.sibforms\.com\/serve\/[^"']+["']/i.test(html)) {
    throw new Error(relativeFile + ' must submit to a Brevo-hosted form endpoint.');
  }
  const requiredFields = [
    /<input\b[^>]*\bname\s*=\s*["']EMAIL["'][^>]*>/i,
    /<input\b[^>]*\bname\s*=\s*["']email_address_check["'][^>]*>/i,
    /<input\b[^>]*\bname\s*=\s*["']locale["'][^>]*>/i
  ];
  if (requiredFields.some(pattern => !pattern.test(html))) {
    throw new Error(relativeFile + ' is missing a required Brevo form field.');
  }
  if (!/id\s*=\s*["']error-message["']/i.test(html) ||
      !/id\s*=\s*["']success-message["']/i.test(html)) {
    throw new Error(relativeFile + ' must include branded success and error message panels.');
  }
  if (!/<style\b[\s\S]*?<\/style>/i.test(html)) {
    throw new Error(relativeFile + ' must include its own page styles.');
  }

  // The page must not inherit the main application or shared component assets.
  if (/assets\/css\/|assets\/js\/main\.js|assets\/js\/newsletter\.js/i.test(html)) {
    throw new Error(relativeFile + ' must not load shared site styles or application scripts.');
  }

  return html;
}

function validateStandalone404(html, relativeFile) {
  if (!/<html\b/i.test(html) || !/<body\b/i.test(html) || !html.toLowerCase().includes("</html>")) {
    throw new Error(relativeFile + ' must be a complete standalone HTML document.');
  }
  if (/<!-- SHARED:|{{ROOT}}/.test(html)) {
    throw new Error(relativeFile + ' must not contain shared-component markers or root tokens.');
  }
  if (/<link\b[^>]*\brel\s*=\s*(["'])[^"']*stylesheet[^"']*\1/i.test(html)) {
    throw new Error(relativeFile + ' must keep its CSS inline; external stylesheets are not allowed.');
  }
  if (/<script\b[^>]*\bsrc\s*=/i.test(html)) {
    throw new Error(relativeFile + ' must keep its JavaScript inline; external scripts are not allowed.');
  }
  if (!/<style\b[\s\S]*?<\/style>/i.test(html)) {
    throw new Error(relativeFile + ' must contain its standalone styles in an inline <style> block.');
  }
  if (!/<script\b[^>]*>[\s\S]*?<\/script>/i.test(html)) {
    throw new Error(relativeFile + ' must contain its standalone behavior in an inline <script> block.');
  }
  return html;
}

function expandSharedComponents(sourceHtml, relativeFile, partialContents) {
  const usesArticleLayout = articleLayoutKind(sourceHtml, relativeFile);
  let html = expandArticleLayout(sourceHtml, relativeFile, partialContents);

  assertMarkerCounts(html, relativeFile);
  assertNoLegacyShell(html, relativeFile);

  const rootPrefix = pageRootPrefix(sourceHtml, relativeFile);
  if (usesArticleLayout) html = injectArticleAuthor(html, relativeFile, rootPrefix);

  for (const name of MARKER_NAMES) {
    const marker = markerFor(name);
    const fragment = partialContents[name].replaceAll('{{ROOT}}', rootPrefix).trim();
    html = html.replace(marker, () => fragment);
  }

  if (/<!-- SHARED:|{{ROOT}}/.test(html)) {
    throw new Error(relativeFile + ' contains an unresolved shared marker or root token after assembly.');
  }
  html = injectThemeInitializer(html, partialContents.THEME_INIT, relativeFile);
  html = injectFooterStylesheet(html, rootPrefix, relativeFile);
  html = injectNewsletterPlaceholder(html, relativeFile);
  html = injectSearchDialog(html, partialContents.SEARCH_DIALOG, rootPrefix, relativeFile);
  validateBuiltPage(html, relativeFile, usesArticleLayout);
  return html;
}


function injectSearchDialog(html, searchDialogHtml, rootPrefix, relativeFile) {
  const searchDialogExpression = /<dialog\b[^>]*\bid\s*=\s*(["'])search-dialog\1/gi;
  const existingCount = countMatches(html, searchDialogExpression);
  if (existingCount !== 0) {
    throw new Error(relativeFile + ' already contains a Search dialog before shared dialog assembly.');
  }

  const bodyEnd = html.toLowerCase().lastIndexOf('</body>');
  if (bodyEnd < 0) {
    throw new Error(relativeFile + ' has no closing </body> tag for the shared Search dialog.');
  }

  const fragment = searchDialogHtml.replaceAll('{{ROOT}}', rootPrefix).trim();
  if (!/<dialog\b[^>]*\bid\s*=\s*(["'])search-dialog\1/i.test(fragment)) {
    throw new Error('The shared Search dialog partial is missing its expected dialog element.');
  }

  return html.slice(0, bodyEnd) + '\n' + fragment + '\n' + html.slice(bodyEnd);
}

function validateBuiltPage(html, relativeFile, usesArticleLayout = null) {
  const initializer = html.match(/<script\b[^>]*\bid="luxraj-theme-init"[^>]*>[\s\S]*?<\/script>/gi) || [];
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i)?.[0] || '';
  const at = head.indexOf(initializer[0] || '\0');
  const firstResource = head.search(/<(?:link|style|script)\b/i);
  if (initializer.length !== 1 || at < 0 || at !== firstResource ||
      !/^<script id="luxraj-theme-init" data-cfasync="false">/.test(initializer[0])) {
    throw new Error(relativeFile + ' must contain one synchronous theme initializer before head resources.');
  }
  for (const name of ['color-scheme', 'theme-color']) {
    const declarations = head.match(new RegExp('<meta\\b[^>]*\\bname="' + name + '"[^>]*>', 'gi')) || [];
    if (declarations.length !== 1 || head.indexOf(declarations[0]) > at) {
      throw new Error(relativeFile + ' must contain one early ' + name + ' declaration.');
    }
  }

  const required = [
    ['topbar', /<aside\b[^>]*class\s*=\s*(["'])[^"']*\btopbar\b[^"']*\1/gi],
    ['main header', /<header\b[^>]*class\s*=\s*(["'])[^"']*\bsite-header\b[^"']*\1/gi],
    ['search dialog', /<dialog\b[^>]*\bid\s*=\s*(["'])search-dialog\1/gi],
    ['footer', /<footer\b[^>]*class\s*=\s*(["'])[^"']*\bsite-footer\b[^"']*\1/gi],
    ['newsletter popup placeholder', /<div\b[^>]*\bid\s*=\s*(['"])house-popup-backdrop\1[^>]*\bdata-newsletter-placeholder\b[^>]*>/gi]
  ];
  for (const [name, expression] of required) {
    const count = countMatches(html, expression);
    if (count !== 1) {
      throw new Error(relativeFile + ' must contain exactly one assembled ' + name + '; found ' + count + '.');
    }
  }

  if (usesArticleLayout) {
    const articleElements = [
      ['article entry header', /<header\b[^>]*class\s*=\s*(["'])[^"']*\barticle-entry-header\b[^"']*\1/gi, 1],
      ['article layout grid', /<div\b[^>]*class\s*=\s*(["'])[^"']*\barticle-layout-grid\b[^"']*\1/gi, usesArticleLayout === 'standard' ? 1 : 0],
      ['article sidebar rail', /<aside\b[^>]*class\s*=\s*(["'])[^"']*\barticle-sidebar-rail\b[^"']*\1/gi, usesArticleLayout === 'standard' ? 1 : 0],
      ['custom article viewport', /<div\b[^>]*class\s*=\s*(["'])[^"']*\barticle-custom-viewport\b[^"']*\1/gi, usesArticleLayout === 'custom' ? 1 : 0]
    ];
    for (const [name, expression, expected] of articleElements) {
      const count = countMatches(html, expression);
      if (count !== expected) throw new Error(relativeFile + ' must contain ' + expected + ' assembled ' + name + '; found ' + count + '.');
    }
  }
}

async function walkAndBuild(sourceDirectory, relativeDirectory, partialContents, stats) {
  const entries = await readdir(sourceDirectory, { withFileTypes: true });

  for (const entry of entries) {
    const relativePath = relativeDirectory
      ? path.join(relativeDirectory, entry.name)
      : entry.name;
    const normalizedRelativePath = relativePath.split(path.sep).join('/');

    // Shared HTML fragments are inputs to assembly, not public pages.
    if (!relativeDirectory && entry.isDirectory() && entry.name === 'partials') continue;

    const sourcePath = path.join(sourceDirectory, entry.name);
    const outputPath = path.join(OUTPUT_DIR, relativePath);

    if (entry.isDirectory()) {
      await mkdir(outputPath, { recursive: true });
      await walkAndBuild(sourcePath, relativePath, partialContents, stats);
      continue;
    }

    await mkdir(path.dirname(outputPath), { recursive: true });
    if (!entry.isFile()) continue;

    if (!normalizedRelativePath.toLowerCase().endsWith('.html')) {
      await cp(sourcePath, outputPath);
      continue;
    }

    if (isPrebuiltPioneer(normalizedRelativePath) || PREBUILT_AUTHOR_MOCKUPS.has(normalizedRelativePath)) {
      await cp(sourcePath, outputPath);
      stats.standalonePages += 1;
      continue;
    }

    let sourceHtml = await readFile(sourcePath, 'utf8');

    // Empty placeholders are deliberately left empty until their own implementation.
    if (!sourceHtml.trim()) {
      await writeFile(outputPath, sourceHtml, 'utf8');
      stats.emptyPlaceholders += 1;
      continue;
    }

    if (!/<body\b/i.test(sourceHtml)) {
      throw new Error(normalizedRelativePath + ' is non-empty HTML but has no <body> element.');
    }

    // Inject one consistent icon set into every populated page, including standalone pages.
    // pageRootPrefix keeps URLs correct from nested article/category routes.
    // Resolve icon URLs relative to the mirrored public output location.
    const faviconRootPrefix = pageRootPrefix(sourceHtml, normalizedRelativePath);
    sourceHtml = injectFaviconLinks(sourceHtml, faviconRootPrefix, normalizedRelativePath);

    // Newsletter callback pages are intentionally standalone: no site shell or popup injection.
    if (STANDALONE_NEWSLETTER_PAGES.has(normalizedRelativePath)) {
      const standaloneHtml = validateStandaloneNewsletterPage(sourceHtml, normalizedRelativePath);
      await writeFile(outputPath, standaloneHtml, 'utf8');
      stats.standalonePages += 1;
      continue;
    }

    // The unsubscribe page is a branded standalone document with only Brevo assets.
    if (STANDALONE_UNSUBSCRIBE_PAGES.has(normalizedRelativePath)) {
      const standaloneHtml = validateStandaloneUnsubscribePage(sourceHtml, normalizedRelativePath);
      await writeFile(outputPath, standaloneHtml, 'utf8');
      stats.standalonePages += 1;
      continue;
    }

    // The root 404 page is self-contained and must not receive the shared site shell.
    if (normalizedRelativePath === '404.html') {
      const standaloneHtml = validateStandalone404(sourceHtml, normalizedRelativePath);
      await writeFile(outputPath, standaloneHtml, 'utf8');
      stats.standalonePages += 1;
      continue;
    }

    const builtHtml = expandSharedComponents(sourceHtml, normalizedRelativePath, partialContents);
    await writeFile(outputPath, builtHtml, 'utf8');
    stats.builtPages += 1;
  }
}

async function writeLegacyRouteRedirects() {
  for (const route of LEGACY_ROUTE_REDIRECTS) {
    const targetOutputPath = path.join(OUTPUT_DIR, route.to);
    await readFile(targetOutputPath, 'utf8');

    const legacyOutputPath = path.join(OUTPUT_DIR, route.from);
    const targetHref = path.posix.relative(
      path.posix.dirname(route.from),
      route.to
    );
    const targetLiteral = JSON.stringify(targetHref);

    const redirectHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex, nofollow">
  <link rel="canonical" href="${targetHref}">
  <title>Page moved | Luxraj Blog</title>
  <script>
    const destination = new URL(${targetLiteral}, window.location.href);
    destination.search = window.location.search;
    destination.hash = window.location.hash;
    window.location.replace(destination.href);
  </script>
</head>
<body>
  <p>This page has moved. <a href="${targetHref}">Continue to the unsubscribe page</a>.</p>
</body>
</html>
`;

    await mkdir(path.dirname(legacyOutputPath), { recursive: true });
    await writeFile(legacyOutputPath, redirectHtml, 'utf8');
  }
}

async function main() {
  await readFile(path.join(SITE_DIR, 'index.html'), 'utf8');

  const partialContents = {};
  for (const [name, partialPath] of Object.entries(PARTIALS)) {
    partialContents[name] = await readFile(partialPath, 'utf8');
  }

  const categoryConfig = JSON.parse(await readFile(path.join(SITE_DIR, 'settings', 'category-settings.json'), 'utf8'));
  await assertCategoryLandingPages(categoryConfig, async target => {
    try {
      const source = path.join(SITE_DIR, target);
      return (await stat(source)).isFile() && (await readFile(source, 'utf8')).trim().length > 0;
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
      throw error;
    }
  });
  partialContents['MAIN-HEADER'] = injectCategoryNavigation(partialContents['MAIN-HEADER'], categoryConfig);

  const newsletterPopupHtml = await readFile(NEWSLETTER_POPUP_PARTIAL, 'utf8');
  partialContents.SEARCH_DIALOG = await readFile(SEARCH_DIALOG_PARTIAL, 'utf8');
  partialContents.THEME_INIT = await readFile(THEME_INIT_PARTIAL, 'utf8');

  const stats = {
    builtPages: 0,
    emptyPlaceholders: 0,
    standalonePages: 0,
    seoMarkersInjected: 0
  };

  // Update actual source HTML first; the normal builder then assembles those
  // same files into _site so source and deployed metadata stay aligned.
  await injectSourceMetadataIntoSource(stats);

  await rm(OUTPUT_DIR, { recursive: true, force: true });
  await mkdir(OUTPUT_DIR, { recursive: true });

  // Publish the newsletter markup as a shared resource. Pages retain only a
  // lightweight trigger target; the full markup is fetched after a visitor clicks.
  const newsletterAssetPath = path.join(
    OUTPUT_DIR,
    'assets',
    'components',
    'newsletter-popup.html'
  );
  await mkdir(path.dirname(newsletterAssetPath), { recursive: true });
  await writeFile(newsletterAssetPath, newsletterPopupHtml, 'utf8');

  await walkAndBuild(SITE_DIR, '', partialContents, stats);
  await writeLegacyRouteRedirects();
  await writeFile(path.join(OUTPUT_DIR, '.nojekyll'), '', 'utf8');

  console.log(
    'Injected SEO eligibility markers into ' + stats.seoMarkersInjected +
    ' source HTML files. Built _site/: assembled and verified shared components on ' +
    stats.builtPages + ' populated HTML pages; copied ' +
    stats.standalonePages + ' standalone HTML pages; left ' +
    stats.emptyPlaceholders + ' empty HTML placeholders unchanged.'
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
