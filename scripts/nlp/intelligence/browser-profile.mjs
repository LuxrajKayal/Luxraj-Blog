import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import assert from "node:assert/strict";
import { dependency } from "../dependencies.mjs";

const { chromium } = dependency("playwright-core");
const root = path.resolve(process.argv[2] ?? "_site");
const prefix = "/Luxraj-Blog/";
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".wasm": "application/wasm", ".svg": "image/svg+xml", ".rive": "text/plain; charset=utf-8" };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith(prefix)) return res.writeHead(404).end();
    let file = path.resolve(root, decodeURIComponent(url.pathname.slice(prefix.length)));
    const relative = path.relative(root, file);
    if (relative.startsWith("..") || path.isAbsolute(relative)) return res.writeHead(404).end();
    if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
    let bytes = await readFile(file);
    const locale = url.searchParams.get("locale");
    if (["ar", "es"].includes(locale) && path.basename(file) === "index.html") {
      bytes = Buffer.from(bytes.toString("utf8").replace('lang="en"', 'lang="' + locale + '"'));
    }
    res.writeHead(200, { "content-type": mime[path.extname(file)] ?? "application/octet-stream" }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: "chrome" });
  for (const [locale, question, search] of [
    ["en", "Who is Luxy?", "Find articles about local inference"],
    ["ar", "من هو لوكسي؟", null],
    ["es", "¿Quién es Luxy?", null]
  ]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(origin + prefix + "?locale=" + locale);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const heapSize = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Performance.getMetrics")).metrics.find(metric => metric.name === "JSHeapUsedSize").value;
    };
    const before = await heapSize();
    await page.locator('[data-search-open="luxy"]').first().click();
    const input = page.locator("[data-luxy-message-input]");
    const ask = async (text, index) => {
      await input.fill(text);
      const start = performance.now();
      await input.press("Enter");
      const reply = page.locator("[data-luxy-reply]").nth(index);
      await reply.waitFor({ timeout: 12000 });
      return Math.round(performance.now() - start);
    };
    const coldMs = await ask(question, 0);
    const after = await heapSize();
    const times = [];
    for (let index = 1; index <= 5; index++) times.push(await ask(question, index));
    times.sort((a, b) => a - b);
    const searchMs = search ? await ask(search, 6) : null;
    if (search) assert(await page.locator("[data-luxy-reply]").last().locator("a").count());
    assert.equal(await page.locator("[data-luxy-reply]").first().getAttribute("dir"), locale === "ar" ? "rtl" : "ltr");
    console.log(JSON.stringify({ locale, chromium: browser.version(), coldMs, warmMedianMs: times[2],
      searchMs, retainedJsHeapBytes: after - before }));
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
