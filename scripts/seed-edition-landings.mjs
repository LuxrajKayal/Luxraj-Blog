#!/usr/bin/env node
// One-time, non-overwriting source authoring tool, not a runtime translation engine.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const site=path.join(root,'site');
const config=JSON.parse(await fs.readFile(path.join(root,'scripts/config/site-editions.json'),'utf8'));
const enRoot=config.defaultEdition;
const labels={
 ar:{home:'الرئيسية',explore:'استكشف لوكسراج',topics:'الموضوعات',story:'مقالات باللغة الإنجليزية',note:'هذه الصفحة التعريفية مترجمة، لكن المقالات الأصلية أدناه لا تزال بالإنجليزية. ستُضاف ترجماتها بعد المراجعة التحريرية.',view:'عرض الصفحة الأصلية باللغة الإنجليزية',intro:t=>'استكشف '+t+' في مدونة لوكسراج، وتصفح الموضوعات والمقالات والأدلة التقنية ذات الصلة.'},
 es:{home:'Inicio',explore:'EXPLORA LUXRAJ',topics:'Temas',story:'Artículos en inglés',note:'Esta página de navegación está localizada, pero los artículos originales que aparecen a continuación siguen en inglés. Sus traducciones se incorporarán después de la revisión editorial.',view:'Ver la página original en inglés',intro:t=>'Explora '+t+' en Luxraj Blog y consulta temas, artículos y guías técnicas relacionados.'}
};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const rel=(from,to)=>path.posix.relative(path.posix.dirname(from),to);
const exists=async p=>{try{const s=await fs.stat(p);return s.isFile()&&s.size>0;}catch{return false;}};
const navEntries=markup=>Array.from(markup.matchAll(/<a\b([^>]*\bhref="\{\{PAGE:(categories\/[^"]+\.html)\}\}"[^>]*)>([^<]+)<\/a>/g)).map(m=>({file:m[2],title:m[3],group:m[1].match(/data-nav-parent="([^"]+)"/)?.[1]||m[1].match(/data-nav-category="([^"]+)"/)?.[1],parent:m[1].includes('data-nav-parent=')}));
let written=0;
for(const [lang,edition] of Object.entries(config.editions)){
 if(!edition.directory||!labels[lang])continue;
 const l=labels[lang],dir=edition.directory;
 const nav=navEntries(await fs.readFile(path.join(site,dir,'partials/main-header.html'),'utf8'));
 if(!nav.length)throw Error('Localized navigation empty: '+lang);
 for(const entry of nav){
  const src=path.join(site,entry.file),dest=path.join(site,dir,entry.file);
  if(await exists(dest))continue;
  if(!await exists(src))throw Error('Missing English category '+entry.file);
  const source=await fs.readFile(src,'utf8'),target=dir+'/'+entry.file;
  const pgroup=entry.file.split('/')[1];
  const parent=nav.find(x=>x.parent&&x.file.split('/')[1]===pgroup);
  if(!parent)throw Error('Missing parent '+entry.file);
  const chips=nav.filter(x=>!x.parent&&x.file.split('/')[1]===pgroup);
  const shared=rel(target,'assets')+'/';
  const editionRoot=rel(target,dir)+'/';
  const original=rel(target,entry.file);
  let head=source.slice(0,source.indexOf('</head>')+7);
  if(!head.endsWith('</head>'))throw Error('Invalid source head '+entry.file);
  head=head.replace('lang="en"','lang="'+lang+'"').replace('dir="ltr"','dir="'+edition.direction+'"')
    .replace(/<meta name="luxraj:page-id"[^>]*>/,'')
    .replace(/<title>[\s\S]*?<\/title>/,'<title>'+entry.title+' | Luxraj</title>')
    .replace(/(<meta name="description" content=")[^"]*(")/,'$1'+esc(l.intro(entry.title))+'$2')
    .replace(/(href|src)="(?:\.\.\/)+assets\//g,(_,a)=>a+'="'+shared)
    .replace('</head>','<link rel="stylesheet" href="'+shared+'css/editions.css">'+(edition.direction==='rtl'?'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700;800&display=swap">':'')+'<meta name="robots" content="noindex, follow"></head>');
  const body=source.match(/<body\b[^>]*>/)?.[0];
  if(!body)throw Error('Missing body '+entry.file);
  const bodyTag=body.replace(/data-site-root="[^"]*"/,'data-site-root="'+rel(target,'.')+'/" data-edition-root="'+editionRoot+'"');
  const breadcrumb='<nav class="breadcrumbs" aria-label="'+esc(l.topics)+'"><a href="'+rel(target,dir+'/index.html')+'">'+l.home+'</a><span aria-hidden="true">/</span>'+(entry.parent?'':'<a href="'+rel(target,dir+'/'+parent.file)+'">'+parent.title+'</a><span aria-hidden="true">/</span>')+'<span aria-current="page">'+entry.title+'</span></nav>';
  const topicNav='<nav class="topic-chip-row" aria-label="'+esc(l.topics)+'">'+chips.map(x=>'<a class="topic-chip'+(x.file===entry.file?' topic-chip--current':'')+'" href="'+rel(target,dir+'/'+x.file)+'"'+(x.file===entry.file?' aria-current="page"':'')+'>'+x.title+'</a>').join('\n')+'</nav>';
  const cards=Array.from(source.matchAll(/<article\b[^>]*class="[^"]*\bstory-card\b[^"]*"[^>]*>[\s\S]*?<\/article>/g)).map(m=>m[0].replace('<article ','<article lang="en" dir="ltr" ').replace(/\b(href|src)="([^"]+)"/g,(a,k,url)=>{if(/^(?:[a-z]+:|\/|#)/i.test(url))return a;return k+'="'+rel(target,path.posix.normalize(path.posix.join(path.posix.dirname(entry.file),url)))+'"'+(k==='href'?' hreflang="en"':'');}));
  const html=head+bodyTag+'\n<!-- SHARED:TOPBAR --><!-- SHARED:MAIN-HEADER -->\n<main class="page-shell section-page">\n'+breadcrumb+'\n<header class="section-heading"><p class="eyebrow">'+l.explore+'</p><h1>'+entry.title+'</h1><p>'+esc(l.intro(entry.title))+'</p></header>\n'+topicNav+'\n<p class="development-note">'+esc(l.note)+' <a href="'+original+'" hreflang="en">'+l.view+'</a></p>\n'+(cards.length?'<section class="section-story-section"><div class="section-story-section__head"><h2>'+l.story+'</h2></div><div class="story-grid" data-section-grid>'+cards.join('\n')+'</div></section>':'')+'\n</main>\n<!-- SHARED:FOOTER -->\n<script type="module" src="'+shared+'js/main.js"></script></body></html>\n';
  await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,html,'utf8');written++;
 }
 console.log(lang+': '+nav.length+' localized category routes');
}
console.log('New source landing pages: '+written);
