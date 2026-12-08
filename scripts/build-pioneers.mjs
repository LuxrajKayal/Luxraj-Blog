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
 need(Array.isArray(p.articles)&&new Set(p.articles).size===p.articles.length&&p.articles.every(v=>safePath(v)&&/^categories\/(?:[A-Za-z0-9_-]+\/)+articles\/[A-Za-z0-9_.-]+\.html$/.test(v)),k+" article paths");
 }return keys;
}

function doc(title,content){return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, follow">
  <title>${esc(title)} | Luxraj Blog</title>
  <link rel="icon" href="../favicon.ico">
</head>
<body data-site-root="../" data-pagefind-ignore="all">
  <a href="../index.html"><img src="../assets/images/brand/luxraj-blog-wordmark-tm.svg" alt="Luxraj Blog home" width="240" height="60"></a>
${content}
</body>
</html>
`}

function displayDate(k){return MONTHS[Number(k.slice(0,2))-1]+" "+Number(k.slice(3))}

function anchor(url,label,id=""){return `<a${id?' id="'+id+'"':""} href="${esc(url)}">${esc(label)}</a>`}

function renderRecord(d,k,keys){const p=d.pioneers[k],a=p.attribution,s=d.settings,i=keys.indexOf(k),image=s.portraitDirectory+k+s.portraitExtension,prev=keys[(i+365)%366],next=keys[(i+1)%366],articles=p.articles.length?p.articles:[s.article0];
return doc(p.name+" | Sources and attributions",`  <nav aria-label="Breadcrumb"><a href="../index.html">Home</a> / <a href="${LANDING}">Pioneer Attributions</a> / ${esc(displayDate(k))}</nav>
  <main>
    <h1 id="pioneer-name">${esc(p.name)}</h1>
    <figure>
      <a href="${esc(image)}"><img id="pioneer-portrait" src="${esc(image)}" alt="Portrait of ${esc(p.name)}" width="240" height="240" decoding="async"></a>
      <figcaption><a href="${esc(image)}">View portrait in original size</a></figcaption>
    </figure>
    <h2>Date of birth</h2>
    <p>${anchor(p.birthDateSource,p.birthDate,"pioneer-birth-date")}</p>
    <h2>Contribution</h2>
    <p id="pioneer-contribution">${esc(p.contribution)}</p>
    <h2>Scientific passage</h2>
    <p>${anchor(p.quoteSource,p.quote,"pioneer-quote")}</p>
    <section id="pioneer-attribution">
      <h2>Image attribution</h2>
      <p><strong>Licence:</strong> ${esc(a.licence)}</p>
      <p>${esc(a.text)}</p>
      <h3>Original sources and licence links</h3>
      <ul>
${a.links.map(l=>"        <li>"+anchor(l.url,l.label)+"</li>").join("\n")}
      </ul>
${a.linkNote?"      <p>"+esc(a.linkNote)+"</p>\n":""}      <h3>Modification details</h3>
      <p>${esc(a.modificationDetails)}</p>
    </section>
    <section id="pioneer-articles">
      <h2>Related articles</h2>
      <ol>
${articles.map(v=>`        <li><a href="../${esc(v)}" data-article-path="${esc(v)}">${esc(v===s.article0?"A Tribute to the Minds That Shaped Our World":v.split("/").pop().replace(/\.html$/,"").replace(/-/g," "))}</a></li>`).join("\n")}
      </ol>
    </section>
  </main>
  <hr>
  <nav aria-label="Pioneer record navigation"><a href="${prev}.html">Previous pioneer (${esc(displayDate(prev))})</a> | <a href="${LANDING}#month-${k.slice(0,2)}">All pioneers</a> | <a href="${next}.html">Next pioneer (${esc(displayDate(next))})</a></nav>`)
}

function renderDirectory(d,keys){return doc("Luxraj Pioneers: Sources & Attributions",`  <nav aria-label="Breadcrumb"><a href="../index.html">Home</a> / Pioneer Attributions</nav>
  <main id="top">
    <h1>Luxraj Pioneers: Sources &amp; Attributions</h1>
    <p>Explore the original sources, scientific references, image credits, licensing information and modification details for all 366 pioneers featured on Luxraj Blog.</p>
    <p><strong>366 pioneer records · 12 calendar months</strong></p>
    <nav aria-label="Browse by month">
      ${MONTHS.map((m,i)=>`<a href="#month-${String(i+1).padStart(2,"0")}">${m}</a>`).join(" | ")}
    </nav>
${MONTHS.map((m,i)=>{const month=String(i+1).padStart(2,"0");return `    <section id="month-${month}">
      <h2>${m}</h2>
      <table>
        <thead><tr><th scope="col">Date</th><th scope="col">Pioneer</th></tr></thead>
        <tbody>
${keys.filter(k=>k.startsWith(month+"-")).map(k=>`          <tr><td>${Number(k.slice(3))} ${m.slice(0,3)}</td><td>${anchor(k+".html",d.pioneers[k].name)}</td></tr>`).join("\n")}
        </tbody>
      </table>
      <p><a href="#top">Back to top</a></p>
    </section>`}).join("\n")}
  </main>`)}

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
