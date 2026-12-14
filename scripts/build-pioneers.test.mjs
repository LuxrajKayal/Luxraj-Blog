import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildPioneers, renderAll } from "./build-pioneers.mjs";
const master=JSON.parse(await readFile(new URL("../site/settings/pioneers.json",import.meta.url),"utf8"));
test("366 dates, directory, fallback, escaping and navigation",()=>{
  const pages=renderAll(master);
  assert.equal(pages.size,367);
  const authorLink='<a href="../authors/@LuxrajKayal.html">Luxraj Kayal (Subrata)</a>';
  for(const [key,record] of Object.entries(master.pioneers)){
    const expected=[record.attribution.text,record.attribution.modificationDetails].reduce((n,v)=>n+v.split("Luxraj Kayal (Subrata)").length-1,0);
    assert.equal(pages.get(key+".html").split(authorLink).length-1,expected);
    assert.ok(!pages.get(key+".html").includes("Luxraj Kayal (Subrata Kayal)"));
  }
  assert.ok(pages.has("02-29.html"));
  assert.match(pages.get("01-01.html"),/href="12-31.html"/);
  assert.match(pages.get("12-31.html"),/href="01-01.html"/);
  assert.equal((pages.get("pioneer-attributions.html").match(/href="\d{2}-\d{2}\.html"/g)||[]).length,366);
  for(const [name,html] of pages){
    assert.ok(html.includes('href="../assets/css/tokens.css"'));
    assert.ok(html.includes('href="attributions.css"'));
    assert.ok(html.includes('src="attributions.js"'));
    assert.ok(!/<!-- SHARED:|assets\/js\/main\.js|<style\b/.test(html));
    if(name!=="pioneer-attributions.html"){
      for(const id of ["pioneer-name","pioneer-portrait","pioneer-birth-date","pioneer-contribution","pioneer-quote","pioneer-articles","pioneer-attribution"])
        assert.equal(html.split('id="'+id+'"').length,2);
    }
  }
  assert.equal((pages.get("pioneer-attributions.html").match(/data-month-panel/g)||[]).length,12);
  const d=structuredClone(master);
  d.pioneers["01-01"].name='<script>alert("x")</script>';
  d.pioneers["01-01"].articles=["categories/engineering/electrical/standard-article/example.html"];
  const html=renderAll(d).get("01-01.html");
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes('data-article-path="pages/pioneer-tribute.html"'));
  assert.ok(html.includes('data-article-path="categories/engineering/electrical/standard-article/example.html"'));
  d.pioneers["01-01"].articles=["categories/engineering/electrical/custom-article/example.html"];
  assert.ok(renderAll(d).get("01-01.html").includes('data-article-path="categories/engineering/electrical/custom-article/example.html"'));
  d.pioneers["01-01"].articles=["../unsafe.html"];
  assert.throws(()=>renderAll(d));
});
test("first build, no-op rerun, one record edit, invalid input",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"pioneers-"));
  try{
    await mkdir(path.join(dir,"settings"));
    const file=path.join(dir,"settings","pioneers.json");
    await writeFile(file,JSON.stringify(master));
    assert.deepEqual(await buildPioneers(dir),{created:367,updated:0,unchanged:0});
    assert.deepEqual(await buildPioneers(dir),{created:0,updated:0,unchanged:367});
    const generated=path.join(dir,"pioneers","01-01.html");
    const assigned=(await readFile(generated,"utf8")).replace("<head>",'<head>\n  <meta name="luxraj:page-id" content="LUX_EN-ATTRIBUTION-SITE-PIONEERS-01_01-01">');
    await writeFile(generated,assigned);
    assert.deepEqual(await buildPioneers(dir),{created:0,updated:0,unchanged:367});
    const d=structuredClone(master);d.pioneers["01-01"].quote+=" test";
    await writeFile(file,JSON.stringify(d));
    assert.deepEqual(await buildPioneers(dir),{created:0,updated:1,unchanged:366});
    assert.match(await readFile(generated,"utf8"),/LUX_EN-ATTRIBUTION-SITE-PIONEERS-01_01-01/);
    delete d.pioneers["02-29"];await writeFile(file,JSON.stringify(d));
    await assert.rejects(()=>buildPioneers(dir));
  }finally{await rm(dir,{recursive:true,force:true})}
});
