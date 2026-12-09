// Branch-only publishing experiment. No dependencies; generated output only.
import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const posix = path.posix;
const policy = Object.freeze({ lead: 5, shelf: 4, pageSize: 12, minAdCards: 8, minAdWords: 900, adMode: 'off' });
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const plain = s => String(s ?? '').replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,' ').replace(/&(?:amp|quot|apos|lt|gt|nbsp|#39|#8217);/g,m=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&nbsp;':' ','&#39;':"'",'&#8217;':'’'}[m])).replace(/\s+/g,' ').trim();
const attr = (tag,key) => tag?.match(new RegExp('\\b'+key+'\\s*=\\s*(["\\\'])(.*?)\\1','i'))?.[2] ?? '';
const valid = v => Boolean(v && !/\{\{|\}\}|^\s*place your/i.test(v));
const title = html => plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
const meta = (html,key) => [...html.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0]).find(t=>attr(t,'name')===key||attr(t,'property')===key);
const valMeta = (html,key) => plain(attr(meta(html,key),'content'));
const safeDate = v => /^\d{4}-\d{2}-\d{2}/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v.slice(0,10) ? v.slice(0,10) : '';
const rel = (from,to) => posix.relative(posix.dirname(from),to)||posix.basename(to);
const dateSort = (a,b) => b.date.localeCompare(a.date)||a.route.localeCompare(b.route);
const same = (a,b) => a.category===b.category && a.topic===b.topic;
const topicKey = a => a.category+'/'+a.topic;

async function walk(dir, root=dir) {
  const out=[];
  for(const ent of await readdir(dir,{withFileTypes:true})) {
    const full=path.join(dir,ent.name);
    if(ent.isDirectory()) out.push(...await walk(full,root));
    else if(ent.isFile() && ent.name.endsWith('.html')) out.push(path.relative(root,full).split(path.sep).join('/'));
  }
  return out.sort();
}
function articleRecord(route, html) {
  const match=route.match(/^categories\/([^/]+)\/([^/]+)\/articles\/[^/]+\.html$/);
  if(!match) return null;
  const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||'';
  const h=title(main);
  const body=main.match(/<div\b[^>]*class=["'][^"']*\barticle-body\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:article|main)>/i)?.[1] || main;
  const visible=plain(body);
  if(!valid(h)||!valid(visible)||visible.split(/\s+/).length<45) return {route,rejected:'unfinished or insufficient article content'};
  const desc=plain(main.match(/<p\b[^>]*class=["'][^"']*\barticle-introduction\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/i)?.[1])||valMeta(html,'description');
  const dates=main.match(/data-published-date=["']([^"']+)["']/i)?.[1]||valMeta(html,'article:published_time')||main.match(/<time\b[^>]*datetime=["']([^"']+)["']/i)?.[1]||'';
  const fig=main.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/i)?.[0]||'';
  const img=fig.match(/<img\b[^>]*>/i)?.[0];
  let image=attr(img,'src');
  if(!valid(image)||!/^https:\/\//i.test(image)) {
    if(valid(image)&&!/^([a-z]+:|\/\/|\/)/i.test(image)) {
      image=posix.normalize(posix.join(posix.dirname(route),image));
      if(image.startsWith('../')) image='';
    } else image='';
  }
  return {route,category:match[1],topic:match[2],title:h,description:valid(desc)?desc:'',date:safeDate(dates),image,alt:plain(attr(img,'alt')),words:visible.split(/\s+/).length,adEligible:/<html\b[^>]*\bdata-cms-ad=["']true["']/i.test(html)};
}
function landingRecord(route, html) {
  const m=route.match(/^categories\/([^/]+)\/(?:([^/]+)\/)?[^/]+-index\.html$/);
  if(!m||!valid(title(html))) return null;
  return {route,category:m[1],topic:m[2]||'',title:title(html)};
}
export function diversify(records,n,used=new Set(),group=a=>a.category) {
  const remaining=records.filter(a=>!used.has(a.route)).sort(dateSort), out=[], count=new Map();
  while(remaining.length&&out.length<n) {
    let best=0;
    for(let i=1;i<remaining.length;i++) if((count.get(group(remaining[i]))||0)<(count.get(group(remaining[best]))||0))best=i;
    const a=remaining.splice(best,1)[0]; if(used.has(a.route)) continue;
    out.push(a); used.add(a.route); count.set(group(a),(count.get(group(a))||0)+1);
  }
  return out;
}
export function adPlan({kind,cards=0,words=0,eligible=false},p=policy) {
  if(!eligible) return [];
  if(kind==='article') return words>=p.minAdWords?[{position:'rail',format:'rectangle'}]:[];
  if(!['home','category','topic'].includes(kind)||cards<p.minAdCards)return [];
  return [{position:'after-content',format:'responsive'}];
}
const imageHref=(a,from)=>/^https:\/\//i.test(a.image)?a.image:rel(from,a.image);
const link=(from,to,label)=>'<a href="'+esc(rel(from,to))+'">'+esc(label)+'</a>';
function card(a,from,labels,lead=false) {
  const label=labels.get(topicKey(a))||a.topic.replace(/-/g,' ');
  return '<article class="dx-card'+(lead?' dx-lead':'')+'">'+(a.image?'<div class="dx-media"><img src="'+esc(imageHref(a,from))+'" alt="'+esc(a.alt)+'" width="640" height="360" loading="'+(lead?'eager':'lazy')+'" decoding="async"'+(lead?' fetchpriority="high"':'')+'></div>':'<div class="dx-noimage" aria-hidden="true"><span>'+esc(label)+'</span></div>')+'<div class="dx-card-body"><p class="dx-kicker">'+esc(label)+'</p><h3>'+link(from,a.route,a.title)+'</h3>'+(a.description?'<p class="dx-desc">'+esc(a.description)+'</p>':'')+(a.date?'<time datetime="'+esc(a.date)+'">'+esc(a.date)+'</time>':'')+'</div></article>';
}
function section(name,items,from,labels,{lead=false,more=null}={}) {
  if(!items.length)return '';
  return '<section class="dx-section"><div class="dx-heading"><h2>'+esc(name)+'</h2>'+(more?link(from,more,'Explore all →'):'')+'</div><div class="dx-grid'+(lead?' dx-feature':'')+'">'+items.map((a,i)=>card(a,from,labels,lead&&i===0)).join('')+'</div></section>';
}
function slots(plan) {
  // Deliberately no network, provider SDK, targeting, clicks, or actual ads.
  // Visible only when the visitor explicitly enables the local mock preview.
  return plan.map(s=>'<div class="dx-ad" data-dx-ad="'+esc(s.position)+'" hidden aria-hidden="true">Advertisement simulation · '+esc(s.format)+'</div>').join('');
}
function activateMock(html) {
  if(!html.includes('data-dx-ad=')||html.includes('data-dx-mock-script'))return html;
  return html.replace(/<\/body>/i,'<script data-dx-mock-script>if(new URLSearchParams(location.search).get("dx-ads")==="1"){document.querySelectorAll("[data-dx-ad]").forEach(el=>{el.hidden=false;el.removeAttribute("aria-hidden")})}</script></body>');
}
function append(html,from,body) {
  if(!body||html.includes('data-dx-generated'))return html;
  return html.replace(/<\/head>/i,'<link rel="stylesheet" href="'+esc(rel(from,'assets/css/deffred.generated.css'))+'"></head>').replace(/<\/main>/i,'<div class="dx" data-dx-generated>'+body+'</div></main>');
}
const css=String.raw`
.dx{--dx-line:var(--color-border,#777);--dx-bg:var(--color-surface,#222);--dx-accent:var(--color-link,#c33);margin:2.5rem 0;font-family:var(--font-ui,system-ui);color:var(--color-text-primary,inherit);min-width:0}
.dx *{box-sizing:border-box}.dx-section{margin:2.4rem 0}.dx-heading{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;border-top:2px solid var(--dx-accent);padding-top:.9rem;margin-bottom:1rem}.dx-heading h2{font:800 clamp(1.35rem,3vw,2rem)/1.2 var(--font-ui,system-ui);margin:0}.dx a{color:inherit}.dx-heading a,.dx-more{color:var(--dx-accent);font-weight:700}.dx-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem}.dx-feature{grid-template-columns:repeat(4,minmax(0,1fr))}.dx-feature .dx-lead{grid-column:span 2;grid-row:span 2}.dx-card{min-width:0;border:1px solid var(--dx-line);border-radius:.7rem;overflow:hidden;background:var(--dx-bg)}.dx-media,.dx-noimage{aspect-ratio:16/9;overflow:hidden;display:grid;place-items:center}.dx-media img{width:100%;height:100%;object-fit:cover}.dx-noimage{background:repeating-linear-gradient(135deg,transparent 0 12px,rgba(128,128,128,.13) 12px 13px);text-align:center;padding:1rem}.dx-noimage span{font-weight:800;text-transform:uppercase;letter-spacing:.1em;font-size:.8rem}.dx-card-body{padding:1rem}.dx-card h3{font:750 1.16rem/1.3 var(--font-ui,system-ui);margin:.4rem 0}.dx-lead h3{font-size:clamp(1.45rem,3vw,2.35rem)}.dx-card h3 a{text-decoration:none}.dx-card h3 a:hover{text-decoration:underline}.dx-kicker{color:var(--dx-accent);font-weight:750;font-size:.75rem;text-transform:uppercase;letter-spacing:.08em;margin:0}.dx-desc{font-size:.92rem;line-height:1.5;margin:.6rem 0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.dx time{font-size:.8rem;opacity:.75}.dx-directory{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.7rem}.dx-directory a{padding:.8rem;border:1px solid var(--dx-line);border-radius:.5rem;text-decoration:none;display:flex;justify-content:space-between;gap:.6rem}.dx-directory a:hover{border-color:var(--dx-accent)}.dx-ad{border:1px dashed var(--color-border,#777);background:var(--color-surface,#222);min-height:100px;display:grid;place-items:center;margin:1.5rem 0;padding:1rem;color:var(--color-text-secondary,inherit);text-align:center;font-size:.8rem}.dx-ad[data-dx-ad=rail]{min-height:250px}.dx-ad[hidden]{display:none!important}.dx-note{font-size:.85rem;opacity:.8}.dx a:focus-visible{outline:3px solid var(--dx-accent);outline-offset:3px}.dx-archive{display:flex;gap:.65rem;flex-wrap:wrap;align-items:center;margin-top:1rem}.dx-archive a{padding:.55rem;border:1px solid var(--dx-line);border-radius:.4rem}.dx-console{max-width:70rem;margin:auto;padding:2rem 1rem}.dx-console table{border-collapse:collapse;width:100%;font-size:.9rem}.dx-console td,.dx-console th{padding:.55rem;text-align:left;border-bottom:1px solid var(--dx-line);overflow-wrap:anywhere}.dx-console details{margin:1rem 0}.dx-demo-slot{border:1px dashed var(--dx-line);padding:1rem;min-height:90px;display:grid;place-items:center;background:var(--dx-bg);font-size:.85rem}.dx-console input{margin-right:.5rem}
@media(max-width:900px){.dx-grid,.dx-feature{grid-template-columns:repeat(2,minmax(0,1fr))}.dx-feature .dx-lead{grid-column:span 2;grid-row:auto}}
@media(max-width:500px){.dx-grid,.dx-feature{grid-template-columns:1fr}.dx-feature .dx-lead{grid-column:auto}.dx-heading{align-items:flex-start}.dx-card:not(.dx-lead){display:grid;grid-template-columns:36% 1fr}.dx-card:not(.dx-lead) .dx-media,.dx-card:not(.dx-lead) .dx-noimage{aspect-ratio:auto;min-height:100%;font-size:.65rem}.dx-card-body{padding:.75rem}.dx-desc{display:none}.dx-lead .dx-desc{display:block}}
`;
function shell(route,heading,body) {
 return '<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(heading)+' | Luxraj Deffred</title><link rel="stylesheet" href="'+esc(rel(route,'assets/css/tokens.css'))+'"><link rel="stylesheet" href="'+esc(rel(route,'assets/css/deffred.generated.css'))+'"><style>body{background:var(--color-page);color:var(--color-text-primary);font-family:var(--font-ui,system-ui)}</style></head><body><main class="dx dx-console"><p>'+link(route,'index.html','← Luxraj homepage')+'</p><h1>'+esc(heading)+'</h1>'+body+'</main></body></html>';
}
export async function runDeffred(output) {
  const routes=await walk(output);
  const candidates=routes.filter(r=>r==='index.html'||r.startsWith('categories/'));
  const pages=new Map(await Promise.all(candidates.map(async r=>[r,await readFile(path.join(output,r),'utf8')])));
  const records=[], rejected=[], landings=[];
  for(const [route,html] of pages) {
    const a=articleRecord(route,html);
    if(a) {if(a.rejected)rejected.push(a);else records.push(a);}
    const l=landingRecord(route,html); if(l)landings.push(l);
  }
  for(const a of records) if(a.image&&!/^https:\/\//i.test(a.image)) {
    try { if(!(await stat(path.join(output,a.image))).isFile())a.image=''; } catch {a.image='';}
  }
  const labels=new Map(landings.map(l=>[topicKey(l),l.title]));
  const categories=landings.filter(l=>!l.topic);
  const topics=landings.filter(l=>l.topic);
  const planned=[], generated=[];
  const write=async(route,html)=>{await mkdir(path.dirname(path.join(output,route)),{recursive:true});await writeFile(path.join(output,route),html);generated.push(route);};
  const directory=(items,from)=>'<div class="dx-directory">'+items.map(l=>'<a href="'+esc(rel(from,l.route))+'"><strong>'+esc(l.title)+'</strong><span>'+records.filter(a=>a.category===l.category&&(!l.topic||a.topic===l.topic)).length+'</span></a>').join('')+'</div>';
  const eligible=html=>/<html\b[^>]*\bdata-cms-ad=["']true["']/i.test(html);
  const archive=async(items,from,l)=>{
    const sorted=[...items].sort(dateSort);
    const pages=Math.ceil(sorted.length/policy.pageSize);
    if(pages<2)return '';
    const routeFor=i=>'deffred/archive/'+l.category+(l.topic?'-'+l.topic:'')+'-'+i+'.html';
    const nav=(at,fromRoute)=>'<nav class="dx-archive" aria-label="Archive pages">'+Array.from({length:pages},(_,i)=>i+1===at?'<span aria-current="page">'+(i+1)+'</span>':link(fromRoute,routeFor(i+1),String(i+1))).join('')+'</nav>';
    for(let i=1;i<=pages;i++){const route=routeFor(i);await write(route,shell(route,l.title+' archive · '+i,link(route,l.route,'Back to section')+section('All articles',sorted.slice((i-1)*policy.pageSize,i*policy.pageSize),route,labels)+nav(i,route)));}
    return '<p class="dx-more">'+link(from,routeFor(1),'Browse all '+sorted.length+' articles →')+'</p>';
  };
  // Existing home hero, pioneers, topic links and original article content stay intact.
  if(pages.has('index.html')){
    const from='index.html',used=new Set();
    const picks=diversify(records,policy.lead,used);
    let body='<p class="dx-kicker">Deffred experiment / automated edition</p>'+section('Across Luxraj',picks,from,labels,{lead:true})+'<section class="dx-section"><div class="dx-heading"><h2>Explore by category</h2></div>'+directory(categories,from)+'</section>';
    for(const cat of categories){const remaining=records.filter(a=>a.category===cat.category);body+=section(cat.title,diversify(remaining,policy.shelf,used,topicKey),from,labels,{more:cat.route});}
    const plan=adPlan({kind:'home',cards:used.size,eligible:eligible(pages.get(from))});planned.push({route:from,plan});
    body+=slots(plan)+'<p class="dx-note">'+link(from,'deffred/index.html','Open publishing diagnostics & ad simulator →')+'</p>';
    await write(from,activateMock(append(pages.get(from),from,body)));
  }
  for(const l of landings){
    const from=l.route, html=pages.get(from), used=new Set(), items=records.filter(a=>a.category===l.category&&(!l.topic||a.topic===l.topic));
    const children=topics.filter(t=>t.category===l.category);
    let body=section(l.topic?'Latest in '+l.title:'Selected from '+l.title,diversify(items,l.topic?policy.pageSize:policy.lead,used,topicKey),from,labels,{lead:true});
    if(!l.topic){
      body+='<section class="dx-section"><div class="dx-heading"><h2>Topic directory</h2></div>'+directory(children,from)+'</section>';
      for(const t of children)body+=section(t.title,diversify(items.filter(a=>same(a,t)),policy.shelf,used),from,labels,{more:t.route});
    } else {
      const siblings=children.filter(t=>t.topic!==l.topic);
      if(siblings.length)body+='<section class="dx-section"><div class="dx-heading"><h2>Explore related topics</h2></div>'+directory(siblings,from)+'</section>';
    }
    if(!items.length)body+='<p class="dx-note">No complete articles detected for automated population yet.</p>';
    body+=await archive(items,from,l);
    const plan=adPlan({kind:l.topic?'topic':'category',cards:used.size,eligible:eligible(html)});planned.push({route:from,plan});
    // Old listing retained as a no-data fallback; replace only when usable records exist.
    let base=html;
    if(items.length)base=base.replace(/<section\b[^>]*class=["'][^"']*\bsection-story-section\b[^"']*["'][^>]*>[\s\S]*?<\/section>/gi,'');
    await write(from,activateMock(append(base,from,body+slots(plan))));
  }
  for(const a of records){
    const html=pages.get(a.route),plan=adPlan({kind:'article',words:a.words,eligible:a.adEligible});planned.push({route:a.route,plan});
    const others=records.filter(b=>b.route!==a.route&&b.category===a.category).sort((x,y)=>Number(same(a,y))-Number(same(a,x))||dateSort(x,y)).slice(0,3);
    let built=others.length?append(html,a.route,section('Continue exploring',others,a.route,labels)):html;
    if(plan.length&&/<aside\b[^>]*class=["'][^"']*\barticle-sidebar-rail\b[^"']*["'][^>]*>\s*<\/aside>/i.test(built)){
      built=built.replace(/(<aside\b[^>]*class=["'][^"']*\barticle-sidebar-rail\b[^"']*["'][^>]*>)\s*<\/aside>/i,'$1'+slots(plan)+'</aside>');
      if(!built.includes('deffred.generated.css'))built=built.replace(/<\/head>/i,'<link rel="stylesheet" href="'+esc(rel(a.route,'assets/css/deffred.generated.css'))+'"></head>');
    }
    if(built!==html)await write(a.route,activateMock(built));
  }
  const summary={articles:records.length,rejected:rejected.length,categories:categories.length,topics:topics.length,missingDate:records.filter(a=>!a.date).length,missingImage:records.filter(a=>!a.image).length,eligibleSlots:planned.reduce((n,p)=>n+p.plan.length,0),adMode:'off',generatedPages:generated.length};
  const diagnostic='deffred/index.html';
  const consoleBody='<p>Experimental publishing diagnostics. All advertisements are simulations; no ad network is loaded. Append ?dx-ads=1 to an eligible page URL to see its reserved slot.</p><div class="dx-directory">'+Object.entries(summary).map(([k,v])=>'<div><strong>'+esc(v)+'</strong> · '+esc(k)+'</div>').join('')+'</div><h2>Section coverage</h2><div class="dx-directory">'+directory(categories,diagnostic)+'</div><h2>Ad placement simulator</h2><p>Toggle eligibility and page type to see the experimental rule. No real ads are requested.</p><form id="dx-ad-form"><label><input type="checkbox" id="dx-ad-eligible" checked>Eligible page</label><p><label>Page type <select id="dx-ad-kind"><option value="home">Homepage</option><option value="category">Category</option><option value="topic">Subcategory</option><option value="article">Article</option><option value="legal">Legal page</option></select></label></p><p><label>Cards / article words <input type="number" min="0" value="12" id="dx-ad-amount"></label></p></form><p id="dx-ad-result" role="status"></p><div id="dx-ad-preview" class="dx-demo-slot" hidden style="display:none">Advertisement · mock reserved space</div><script>const el=id=>document.getElementById(id);function update(){const k=el("dx-ad-kind").value,n=Number(el("dx-ad-amount").value),yes=el("dx-ad-eligible").checked&&(k==="article"?n>=900:["home","category","topic"].includes(k)&&n>=8);el("dx-ad-result").textContent=yes?(k==="article"?"One sidebar rectangle":"One responsive slot after content"):"No eligible placement";el("dx-ad-preview").style.display=yes?"grid":"none";el("dx-ad-preview").hidden=!yes;}el("dx-ad-form").addEventListener("input",update);el("dx-ad-form").addEventListener("submit",e=>e.preventDefault());update();</script><details><summary>Unfinished articles ('+rejected.length+')</summary><table><thead><tr><th>Page</th><th>Reason</th></tr></thead><tbody>'+rejected.map(a=>'<tr><td>'+link(diagnostic,a.route,a.route)+'</td><td>'+esc(a.rejected)+'</td></tr>').join('')+'</tbody></table></details><details><summary>Actual page placement decisions</summary><table><thead><tr><th>Page</th><th>Eligible slots</th></tr></thead><tbody>'+planned.map(a=>'<tr><td>'+link(diagnostic,a.route,a.route)+'</td><td>'+esc(a.plan.map(s=>s.position).join(', ')||'None')+'</td></tr>').join('')+'</tbody></table></details>';
  await write(diagnostic,shell(diagnostic,'Deffred publishing control room',consoleBody));
  await mkdir(path.join(output,'assets/css'),{recursive:true});
  await writeFile(path.join(output,'assets/css/deffred.generated.css'),css);
  await writeFile(path.join(output,'deffred/catalog.json'),JSON.stringify({summary,articles:records,landings,rejected,planned},null,2));
  console.log('[Deffred]',JSON.stringify(summary));return summary;
}
function selfTest(){
  const a=(route,category,topic,date)=>({route,category,topic,date});
  const items=[a('a','one','x','2026-11-03'),a('b','one','x','2026-11-02'),a('c','two','y','2026-11-01')];
  const used=new Set();
  assert.deepEqual(diversify(items,3,used).map(x=>x.route),['a','c','b']);
  assert.equal(diversify(items,3,used).length,0);
  assert.equal(adPlan({kind:'home',cards:7,eligible:true}).length,0);
  assert.equal(adPlan({kind:'home',cards:8,eligible:true}).length,1);
  assert.equal(adPlan({kind:'article',words:900,eligible:true})[0].position,'rail');
  assert.equal(adPlan({kind:'article',words:9999,eligible:false}).length,0);
  assert.equal(adPlan({kind:'legal',cards:99,eligible:true}).length,0);
  assert.equal(safeDate('2026-02-30'),'');
  assert.equal(articleRecord('categories/x/y/articles/z.html','<main><h1>{{ARTICLE_TITLE}}</h1></main>').rejected,'unfinished or insufficient article content');
  assert.equal(rel('categories/x/y/index.html','index.html'),'../../../index.html');
  console.log('Deffred: 10 assertions passed');
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(process.argv.includes('--test'))selfTest();
  else await runDeffred(path.resolve(process.argv[2]||'_site'));
}
