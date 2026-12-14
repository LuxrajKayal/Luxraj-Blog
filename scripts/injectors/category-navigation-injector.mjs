/**
 * Generic two-level category navigation. Only the header navigation is
 * controlled by this catalog; it never creates, moves or deletes site files.
 */
const MARKER = '<!-- INJECT:CATEGORY-NAVIGATION -->';
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);
const hrefFor = value => '{{ROOT}}' + value.split('/').map(encodeURIComponent).join('/');
const fail = message => { throw new Error('category-settings.json: ' + message); };

export function validateCategoryNavigation(config) {
  if (!config || !Array.isArray(config.categories)) fail('categories must be an array');
  const ids = new Set(), destinations = new Set();
  function entry(item, label, parent) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) fail(label + ' must be an object');
    if (typeof item.id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(item.id)) fail(label + ' has an invalid ID');
    if (ids.has(item.id)) fail('duplicate navigation ID ' + item.id);
    ids.add(item.id);
    if (typeof item.name !== 'string' || !item.name.trim() || /[\u0000-\u001f\u007f]/.test(item.name)) fail(item.id + ' has an invalid name');
    if (typeof item.enabled !== 'boolean') fail(item.id + ' enabled must be boolean');
    const target = item.landingPage;
    if (typeof target !== 'string' || !/\.html?$/i.test(target) ||
        /[\\:#?%{}<>"'\u0000-\u001f\u007f]/.test(target) ||
        target.split('/').some(part => !part || part === '.' || part === '..' || part !== part.trim()) ||
        target.startsWith('partials/') || target.startsWith('site/')) {
      fail(item.id + ' requires a site-relative published HTML landingPage');
    }
    destinations.add(target);
    if (parent) {
      if (!Array.isArray(item.subcategories)) fail(item.id + ' subcategories must be an array');
      item.subcategories.forEach((child, i) => entry(child, item.id + '.subcategories[' + i + ']', false));
    } else if ('subcategories' in item) {
      fail(item.id + ' exceeds the supported two-level navigation hierarchy');
    }
  }
  config.categories.forEach((item, i) => entry(item, 'categories[' + i + ']', true));
  return [...destinations];
}

export async function assertCategoryLandingPages(config, isPublishedFile) {
  for (const target of validateCategoryNavigation(config)) {
    if (!(await isPublishedFile(target))) fail('landing page does not exist or is not published: ' + target);
  }
}

const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function renderCategoryNavigation(config) {
  validateCategoryNavigation(config);
  return config.categories.filter(group => group.enabled).map(group => {
    const id = escapeHtml(group.id), name = escapeHtml(group.name);
    const children = group.subcategories.filter(child => child.enabled);
    const link = '<a class="nav-link" href="' + escapeHtml(hrefFor(group.landingPage)) + '" data-nav-parent="' + id + '" aria-label="' + name + '">' + name + '</a>';
    if (!children.length) return '<div class="nav-item" data-nav-group="' + id + '">' + link + '</div>';
    const menuId = 'dropdown-' + id;
    const button = '<button class="nav-dropdown-toggle" type="button" data-dropdown-toggle aria-expanded="false" aria-controls="' + menuId + '" aria-label="Open ' + name + ' categories" title="Open ' + name + ' categories">' + CHEVRON + '</button>';
    const menu = '<ul class="nav-dropdown" id="' + menuId + '" aria-label="' + name + ' categories" hidden>' + children.map(child =>
      '<li><a href="' + escapeHtml(hrefFor(child.landingPage)) + '" data-nav-category="' + escapeHtml(child.id) + '">' + escapeHtml(child.name) + '</a></li>'
    ).join('\n') + '</ul>';
    return '<div class="nav-item" data-nav-group="' + id + '">' + link + button + menu + '</div>';
  }).join('\n');
}

export function injectCategoryNavigation(header, config) {
  if (header.split(MARKER).length !== 2) fail('main header must contain exactly one navigation injection marker');
  return header.replace(MARKER, () => renderCategoryNavigation(config));
}
