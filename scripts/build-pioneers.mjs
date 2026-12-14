#!/usr/bin/env node
// Dedicated manual builder; deterministic source output. No normal site-build dependency.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const LENGTHS=[31,29,31,30,31,30,31,31,30,31,30,31];
const LANDING="pioneer-attributions.html";
function calendarKeys(){return LENGTHS.flatMap((n,i)=>Array.from({length:n},(_,j)=>String(i+1).padStart(2,"0")+"-"+String(j+1).padStart(2,"0")))}

function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

function need(ok,where){if(!ok)throw Error("Pioneers validation: "+where)}

function validText(v){return typeof v==="string"&&v.trim().length>0}

function validURL(v){return typeof v==="string"&&/^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?(?:[/?#][^\s<>"\\]*)?$/.test(v)}

function safePath(v){return typeof v==="string"&&/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/[A-Za-z0-9_.-]+\.html$/.test(v)&&!v.split("/").some(x=>x==="."||x==="..")}

function validate(d){
 need(d?._documentation?.schemaVersion===2,"schema version");
 const s=d.settings;need(s&&s.recordDirectory==="pioneers/"&&s.recordExtension===".html","fixed output directory and extension");
 need(validURL(s.portraitDirectory)&&s.portraitDirectory.startsWith("https://")&&s.portraitDirectory.endsWith("/")&&!/[?#]/.test(s.portraitDirectory)&&s.portraitExtension===".webp","portrait URL settings");
 need(safePath(s.article0)&&s.article0==="pages/pioneer-tribute.html","Article 0 path");
 const keys=calendarKeys();need(d.pioneers&&Object.keys(d.pioneers).length===366&&keys.every(k=>Object.hasOwn(d.pioneers,k)),"366 calendar dates including February 29");
 for(const k of keys){const p=d.pioneers[k];need(p&&typeof p==="object",k);
 for(const f of ["name","contribution","birthDate","quote"])need(validText(p[f]),k+" "+f);
 const m=p.birthDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);need(m&&m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0")===k,k+" birth date mismatch");
 for(const f of ["birthDateSource","quoteSource"])need(validURL(p[f]),k+" "+f);
 const a=p.attribution;need(a&&typeof a==="object",k+" attribution");
 for(const f of ["licence","text","modificationDetails"])need(validText(a[f]),k+" attribution "+f);
 need(typeof a.linkNote==="string",k+" link note");
 need(Array.isArray(a.links)&&a.links.length>0&&a.links.every(l=>l&&validText(l.label)&&validURL(l.url)),k+" attribution links");
 need(Array.isArray(p.articles)&&new Set(p.articles).size===p.articles.length&&p.articles.every(v=>safePath(v)&&/^categories\/(?:[A-Za-z0-9_-]+\/)+(?:standard-article|custom-article)\/[A-Za-z0-9_.-]+\.html$/.test(v)),k+" article paths");
 }return keys;
}

function doc(title,content,kind){return `<!doctype html>
<html lang="en" data-theme="dark" dir="ltr" data-cms-website="blog" data-cms-seo-type="attributionPage" data-cms-page-id="true">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, follow">
  <meta name="color-scheme" content="dark">
  <title>${esc(title)} | Luxraj Blog</title>
  <script src="attributions.js"></script>
  <link rel="icon" type="image/svg+xml" href="../assets/images/brand/Luxraj-Blog-App-Icon.svg">
  <link rel="icon" href="../favicon.ico">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700;800;900&amp;family=Source+Serif+4:wght@400;600;700&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/tokens.css">
  <link rel="stylesheet" href="attributions.css">
</head>
<body class="pioneer-page pioneer-page--${kind}" data-site-root="../" data-pagefind-ignore="all">
  <header class="pioneer-masthead">
    <div class="pioneer-masthead__inner">
      <a class="pioneer-brand" href="../index.html" aria-label="Luxraj Blog home"><img src="../assets/images/brand/luxraj-blog-wordmark-tm.svg" alt="" width="1912" height="477"><span aria-hidden="true">BLOG</span></a>
      <button type="button" class="pioneer-theme" data-pioneer-theme hidden aria-label="Switch to light theme">
        <svg data-icon="sun" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/></svg>
        <svg data-icon="moon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true" hidden><path d="M20.9 13.1A9 9 0 0 1 10.9 3.1a9 9 0 1 0 10 10Z"/></svg>
      </button>
    </div>
  </header>
  <div class="pioneer-shell">
${content}
  </div>
</body>
</html>
`}

function displayDate(k){return MONTHS[Number(k.slice(0,2))-1]+" "+Number(k.slice(3))}

function anchor(url,label,id=""){return `<a${id?' id="'+id+'"':""} href="${esc(url)}">${esc(label)}</a>`}

// Link only this publication's own author credit; escape all source text first.
function authorCredit(value){return esc(value).replaceAll("Luxraj Kayal (Subrata)",anchor("../authors/@LuxrajKayal.html","Luxraj Kayal (Subrata)"))}

function renderRecord(d,k,keys){const p=d.pioneers[k],a=p.attribution,s=d.settings,i=keys.indexOf(k),image=s.portraitDirectory+k+s.portraitExtension,prev=keys[(i+365)%366],next=keys[(i+1)%366],articles=p.articles.length?p.articles:[s.article0];
return doc(p.name+" | Sources and attributions",`    <nav class="pioneer-breadcrumb" aria-label="Breadcrumb"><a href="../index.html">Home</a><span aria-hidden="true">/</span><a href="${LANDING}#month-${k.slice(0,2)}">Pioneer Attributions</a><span aria-hidden="true">/</span><span aria-current="page">${esc(displayDate(k))}</span></nav>
    <main class="pioneer-record">
      <header class="pioneer-identity">
        <figure class="pioneer-portrait">
          <a href="${esc(image)}"><img id="pioneer-portrait" src="${esc(image)}" alt="Portrait of ${esc(p.name)}" width="240" height="240" decoding="async"></a>
          <figcaption><a href="${esc(image)}">View portrait in original size</a></figcaption>
        </figure>
        <div class="pioneer-identity__text">
          <p class="pioneer-eyebrow">LUXRAJ PIONEERS · ${esc(displayDate(k))}</p>
          <h1 id="pioneer-name">${esc(p.name)}</h1>
          <p class="pioneer-birth"><strong>Date of birth:</strong> ${anchor(p.birthDateSource,p.birthDate,"pioneer-birth-date")}</p>
          <p id="pioneer-contribution">${esc(p.contribution)}</p>
        </div>
      </header>
      <section class="pioneer-section pioneer-science" aria-labelledby="scientific-heading">
        <h2 id="scientific-heading">Scientific passage</h2>
        <p>${anchor(p.quoteSource,p.quote,"pioneer-quote")}</p>
      </section>
      <section id="pioneer-attribution" class="pioneer-section" aria-labelledby="attribution-heading">
        <h2 id="attribution-heading">Image credits and licensing</h2>
        <dl class="pioneer-credits">
          <div><dt>Licence</dt><dd>${esc(a.licence)}</dd></div>
          <div><dt>Attribution</dt><dd>${authorCredit(a.text)}</dd></div>
          <div><dt>Original sources and licence links</dt><dd><ul>
${a.links.map(l=>"            <li>"+anchor(l.url,l.label)+"</li>").join("\n")}
          </ul>${a.linkNote?"<p>"+esc(a.linkNote)+"</p>":""}</dd></div>
          <div><dt>Modification details</dt><dd>${authorCredit(a.modificationDetails)}</dd></div>
        </dl>
      </section>
      <section id="pioneer-articles" class="pioneer-section" aria-labelledby="articles-heading">
        <h2 id="articles-heading">Related articles</h2>
        <ul class="pioneer-article-links">
${articles.map(v=>`          <li><a href="../${esc(v)}" data-article-path="${esc(v)}">${esc(v===s.article0?"A Tribute to the Minds That Shaped Our World":v.split("/").pop().replace(/\.html$/,"").replace(/-/g," "))}</a></li>`).join("\n")}
        </ul>
      </section>
      <nav class="pioneer-record-nav" aria-label="Pioneer record navigation">
        <a href="${prev}.html"><span>← Previous pioneer</span><small>${esc(displayDate(prev))}</small></a>
        <a href="${LANDING}#month-${k.slice(0,2)}">All pioneers</a>
        <a href="${next}.html"><span>Next pioneer →</span><small>${esc(displayDate(next))}</small></a>
      </nav>
    </main>`,"record")
}

function renderDirectory(d,keys){return doc("Luxraj Pioneers: Sources & Attributions",`    <nav class="pioneer-breadcrumb" aria-label="Breadcrumb"><a href="../index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Pioneer Attributions</span></nav>
    <main id="top" class="pioneer-directory">
      <header class="pioneer-directory-heading">
        <p class="pioneer-eyebrow">LUXRAJ PIONEERS</p>
        <h1>Sources &amp; Attributions</h1>
        <p>Explore the original sources, scientific references, image credits, licensing information and modification details for all 366 pioneers featured on Luxraj Blog.</p>
        <p class="pioneer-count">366 pioneer records · 12 calendar months</p>
      </header>
      <h2 class="pioneer-month-label" id="browse-month-heading">Browse by month</h2>
      <nav class="pioneer-months" aria-labelledby="browse-month-heading" data-month-selector>
${MONTHS.map((m,i)=>`        <a href="#month-${String(i+1).padStart(2,"0")}">${m}</a>`).join("\n")}
      </nav>
${MONTHS.map((m,i)=>{const month=String(i+1).padStart(2,"0");return `      <section class="pioneer-month-panel" id="month-${month}" data-month-panel aria-labelledby="heading-${month}">
        <div class="pioneer-month-heading"><h2 id="heading-${month}">${m}</h2><span>${LENGTHS[i]} records</span></div>
        <table class="pioneer-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Pioneer</th></tr></thead>
          <tbody>
${keys.filter(k=>k.startsWith(month+"-")).map(k=>`            <tr><td>${k.slice(3)} ${m.slice(0,3)}</td><td>${anchor(k+".html",d.pioneers[k].name)}</td></tr>`).join("\n")}
          </tbody>
        </table>
        <p class="pioneer-fallback-top"><a href="#top">Back to top</a></p>
      </section>`}).join("\n")}
      <nav class="pioneer-month-controls" aria-label="Month navigation" data-month-controls hidden>
        <a data-month-prev href="#month-12">← Previous</a>
        <span data-month-count aria-live="polite"></span>
        <a data-month-next href="#month-02">Next →</a>
      </nav>
    </main>`,"directory")}

function renderAll(d){const keys=validate(d);return new Map([...keys.map(k=>[k+".html",renderRecord(d,k,keys)]),[LANDING,renderDirectory(d,keys)]])}

function diffPages(pages,existing){const changes=[];let created=0,updated=0,unchanged=0;for(const [name,html] of pages){if(!existing.has(name)){created++;changes.push([name,html])}else if(existing.get(name)!==html){updated++;changes.push([name,html])}else unchanged++}return {created,updated,unchanged,changes}}
export { validate, renderAll, diffPages };
export async function buildPioneers(siteDir) {
  const data=JSON.parse(await readFile(path.join(siteDir,"settings","pioneers.json"),"utf8"));
  const pages=renderAll(data); // validate and render everything before any writes
  const out=path.join(siteDir,"pioneers");
  const existing=new Map();
  for(const name of pages.keys()){
    try{existing.set(name,await readFile(path.join(out,name),"utf8"));}
    catch(error){if(error.code!=="ENOENT")throw error;}
  }
  // These are regenerated documents. Retain the owner's opening attributes
  // and permanent identity rather than overwriting them with the template.
  for(const [name,previous] of existing){
    const opening=previous.match(/<html\b(?:[^>"']|"[^"]*"|'[^']*')*>/i);
    const tags=previous.match(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)||[];
    const ids=tags.filter(tag=>/\sname\s*=\s*(["'])luxraj:page-id\1/i.test(tag));
    need(opening&&ids.length<=1,name+" ambiguous permanent metadata");
    let generated=pages.get(name).replace(/<html\b[^>]*>/i,()=>opening[0]);
    if(ids.length) generated=generated.replace(/<head>/i,()=>"<head>\n  "+ids[0]);
    pages.set(name,generated);
  }
  const plan=diffPages(pages,existing);
  await mkdir(out,{recursive:true});
  for(const [name,html] of plan.changes)await writeFile(path.join(out,name),html,"utf8");
  const {created,updated,unchanged}=plan;
  console.log(JSON.stringify({records:366,pages:367,created,updated,unchanged}));
  return {created,updated,unchanged};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  buildPioneers(path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../site")).catch(error=>{console.error(error);process.exitCode=1;});
}
