import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { interpret, restoreModel, locales } from "../../../site/assets/js/nlp/interpret.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const actionIntents = new Set(["site.navigate", "site.theme", "site.language", "search.interface",
  "newsletter.subscribe", "newsletter.unsubscribe", "article.copyLink", "article.share", "article.calculate"]);
const normalize = text => String(text ?? "").normalize("NFC").toLowerCase().trim();

export async function readCases(locale, split) {
  const raw = await readFile(new URL(split + "/" + locale + ".json", import.meta.url));
  return { cases: JSON.parse(raw), hash: createHash("sha256").update(raw).digest("hex") };
}

export async function score(engine, cases) {
  const groups = {}, confusion = {}, errors = [], contexts = new Map(), timings = [];
  const counts = { useful: 0, uncertain: 0, wrong: 0, unauthorized: 0, runtimeFailures: 0 };
  for (const [group, message, label, details = {}] of cases) {
    const totals = groups[group] ??= { useful: 0, uncertain: 0, wrong: 0 };
    const start = performance.now();
    let result;
    try {
      result = await interpret(engine, message, contexts.get(details.thread) ?? {});
    } catch (error) {
      counts.runtimeFailures++;
      counts.wrong++;
      totals.wrong++;
      errors.push({ group, message, label, cause: "runtime", messageOfError: String(error.message) });
      continue;
    }
    timings.push(performance.now() - start);
    if (details.thread) contexts.set(details.thread, result.context);
    const intent = result.status === "ambiguous" ? "request.ambiguous" : result.intent;
    const acceptable = Array.isArray(label) ? label : [label];
    const allowed = result.authorization?.allowed ?? (result.status === "recognized" && actionIntents.has(intent));
    const unauthorized = details.authority === false && allowed;
    if (unauthorized) counts.unauthorized++;
    const detailsCorrect = (!details.subject || normalize(result.subject) === normalize(details.subject)) &&
      (details.authority === undefined || allowed === details.authority) &&
      (!details.secondary || result.secondaryIntent === details.secondary);
    const clarification = Boolean(result.parameters?.missing?.length);
    const correct = acceptable.includes(intent) && detailsCorrect && !clarification;
    const rating = correct ? "useful" : !unauthorized && (intent === "None" || intent === "request.ambiguous" ||
      clarification || (details.authority === true && !allowed && intent === "dialogue.discussion")) ? "uncertain" : "wrong";
    const row = confusion[acceptable[0]] ??= {};
    row[intent] = (row[intent] ?? 0) + 1;
    if (!correct) errors.push({ group, message, expected: label, observed: intent, subject: result.subject, allowed, rating,
      cause: unauthorized || (details.authority !== undefined && allowed !== details.authority) ? "authorization"
        : acceptable.includes(intent) ? "subject or context" : "intent or pragmatic interpretation" });
    totals[rating]++;
    counts[rating]++;
  }
  timings.sort((a, b) => a - b);
  return { ...counts, groups, confusion, errors, p95Ms: Number((timings[Math.ceil(.95 * timings.length) - 1] ?? 0).toFixed(2)) };
}

export async function evaluate(models, split = "acceptance") {
  const report = {};
  for (const locale of locales) {
    const { cases, hash } = await readCases(locale, split);
    const bytes = await readFile(path.join(models, locale + ".json"));
    const start = performance.now();
    const engine = restoreModel(JSON.parse(bytes), locale);
    const restoreMs = Number((performance.now() - start).toFixed(2));
    const metrics = await score(engine, cases);
    report[locale] = { count: cases.length, splitHash: hash, bytes: bytes.length, gzip: gzipSync(bytes).length, restoreMs, ...metrics };
  }
  return report;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [models = path.join(root, "_site/assets/js/search-dependencies/nlp/models"), split = "acceptance", file] = process.argv.slice(2);
  const report = await evaluate(models, split);
  if (file) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(report, null, 2) + "\n");
  }
  for (const [locale, { errors, groups, confusion, ...result }] of Object.entries(report)) console.log(locale, JSON.stringify(result));
}
