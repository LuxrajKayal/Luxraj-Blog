// Select acceptance thresholds on validation only. Run from the repository
// root after assembling the site. Output is for review, never a runtime input.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { restoreModel, locales } from "../../../site/assets/js/nlp/interpret.js";
import { readCases, score } from "./evaluate.mjs";
import { readTraining, stratifiedHalf, trainBehavior } from "./data.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const models = path.join(root, "_site/assets/js/search-dependencies/nlp/models");
const output = process.argv[2] ?? path.join(root, "search-dependencies/nlp/.model-cache/intelligence-experiment.json");
const thresholds = [[0.60, 0.10], [0.72, 0.16], [0.84, 0.22]];
const report = {};
for (const locale of locales) {
  const payload = JSON.parse(await readFile(path.join(models, locale + ".json"), "utf8"));
  const { cases } = await readCases(locale, "validation");
  const source = await readTraining(locale);
  const samples = Object.values(source).flat().length;
  const small = stratifiedHalf(source);
  const noNegatives = Object.fromEntries(Object.entries(source).filter(([key]) => key !== "None"));
  const profiles = [
    { name: "full with structural evidence", behavior: await trainBehavior(locale, source), samples },
    { name: "native-only pragmatic", behavior: await trainBehavior(locale, source), samples, mode: "native-only" },
    { name: "stratified half corpus", behavior: await trainBehavior(locale, small), samples: Object.values(small).flat().length },
    { name: "no contrastive None examples", behavior: await trainBehavior(locale, noNegatives),
      samples: Object.values(noNegatives).flat().length }
  ];
  const runs = [];
  for (const profile of profiles) {
    for (const gate of thresholds) {
      // NLP.js converts serialized NER patterns in place on import.
      const engine = restoreModel(structuredClone({ ...payload, behavior: profile.behavior }));
      engine.behaviorThresholds = gate;
      engine.behaviorMode = profile.mode;
      const result = await score(engine, cases);
      runs.push({ profile: profile.name, gate, samples: profile.samples,
        auxiliaryBytes: Buffer.byteLength(JSON.stringify(profile.behavior)), ...result });
    }
  }
  report[locale] = runs;
  console.log(locale, runs.map(({ profile, gate, useful, uncertain, wrong, unauthorized, samples }) =>
    ({ profile, gate, useful, uncertain, wrong, unauthorized, samples })));
}
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + "\n");
