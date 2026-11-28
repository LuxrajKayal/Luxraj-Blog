import { readFile } from "node:fs/promises";
import { createNlp } from "../../../site/assets/js/search-dependencies/nlp/nlpjs.js";
import { ambiguous, negatives } from "../corpora/entities.mjs";

const canonical = text => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const read = async (split, locale) => JSON.parse(await readFile(new URL(split + "/" + locale + ".json", import.meta.url), "utf8"));
export const readTraining = locale => read("training", locale);
export const stratifiedHalf = training => Object.fromEntries(
  Object.entries(training).map(([label, rows]) => [label, rows.filter((_, index) => index % 2 === 0)])
);
export const readSelection = async () => JSON.parse(await readFile(new URL("selection.json", import.meta.url), "utf8"));

export async function validateData(locale, foundational, training) {
  const seen = new Map();
  for (const [label, family] of Object.entries(training)) {
    if (!Array.isArray(family) || !family.length) throw new Error("Empty training family: " + label);
    for (const example of family) {
      const key = canonical(example);
      if (!key || seen.has(key)) throw new Error(locale + " duplicate or empty training example: " + example);
      seen.set(key, "training");
    }
  }
  for (const entry of [...Object.values(foundational).flat(), ...ambiguous[locale], ...negatives[locale]]) {
    seen.set(canonical(entry), "training");
  }
  for (const split of ["validation", "acceptance"]) {
    const groups = new Set();
    for (const [group, message] of await read(split, locale)) {
      const key = canonical(message);
      if (!key || seen.has(key)) throw new Error(locale + " split overlap (" + split + "): " + message);
      seen.set(key, split);
      groups.add(group);
    }
    if (groups.size !== 12) throw new Error(locale + " evaluation does not cover all twelve groups");
  }
}

export async function trainBehavior(locale, training) {
  const nlp = createNlp([locale]);
  for (const [intent, examples] of Object.entries(training)) {
    for (const message of examples) nlp.nluManager.add(locale, message, intent);
  }
  await nlp.train();
  const manager = nlp.nluManager.toJSON();
  manager.domainManagers[locale].sentences = [];
  manager.extraSentences = [];
  return manager;
}
