#!/usr/bin/env node
// No external test dependencies: use the Chromium browser installed on the GitHub runner.
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { readFile, stat, mkdtemp, rm, mkdir, writeFile, unlink } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildPagefind } from "./build-pagefind.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..","_site");
const prefix="/Luxraj-Blog/";
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".wasm":"application/wasm"};
const fixtureRoot=await mkdtemp(path.join(os.tmpdir(),"luxraj-pagefind-native-fixture-"));
const fixtureBundle=path.join(fixtureRoot,"pagefind");
const fixturePath=path.join(fixtureRoot,"article.html");
const fixture='<html lang="en"><head><title>{{SEO_TITLE}}</title><meta name="description" content="{{SEO_DESCRIPTION}}"><meta data-pagefind-filter="topic[content]" content="{{CATEGORY}}"><meta data-pagefind-sort="order[content]" content="2"><meta data-pagefind-meta="description[content]" content="{{SEO_DESCRIPTION}}"></head><body><main data-pagefind-body><h1>{{ARTICLE_TITLE}}</h1><p>Half filled article. {{UNFINISHED_CONTENT}}. Example {{username}}.</p><h2 id="existing-anchor">Battery section</h2><h2>Heading without ID</h2><span data-pagefind-ignore="all">zzignoredmarker</span></main></body></html>';
const second='<html lang="en"><head><meta data-pagefind-sort="order[content]" content="1"><meta data-pagefind-filter="topic[content]" content="Another"></head><body><main data-pagefind-body><h1>Another article</h1><p>Second article.</p></main></body></html>';
await writeFile(fixturePath,fixture);await writeFile(path.join(fixtureRoot,"second.html"),second);
const nativeFixture=await buildPagefind(fixtureRoot,fixtureBundle);
assert.equal(nativeFixture.pages,2);assert(nativeFixture.sortFields.includes("order"),"native explicit sort discovery");
assert.equal(await readFile(fixturePath,"utf8"),fixture,"native indexer leaves original fixture HTML byte-identical");
assert.equal(await readFile(path.join(fixtureRoot,"second.html"),"utf8"),second);
const manifest=JSON.parse(await readFile(path.join(root,"assets/js/search-dependencies/pagefind/luxraj-index.json"),"utf8"));
const nativeEntry=JSON.parse(await readFile(path.join(root,"assets/js/search-dependencies/pagefind/pagefind-entry.json"),"utf8"));
assert.equal(manifest.version,nativeEntry.version);
assert.equal(manifest.pages,Object.values(nativeEntry.languages).reduce((n,v)=>n+v.page_count,0));
const server=http.createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    const serveRoot=pathname.startsWith("/fixture/")?fixtureRoot:pathname.startsWith(prefix)?root:null;
    if(!serveRoot){res.writeHead(404).end();return;}
    let target=path.resolve(serveRoot,pathname.slice(serveRoot===root?prefix.length:"/fixture/".length)||"index.html");
    if(target!==serveRoot&&!target.startsWith(serveRoot+path.sep)){res.writeHead(403).end();return;}
    if((await stat(target)).isDirectory())target=path.join(target,"index.html");
    const bytes=await readFile(target);res.writeHead(200,{"Content-Type":types[path.extname(target)]||"application/octet-stream","Cache-Control":"no-store"});res.end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const origin="http://127.0.0.1:"+server.address().port, profile=await mkdtemp(path.join(os.tmpdir(),"luxraj-chrome-"));
const chrome=spawn(process.env.CHROME_BIN||"google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
let chromeError;chrome.on("error",err=>{chromeError=err;});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,timeout=20000){const end=Date.now()+timeout;let last;while(Date.now()<end){if(chromeError)throw chromeError;try{const v=await fn();if(v)return v;}catch(e){last=e;}await wait(150);}throw Error("Timeout: "+label+(last?" ("+last.message+")":""));}
let ws;
try{
  const port=await until(async()=>Number((await readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0]),"Chrome startup");
  const tabs=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
  ws=new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
  let id=0;const pending=new Map();
  ws.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);const p=pending.get(msg.id);if(!p)return;pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));setTimeout(()=>{if(pending.delete(key))reject(Error("CDP timeout: "+method));},25000).unref();});
  const evaluate=async expression=>{const r=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  await send("Page.enable");await send("Page.navigate",{url:origin+prefix});
  await until(()=>evaluate("document.readyState !== 'loading' && !!document.querySelector('#search-dialog')"),"site loaded");
  // Pioneer and existing hero regression: exercise the real project-relative page.
  if (await evaluate("!!document.querySelector('[data-technical-pioneer]')")) {
    const daily = await evaluate(`(async()=>{const p=await import("${prefix}assets/js/technical-pioneer.js");return {key:p.pioneerDateKey(),leap:p.pioneerDateKey(new Date(2024,1,29))}})()`);
    assert.equal(daily.leap,"02-29");
    const expected=await readFile(path.join(root,"pioneers",daily.key+".html"),"utf8");
    await until(()=>evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='ready'"),"pioneer text ready");
    const pioneer=await evaluate(`(()=>{const r=document.querySelector('[data-technical-pioneer]');return {name:r.querySelector('[data-pioneer-name]').textContent,quote:r.querySelector('[data-pioneer-quote]').textContent,attribution:r.querySelector('[data-pioneer-attribution-link]').href,requests:performance.getEntriesByType('resource').map(e=>e.name)}})()`);
    assert(pioneer.name&&pioneer.quote&&expected.includes("pioneer-name"));
    assert(pioneer.attribution.endsWith("/pioneers/"+daily.key+".html"));
    assert(!pioneer.requests.some(url=>url.includes("/settings/pioneers.json")),"no master JSON request");
    await until(()=>evaluate("performance.getEntriesByType(\'resource\').filter(e=>e.name.endsWith(\'/pioneers/"+daily.key+".html\')).length===1"),"one daily HTML request");
    const dailyRequests=await evaluate("performance.getEntriesByType(\'resource\').map(e=>e.name)");
    assert.equal(dailyRequests.filter(url=>/\/pioneers\/\d{2}-\d{2}\.html$/.test(url)).length,1);
    await until(()=>evaluate("!!document.querySelector('[data-pioneer-carousel] .hero-showcase__headline')"),"pioneer carousel");
    const link=await evaluate("document.querySelector('[data-pioneer-carousel] .hero-showcase__headline').href");
    assert(link.startsWith(origin+prefix));
    if(expected.includes('data-article-path="pages/pioneer-tribute.html"'))assert(link.endsWith("/pages/pioneer-tribute.html"));
    await until(()=>evaluate("!!document.querySelector('[data-hero-showcase] .hero-showcase__headline')"),"original hero carousel");
    const heroCount=await evaluate("document.querySelector('[data-hero-showcase] [data-hero-count]').textContent");
    const pioneerCount=await evaluate("document.querySelector('[data-pioneer-carousel] [data-hero-count]').textContent");
    assert(/\d+ \/ \d+/.test(heroCount)&&/\d+ \/ \d+/.test(pioneerCount));
    // Two independent carousel instances, using the actual engine and no network.
    const independent=await evaluate(`(async()=>{const {createCarousel}=await import("${prefix}assets/js/carousel.js");const a=document.createElement('div'),b=document.createElement('div');for(const r of [a,b]){r.innerHTML='<span data-hero-count></span><div data-hero-slide></div>';document.body.append(r)}const x=createCarousel(a),y=createCarousel(b);const articles=['First','Second'].map(title=>({title,url:location.href,imageUrl:'data:,',alt:title}));x.setArticles(articles,60000);y.setArticles(articles,60000);a.querySelector('.hero-showcase__arrow--next').click();const result=[a.querySelector('[data-hero-count]').textContent,b.querySelector('[data-hero-count]').textContent];x.setArticles([]);y.setArticles([]);a.remove();b.remove();return result})()`);
    assert.deepEqual(independent,["02 / 02","01 / 02"]);
    console.log("Pioneer daily record, leap day, Article 0/assignment, original hero and independent instances passed");
    // Reopen with all pioneer image requests blocked and the record request held.
    await send("Network.enable");
    await send("Network.setBlockedURLs",{urls:["*://assets.luxraj.com/luxraj-blog/images/pioneers/*","*technical-pioneers-tribute.webp"]});
    const hold=await send("Page.addScriptToEvaluateOnNewDocument",{source:`(()=>{const original=window.fetch.bind(window);window.fetch=(input,opts)=>{if(/\\/pioneers\\/\\d{2}-\\d{2}\\.html$/.test(String(input))){return new Promise((resolve,reject)=>{window.__releasePioneer=()=>original(input,opts).then(resolve,reject);window.__rejectPioneer=()=>reject(Error("Test blocked record"));})}return original(input,opts)}})()`});
    await send("Page.navigate",{url:origin+prefix});
    await until(()=>evaluate("typeof window.__releasePioneer==='function'"),"held pioneer request");
    assert(await evaluate("document.querySelector('#home-hero-title').getBoundingClientRect().height>0 && document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='loading'"),"homepage visible before daily data");
    await evaluate("window.__releasePioneer()");
    await until(()=>evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='ready'"),"pioneer text with images blocked");
    assert(await evaluate("!document.querySelector('[data-pioneer-content]').hidden && document.querySelector('[data-pioneer-name]').textContent.length>0"));
    await until(()=>evaluate("!document.querySelector('[data-pioneer-image-status]').hidden"),"portrait failure isolated");
    await until(()=>evaluate("!!document.querySelector('[data-pioneer-carousel] .hero-showcase__headline')"),"related article title without image");
    await send("Page.navigate",{url:origin+prefix});
    await until(()=>evaluate("typeof window.__rejectPioneer==='function'"),"held failed record");
    await evaluate("window.__rejectPioneer()");
    await until(()=>evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='unavailable'"),"record failure isolated");
    assert(await evaluate("document.querySelector('#home-hero-title').getBoundingClientRect().height>0 && !document.querySelector('[data-pioneer-retry]').hidden && document.querySelector('[data-pioneer-status]').hidden"));
    await evaluate("window.__sameHomepage=document.querySelector('#home-hero-title'); window.__sameHero=document.querySelector('[data-hero-showcase]'); document.querySelector('[data-pioneer-retry]').click();");
    await until(()=>evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='loading' && document.querySelector('[data-pioneer-retry]').hidden"),"local retry pending");
    await evaluate("window.__releasePioneer()");
    await until(()=>evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='ready'"),"manual retry restored pioneer");
    assert(await evaluate("window.__sameHomepage===document.querySelector('#home-hero-title') && window.__sameHero===document.querySelector('[data-hero-showcase]') && document.querySelector('[data-pioneer-retry]').hidden"),"retry never reloads page or replaces hero");
    await until(()=>evaluate("!!document.querySelector('[data-pioneer-carousel] .hero-showcase__headline')"),"retry restored related articles");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:hold.identifier});
    await send("Network.setBlockedURLs",{urls:[]});
    // Independently fail only the assigned article requests, then retry without fetching the daily record again.
    const assigned=[...expected.matchAll(/data-article-path="([^"]+)"/g)].map(m=>m[1]);
    assert(assigned.length>0);
    const failArticles=await send("Page.addScriptToEvaluateOnNewDocument",{source:`(()=>{const original=window.fetch.bind(window);const paths=new Set(${JSON.stringify(assigned.map(p=>prefix+p))});window.__failRelated=true;window.fetch=(input,opts)=>{if(window.__failRelated&&paths.has(new URL(String(input),location.href).pathname))return Promise.reject(Error("Test failed related article"));return original(input,opts)}})()`});
    await send("Page.navigate",{url:origin+prefix});
    await until(()=>evaluate("!!document.querySelector('[data-pioneer-retry-articles]')"),"related articles retry shown");
    assert(await evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='ready' && !document.querySelector('[data-pioneer-content]').hidden && document.querySelector('[data-pioneer-retry]').hidden"));
    await evaluate("window.__samePioneerText=document.querySelector('[data-pioneer-name]'); window.__failRelated=false; document.querySelector('[data-pioneer-retry-articles]').click()");
    await until(()=>evaluate("!!document.querySelector('[data-pioneer-carousel] .hero-showcase__headline')"),"related article retry restored");
    assert(await evaluate("window.__samePioneerText===document.querySelector('[data-pioneer-name]') && !document.querySelector('[data-pioneer-retry-articles]')"));
    const retriedRequests=await evaluate("performance.getEntriesByType('resource').map(e=>e.name)");
    assert.equal(retriedRequests.filter(url=>url.endsWith("/pioneers/"+daily.key+".html")).length,1,"related retry does not refetch pioneer");
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:failArticles.identifier});
    await send("Page.navigate",{url:origin+prefix});
    await until(()=>evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='ready'"),"normal pioneer restored");
    console.log("Pioneer non-blocking pending record, blocked images, failed record and recovery passed");
  }
  // Test native placeholder handling, explicit metadata/filter/sort, and ignored content
  // against an isolated fixture. No content requirements are imposed on the real website.
  const checks=await evaluate("(async()=>{const p=await import('/fixture/pagefind/pagefind.js');await p.options({baseUrl:'/fixture/'});const r=await p.search('username');const d=await r.results[0]?.data();const f=await p.filters();const filtered=await p.search(null,{filters:{topic:'{{CATEGORY}}'}});const sorted=await p.search(null,{sort:{order:'asc'}});const sortedData=await Promise.all(sorted.results.map(x=>x.data()));const ignored=await p.search('zzignoredmarker');return {count:r.results.length,title:d?.meta?.title,description:d?.meta?.description,content:d?.content,filters:f,filtered:filtered.results.length,sorted:sortedData.map(x=>x.url),ignored:ignored.results.length}})()");
  assert.equal(checks.count,1);assert(checks.content.includes("username"));assert(checks.content.includes("UNFINISHED_CONTENT"));assert.equal(checks.description,"{{SEO_DESCRIPTION}}");
  assert.equal(checks.filtered,1);assert.equal(checks.filters.topic["{{CATEGORY}}"],1);
  assert(checks.sorted[0].includes("second.html"));assert.equal(checks.ignored,0);
  console.log("Native partial article, placeholders, explicit filters/sort, and native ignore passed:",JSON.stringify(checks));
  // Rebuild the same independent fixture after an edit, an addition and a deletion.
  await writeFile(fixturePath,fixture.replace("{{UNFINISHED_CONTENT}}","zznewarticlecontent").replace("{{ARTICLE_TITLE}}","Updated article"));
  await unlink(path.join(fixtureRoot,"second.html"));
  await writeFile(path.join(fixtureRoot,"added.html"),second.replace("Second article.","zzaddedarticlecontent"));
  const rebuilt=await buildPagefind(fixtureRoot,fixtureBundle);assert.equal(rebuilt.pages,2);
  await send("Page.navigate",{url:"about:blank"});
  await send("Page.navigate",{url:origin+prefix});
  await until(()=>evaluate("document.readyState !== 'loading' && !!document.querySelector('#search-dialog')"),"site reloaded");
  const updates=await evaluate("(async()=>{const p=await import('/fixture/pagefind/pagefind.js');await p.options({baseUrl:'/fixture/'});const a=await p.search('zznewarticlecontent');const b=await p.search('zzaddedarticlecontent');const c=await p.search('unfinished_content');const all=await p.search(null);const data=await Promise.all(all.results.map(x=>x.data()));return {changed:a.results.length,added:b.results.length,stale:c.results.length,urls:data.map(x=>x.url)}})()");
  assert.equal(updates.changed,1);assert.equal(updates.added,1);assert.equal(updates.stale,0);assert(!updates.urls.some(x=>x.includes("second.html")));
  console.log("Native edit/add/delete reindex passed:",JSON.stringify(updates));
  const engine=await evaluate("(async()=>{const p=await import('"+prefix+"assets/js/adapter/search-adapters/ui-pagefind.js');const f=await p.filters();const q=await p.search(null,{});const d=await Promise.all(q.results.slice(0,5).map(r=>p.data(r)));return {count:q.results.length,filters:Object.keys(f),urls:d.map(x=>x.url)}})()");
  assert(engine.urls.every(x=>new URL(x).pathname.startsWith(prefix)),"project base URL");
  console.log("Native actual site:",JSON.stringify(engine));
  await until(()=>evaluate("(()=>{const d=document.querySelector('#search-dialog');if(d.open&&document.querySelector('#ns-query'))return true;const trigger=document.querySelector('[data-search-open=\"general\"]')||document.querySelector('[data-search-open]');if(trigger)trigger.click();const radio=document.querySelector('#search-mode-general');if(!document.querySelector('#ns-query')&&radio){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}return d.open&&!!document.querySelector('#ns-query')})()"),"Normal Search opens");
  await until(()=>evaluate("! ['initial-loading','disconnected','bundle-error'].includes(document.querySelector('[data-ns-state]').value)"),"native search ready");
  await evaluate("(()=>{const q=document.querySelector('#ns-query');q.value='';q.form.requestSubmit();return true})()");
  if(engine.count>0){
  await until(()=>evaluate("document.querySelectorAll('[data-ns-results] [data-ns-result]').length>0"),"real UI cards");
  const ui=await evaluate("(()=>{const r=document.querySelector('[data-ns-results] [data-ns-result]');return {title:r.querySelector('h4').textContent,href:r.querySelector('a[href]').href,developerHidden:getComputedStyle(document.querySelector('[data-ns-view=\"diagnostics\"]')).display==='none',collapsed:document.querySelector('[data-ns-top-shell]').dataset.expanded==='false'}})()");
  assert(new URL(ui.href).pathname.startsWith(prefix));assert(ui.developerHidden);assert(ui.collapsed);
  }
  await evaluate("document.querySelector('#search-dialog').setAttribute('data-search-ui-mode','developer')");
  await until(()=>evaluate("getComputedStyle(document.querySelector('[data-ns-view=\"diagnostics\"]')).display!=='none'"),"developer mode");
  await evaluate("document.querySelector('#search-dialog').setAttribute('data-search-ui-mode','user')");
  await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const mobile=await evaluate("(()=>{const r=document.querySelector('#search-dialog').getBoundingClientRect();return {width:r.width,viewport:innerWidth}})()");
  assert(Math.abs(mobile.width-mobile.viewport)<=2,"mobile full-screen dialog");
  await evaluate("(()=>{const q=document.querySelector('#ns-query');q.value='zxqvzzzzunlikelymatchzzqxx';q.form.requestSubmit();return true})()");
  await until(()=>evaluate("document.querySelector('[data-ns-state]').value==='no-results'"),"real empty state");
  console.log("UI smoke: native browsing, toolbar collapse, developer mode, mobile viewport, empty results passed");
  // Retirement regression: verify shared search entry points without changing native Pagefind tests.
  const modes=await evaluate(`(()=>{const d=document.querySelector("#search-dialog");return {modes:[...d.querySelectorAll('input[name="search-mode"]')].map(e=>e.value),checked:d.querySelector('input[name="search-mode"]:checked')?.value,assistant:!!document.querySelector('#luxy-search-view,[data-search-open="luxy"],#search-mode-luxy'),normal:!!document.querySelector('[data-search-open="general"]')}})()`);
  assert.deepEqual(modes.modes,["general","tag"]);assert.equal(modes.checked,"general");assert.equal(modes.assistant,false);assert.equal(modes.normal,true);
  const tag=await evaluate(`(async()=>{const t=await import("${prefix}assets/js/tag-indexer.js");const a=await import("${prefix}assets/js/article-index.js");const ids=new Set(t.getArticleIdsByBoxId("Box1"));const expected=a.ARTICLES.filter(x=>ids.has(x.id)).length;document.dispatchEvent(new CustomEvent("luxraj:tag-select",{detail:{tagId:"Box1",tagName:"Regression tag"}}));const d=document.querySelector("#search-dialog");return {expected,count:d.querySelectorAll("#tag-search-results .search-result").length,mode:d.querySelector("[data-search-mode-switch]").dataset.mode,tagVisible:!d.querySelector("#tag-search-view").hidden,normalHidden:d.querySelector("#general-search-view").hidden,normalWorkspace:d.hasAttribute("data-normal-workspace")}})()`);
  assert(tag.expected>0);assert.equal(tag.count,Math.min(10,tag.expected));assert.equal(tag.mode,"tag");assert(tag.tagVisible&&tag.normalHidden&&!tag.normalWorkspace);
  await evaluate(`document.querySelector("[data-search-close]").click()`);
  await until(()=>evaluate(`!document.querySelector("#search-dialog").open && document.querySelector("[data-search-mode-switch]").dataset.mode==="general"`),"close resets to Normal Search");
  await evaluate(`document.querySelector('[data-search-open="general"]').click()`);
  await until(()=>evaluate(`document.querySelector("#search-dialog").open && !document.querySelector("#general-search-view").hidden && document.querySelector("#search-dialog").hasAttribute("data-normal-workspace")`),"Normal Search reopens after Tag Search");
  // The newsletter remains lazy-loaded and its generated partial must still be published.
  const newsletter=await readFile(path.join(root,"assets","components","newsletter-popup.html"),"utf8");
  assert(newsletter.includes('id="luxraj-newsletter"')&&newsletter.includes('id="luxy-svg"'),"newsletter mascot and root remain");
  for(const relative of ["assets/js/luxy","assets/js/nlp","assets/js/search-dependencies/nlp","assets/js/search-dependencies/rivescript","assets/js/luxy-nlp-ui.js","assets/css/luxy-assistant.css"]){
    await assert.rejects(stat(path.join(root,relative)),{code:"ENOENT"},"retired output absent: "+relative);
  }
  console.log("Assistant retirement: two modes, tag routing, normal reopening, newsletter resource and clean build passed");
  // Exercise each current edition on the same non-root project prefix.
  for(const [lang,dir] of [["ar","rtl"],["es","ltr"]]){
    await send("Page.navigate",{url:origin+prefix+lang+"/index.html"});
    await until(()=>evaluate("document.readyState==='complete' && !!document.querySelector('[data-technical-pioneer]')"),lang+" homepage");
    await until(()=>evaluate("document.querySelector('[data-technical-pioneer]').dataset.pioneerState==='ready'"),lang+" pioneer English fallback");
    const edition=await evaluate(`(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir,bodyDirection:getComputedStyle(document.body).direction,mainTitle:document.querySelector("h1").textContent,theme:document.querySelector("[data-theme-toggle]").getAttribute("aria-label"),styles:[...document.querySelectorAll('link[rel="stylesheet"]')].filter(x=>new URL(x.href).origin===location.origin).every(x=>!!x.sheet),shells:document.querySelectorAll(".site-header").length,footer:document.querySelectorAll(".site-footer").length,home:document.querySelector(".site-brand").href,nav:document.querySelector(".nav-link").href}))()`);
    assert.equal(edition.lang,lang);assert.equal(edition.dir,dir);assert.equal(edition.bodyDirection,dir);assert.equal(edition.shells,1);assert.equal(edition.footer,1);assert(edition.styles,lang+" all local CSS loaded");assert(!edition.mainTitle.includes("Without the noise"));assert(edition.home.endsWith("/"+lang+"/index.html"));assert(edition.nav.startsWith(origin+prefix));
    assert(!edition.theme.includes("Switch to"),lang+" localized theme runtime");
    await evaluate('document.querySelector("[data-theme-toggle]").click()');
    await evaluate('document.querySelector("[data-search-open=general]").click()');
    await until(()=>evaluate('!!document.querySelector("#search-dialog[open] [data-ns-workspace]")'),lang+" search opened");
    assert.equal(await evaluate('document.querySelector("[data-ns-workspace]").lang'),lang);
    await assert.rejects(stat(path.join(root,lang,"partials")), {code:"ENOENT"});
    console.log("Localized browser smoke passed:",lang,dir);
  }

  // Native language disclosure: all editions, keyboard, mobile visibility,
  // equivalent route resolution and homepage fallback.
  const editionRoutes=[["en",""],["ar","ar/"],["es","es/"]];
  for(const [width,height,mobile] of [[1366,900,false],[390,844,true]]){
    await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
    for(const [lang,dir] of editionRoutes){
      await send("Page.navigate",{url:origin+prefix+dir+"index.html"});
      await until(()=>evaluate("document.readyState==='complete' && !!document.querySelector('.edition-switch summary')"),lang+" switcher");
      const closed=await evaluate(`(()=>{const d=document.querySelector('.edition-switch');return {tag:d.tagName,open:d.open,visible:d.querySelector('summary').textContent.trim(),links:[...d.querySelectorAll('a')].map(a=>a.hreflang),current:d.querySelector('a[aria-current=page]').hreflang,hidden:d.querySelector('ul').getBoundingClientRect().height===0}})()`);
      assert.equal(closed.tag,"DETAILS");assert.equal(closed.open,false);assert.equal(closed.current,lang);assert.deepEqual(closed.links,["en","ar","es"]);assert(closed.hidden);
      assert.equal(closed.visible,({en:"English",ar:"العربية",es:"Español"})[lang]);
      await send("Page.bringToFront");
      assert(await evaluate("(()=>{const s=document.querySelector('.edition-switch summary');s.focus();return document.activeElement===s})()"),lang+" summary focusable");
      await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Enter",code:"Enter",windowsVirtualKeyCode:13,nativeVirtualKeyCode:13,text:"\r",unmodifiedText:"\r"});
      await send("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
      await until(()=>evaluate("document.querySelector('.edition-switch').open"),lang+" keyboard disclosure");
      const panel=await evaluate(`(()=>{const d=document.querySelector('.edition-switch'),m=d.querySelector('ul');m.scrollIntoView({block:'nearest',inline:'nearest'});const r=m.getBoundingClientRect(),b=document.querySelector('.topbar').getBoundingClientRect();return {height:r.height,width:r.width,top:r.top,bottom:r.bottom,barBottom:b.bottom,position:getComputedStyle(m).position}})()`);
      assert(panel.height>0&&panel.width>0);if(mobile){assert.equal(panel.position,"static");assert(panel.bottom<=panel.barBottom+2,"phone menu not vertically clipped");}else assert.equal(panel.position,"absolute");
      await evaluate("document.querySelector('.edition-switch summary').click()");
      assert.equal(await evaluate("document.querySelector('.edition-switch').open"),false);
    }
  }
  await send("Emulation.setDeviceMetricsOverride",{width:1366,height:900,deviceScaleFactor:1,mobile:false});
  await send("Page.navigate",{url:origin+prefix+"categories/engineering/engineering-index.html"});
  await until(()=>evaluate("document.readyState==='complete' && !!document.querySelector('.edition-switch summary')"),"category switcher");
  assert.equal(await evaluate("document.querySelector('.edition-switch a[hreflang=es]').href"),origin+prefix+"es/categories/engineering/engineering-index.html");
  await evaluate("document.querySelector('.edition-switch summary').click();document.querySelector('.edition-switch a[hreflang=es]').click()");
  await until(()=>evaluate("document.documentElement.lang==='es' && location.pathname.endsWith('/es/categories/engineering/engineering-index.html')"),"switch to equivalent Spanish category");
  await send("Page.navigate",{url:origin+prefix+"pages/about.html"});
  await until(()=>evaluate("document.readyState==='complete' && !!document.querySelector('.edition-switch summary')"),"fallback switcher");
  assert.equal(await evaluate("document.querySelector('.edition-switch a[hreflang=ar]').href"),origin+prefix+"ar/index.html");
  console.log("Edition dropdown: three languages, desktop/mobile, keyboard, equivalent route and fallback passed");

}finally{ws?.close();chrome.kill();await new Promise(r=>{if(chrome.exitCode!==null||chrome.signalCode!==null)r();else{chrome.once("exit",r);setTimeout(r,3000).unref();}});await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true}).catch(()=>{});await rm(fixtureRoot,{recursive:true,force:true});}
