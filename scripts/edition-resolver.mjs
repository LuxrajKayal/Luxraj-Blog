import path from 'node:path';
import {statSync} from 'node:fs';
const usableFile = p=>{try{const s=statSync(p);return s.isFile()&&s.size>0;}catch{return false;}};
const escape = s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
import {readFile} from 'node:fs/promises';

export async function loadEditions(configFile) {
  const config=JSON.parse(await readFile(configFile,'utf8'));
  const entries=Object.entries(config.editions || {});
  const directories=new Set(), prefixes=new Set();
  for(const [id,e] of entries){
    if(!/^[a-z]{2,3}(?:-[a-z0-9]+)*$/.test(id) || typeof e.directory!=='string' ||
       (e.directory && !/^[a-z][a-z0-9-]*$/.test(e.directory)) || directories.has(e.directory) ||
       !['ltr','rtl'].includes(e.direction) || !/^[A-Z][A-Z0-9_]*$/.test(e.idPrefix) ||
       typeof e.label!=='string') throw Error('Invalid edition configuration: '+id);
    if(['assets','partials','settings','pages','authors','pioneers','categories'].includes(e.directory)) throw Error('Reserved edition directory: '+e.directory);
    if(prefixes.has(e.idPrefix)) throw Error('Duplicate edition ID prefix: '+e.idPrefix);
    directories.add(e.directory); prefixes.add(e.idPrefix);
  }
  if(config.editions?.[config.defaultEdition]?.directory !== '') throw Error('Default edition must occupy the website root');
  return config;
}
export function editionFor(relativeFile,config){
  const first=relativeFile.split('/')[0];
  const match=Object.entries(config.editions).find(([,e])=>e.directory && e.directory===first);
  const [id,edition]=match || [config.defaultEdition,config.editions[config.defaultEdition]];
  return {id,...edition};
}
const prefix=(from,to)=>{const relative=path.posix.relative(from,to);return relative ? relative+'/' : '';};
export function rootsFor(file,edition){
  const from=path.posix.dirname(file);
  return {shared:prefix(from,'.'),edition:prefix(from,edition.directory||'.')};
}
export function isEditionPartialDirectory(relative,config){
  return Object.values(config.editions).some(e=>relative===(e.directory?e.directory+'/':'')+'partials');
}
export function renderEditionFragment(fragment,file,edition,siteDir,legacyRoot,config){
  const roots=rootsFor(file,edition);
  const relativePage=edition.directory?file.slice(edition.directory.length+1):file;
  const switcher=()=>{
    const options=Object.entries(config.editions).flatMap(([id,e])=>{
      const base=e.directory?e.directory+'/':'';
      if(!usableFile(path.join(siteDir,base,'index.html'))) return [];
      const target=usableFile(path.join(siteDir,base,relativePage))?relativePage:'index.html';
      const href=roots.shared+base+target;
      const current=id===edition.id;
      return ['<li><a href="'+escape(href)+'" lang="'+escape(id)+'" hreflang="'+escape(id)+'" dir="'+escape(e.direction)+'"'+(current?' aria-current="page"':'')+'><span>'+escape(e.label)+'</span>'+(current?'<span class="edition-switch__check" aria-hidden="true">✓</span>':'')+'</a></li>'];
    });
    if(!options.length) return '';
    const label=escape(edition.label);
    const accessibleLabel=escape((edition.switchLabel||'Language')+': '+edition.label);
    const globe='<svg class="edition-switch__globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
    const chevron='<svg class="edition-switch__chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<details class="edition-switch"><summary aria-label="'+accessibleLabel+'">'+globe+'<span lang="'+escape(edition.id)+'" dir="'+escape(edition.direction)+'">'+label+'</span>'+chevron+'</summary><ul class="edition-switch__menu">'+options.join('')+'</ul></details>';
  };
  return fragment.replaceAll('{{EDITION_SWITCH}}',switcher()).replaceAll('{{SHARED_ROOT}}',roots.shared).replaceAll('{{EDITION_ROOT}}',roots.edition)
    .replace(/\{\{PAGE:([a-zA-Z0-9_@.\/-]+)\}\}/g,(_,target)=>{
      if(target.split('/').some(x=>!x||x==='.'||x==='..') || !target.endsWith('.html')) throw Error('Invalid edition page target: '+target);
      const local=path.join(siteDir,edition.directory,target);
      if(edition.directory && usableFile(local)) return roots.edition+target;
      return roots.shared+target;
    }).replaceAll('{{ROOT}}',legacyRoot);
}
