import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';
import { validateCategoryNavigation, assertCategoryLandingPages, renderCategoryNavigation, injectCategoryNavigation } from './injectors/category-navigation-injector.mjs';

const root = new URL('../site/', import.meta.url);
const config = JSON.parse(await readFile(new URL('settings/category-settings.json', root), 'utf8'));
const header = await readFile(new URL('partials/main-header.html', root), 'utf8');
const copy = () => structuredClone(config);
const group = (id, name = id, children = []) => ({id,name,enabled:true,landingPage:'index.html',subcategories:children});
const child = id => ({id,name:id,enabled:true,landingPage:'index.html'});
const render = value => renderCategoryNavigation(value);

test('configured landing pages exist and are populated', async () => {
  await assertCategoryLandingPages(config, async target => {
    const file = new URL(target, root);
    return (await stat(file)).isFile() && (await readFile(file,'utf8')).trim().length > 0;
  });
});

test('initial migration preserves inventory and IDs', () => {
  // Initial baseline must not become a permanent limit on future settings.
  const initial = {categories:[group('tech','Tech News',[child('tech-ai')]),group('engineering','Engineering')]};
  const html = render(initial);
  assert.match(html,/data-nav-group="tech"/);
  assert.match(html,/data-nav-category="tech-ai"/);
  assert.match(html,/aria-controls="dropdown-tech"/);
  assert.ok(!html.includes('dropdown-engineering'));
});

test('header expansion preserves shell and root tokens', () => {
  const html = injectCategoryNavigation(header,config);
  assert.ok(!html.includes('<!-- INJECT:CATEGORY-NAVIGATION -->'));
  assert.match(html,/data-mobile-nav-toggle/);
  assert.match(html,/data-search-open="general"/);
  assert.match(html,/data-theme-toggle/);
  assert.match(html,/data-nav-scroll="left"[^>]*hidden disabled/);
  assert.match(html,/data-nav-scroll="right"[^>]*hidden disabled/);
  for(const target of validateCategoryNavigation(config)) assert.ok(target.endsWith('.html')||target.endsWith('.htm'));
  assert.match(html.replaceAll('{{ROOT}}','../../../../'),/href="\.\.\/\.\.\/\.\.\/\.\.\/index\.html"/);
});

test('arbitrary main and child entries; same destination allowed', () => {
  const c={categories:Array.from({length:30},(_,i)=>group('test'+i,'Category '+i,[child('sub'+i)]))};
  c.categories[0].subcategories.push(child('extra'));
  const html=render(c);
  assert.equal([...html.matchAll(/data-nav-group=/g)].length,30);
  assert.equal([...html.matchAll(/data-nav-category=/g)].length,31);
});

test('hide, remove, rename, reorder and childless category', () => {
  const c={categories:[group('a','A',[child('aa')]),group('b','B',[child('bb')]),group('c')]};
  c.categories[0].subcategories[0].enabled=false;
  c.categories[1].enabled=false;
  c.categories[0].name='A & B < C';
  c.categories.reverse();
  const html=render(c);
  assert.ok(html.indexOf('data-nav-group="c"')<html.indexOf('data-nav-group="a"'));
  assert.ok(html.includes('A &amp; B &lt; C'));
  assert.ok(!html.includes('data-nav-group="b"'));
  assert.ok(!html.includes('data-nav-category="aa"'));
  assert.ok(!html.includes('data-dropdown-toggle'));
  c.categories.pop();
  assert.ok(!render(c).includes('data-nav-group="a"'));
  assert.equal(render({categories:[]}), '');
});

test('reject malformed IDs, unsafe paths, invalid schema and duplicate IDs', () => {
  for (const target of ['../index.html','/index.html','https://example.com/x.html','a/%2e%2e/x.html','partials/main-header.html','a//b.html','a\\b.html','a.html?x=1','site/index.html']) {
    const c={categories:[{...group('a'),landingPage:target}]};
    assert.throws(()=>render(c),/category-settings.json/);
  }
  assert.throws(()=>render({categories:[group('a'),group('a')]}),/duplicate/);
  assert.throws(()=>render({categories:[group('a','A',[child('a')])]}),/duplicate/);
  assert.throws(()=>render({categories:[{...group('a'),enabled:'false'}]}),/boolean/);
  assert.throws(()=>render({categories:[group('invalid id')]}),/invalid ID/);
  assert.throws(()=>injectCategoryNavigation('no marker',config),/exactly one/);
});

test('reject missing destinations before assembly', async () => {
  await assert.rejects(assertCategoryLandingPages({categories:[group('a')]}, async()=>false),/landing page does not exist/);
});


// Test the existing browser module against controlled geometry. These are
// logic checks, not substitutes for rendering or actual browser interaction.
const navigationSource = await readFile(new URL('assets/js/navigation.js', root), 'utf8');

test('desktop scroll controls are conditional and never present on mobile', () => {
  let desktop=true,fullWidth=700,listWidth=650,scroll=0,frames=[],listeners={};
  const left={hidden:true,disabled:true,addEventListener:(n,cb)=>listeners['left'+n]=cb};
  const right={hidden:true,disabled:true,addEventListener:(n,cb)=>listeners['right'+n]=cb};
  const port={
    get clientWidth(){return fullWidth-(left.hidden?0:36)},
    get scrollLeft(){return scroll},set scrollLeft(v){scroll=v},
    getBoundingClientRect(){return {left:100,right:100+this.clientWidth}},
    querySelector:()=>list,addEventListener:(n,cb)=>listeners[n]=cb,
    scrollBy:({left:x})=>{scroll=Math.max(0,Math.min(listWidth-port.clientWidth,scroll+x))}
  };
  const list={
    get scrollWidth(){return Math.max(listWidth,port.clientWidth)},
    getBoundingClientRect(){return {left:100-scroll,right:100-scroll+this.scrollWidth}}
  };
  const nav={
    get clientWidth(){return fullWidth},
    querySelector:s=>s.includes('scrollport')?port:s.includes('"left"')?left:s.includes('"right"')?right:null,
    querySelectorAll:()=>[],classList:{contains:()=>false},style:{setProperty:()=>{}}
  };
  const win={
    matchMedia:q=>({get matches(){return q.includes('width')?desktop:false},addEventListener:()=>{}}),
    addEventListener:()=>{},innerHeight:800
  };
  const doc={documentElement:{clientWidth:1200}};
  const runtime=Function('window','document','requestAnimationFrame','ResizeObserver','getComputedStyle',
    navigationSource.replace('export function initNavigation','function initNavigation')+
    '\nreturn {initNavigationOverflow,positionDesktopMenu};'
  )(win,doc,cb=>{frames.push(cb);return frames.length},undefined,()=>({direction:'ltr'}));
  const refresh=runtime.initNavigationOverflow(nav);
  function flush(){while(frames.length){const f=frames;frames=[];for(const cb of f)cb()}}
  assert.ok(left.hidden&&right.hidden&&left.disabled&&right.disabled);
  listWidth=1200;refresh();flush();
  assert.ok(!left.hidden&&!right.hidden&&left.disabled&&!right.disabled);
  listeners.rightclick();flush();
  assert.ok(scroll>0&&!left.disabled);
  listeners.rightclick();flush();
  assert.ok(right.disabled&&scroll===listWidth-port.clientWidth);
  listeners.leftclick();flush();
  assert.ok(!right.disabled&&scroll<listWidth-port.clientWidth);
  fullWidth=1400;refresh();flush();
  assert.ok(left.hidden&&right.hidden&&scroll===0);
  fullWidth=700;desktop=false;refresh();flush();
  assert.ok(left.hidden&&right.hidden&&left.disabled&&right.disabled);

  desktop=true;const css={};
  const menu={hidden:false,style:{setProperty:(k,v)=>css[k]=v},getBoundingClientRect:()=>({width:250,height:300})};
  const item={querySelector:()=>menu,getBoundingClientRect:()=>({left:660,right:760,top:5,bottom:72})};
  runtime.positionDesktopMenu(item,port);
  assert.equal(css['--nav-menu-left'],'660px');
  assert.equal(css['--nav-menu-top'],'71px');
  runtime.positionDesktopMenu({...item,getBoundingClientRect:()=>({left:1040,right:1170,top:0,bottom:72})},
    {getBoundingClientRect:()=>({left:0,right:1200})});
  assert.ok(parseFloat(css['--nav-menu-left'])+250<=1192);
});
