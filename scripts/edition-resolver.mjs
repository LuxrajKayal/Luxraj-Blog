import path from 'node:path';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';

export async function loadEditions(configFile) {
  const config=JSON.parse(await readFile(configFile,'utf8'));
  const entries=Object.entries(config.editions || {});
  const directories=new Set();
  for(const [id,e] of entries){
    if(!/^[a-z]{2,3}(?:-[a-z0-9]+)*$/.test(id) || typeof e.directory!=='string' ||
       (e.directory && !/^[a-z][a-z0-9-]*$/.test(e.directory)) || directories.has(e.directory) ||
       !['ltr','rtl'].includes(e.direction) || !/^[A-Z][A-Z0-9_]*$/.test(e.idPrefix) ||
       typeof e.label!=='string') throw Error('Invalid edition configuration: '+id);
    if(['assets','partials','settings','pages','authors','pioneers','categories'].includes(e.directory)) throw Error('Reserved edition directory: '+e.directory);
    directories.add(e.directory);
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
export function renderEditionFragment(fragment,file,edition,siteDir,legacyRoot){
  const roots=rootsFor(file,edition);
  return fragment.replaceAll('{{SHARED_ROOT}}',roots.shared).replaceAll('{{EDITION_ROOT}}',roots.edition)
    .replace(/\{\{PAGE:([a-zA-Z0-9_@.\/-]+)\}\}/g,(_,target)=>{
      if(target.split('/').some(x=>!x||x==='.'||x==='..') || !target.endsWith('.html')) throw Error('Invalid edition page target: '+target);
      const local=path.join(siteDir,edition.directory,target);
      if(edition.directory && existsSync(local)) return roots.edition+target;
      return roots.shared+target;
    }).replaceAll('{{ROOT}}',legacyRoot);
}
