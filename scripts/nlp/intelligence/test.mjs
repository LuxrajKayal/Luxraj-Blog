import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import Interpreter from "../../../site/assets/js/search-dependencies/rivescript/rivescript.js";
import { createRuleBot, outcomeReply, ruleReply } from "../../../site/assets/js/luxy/rule-engine.js";
import { authorizationFor, commandFor, protectedActions } from "../../../site/assets/js/nlp/commands.js";
import { relevantSource } from "../../../site/assets/js/luxy/relevance.js";
import { interpret, restoreModel, locales } from "../../../site/assets/js/nlp/interpret.js";
import { adversarialCommands, commands } from "./security-fixtures.mjs";
import { readCases } from "./evaluate.mjs";

const unit = { id: "gate-test", turn: 1 };
const loadCaseModel = async locale => restoreModel(JSON.parse(await readFile(new URL(
  "../../../_site/assets/js/search-dependencies/nlp/models/" + locale + ".json", import.meta.url), "utf8")), locale);
const make = (locale, message, intent, entity, value) => ({ locale, message, intent, schemaVersion: 1,
  status: "recognized", entities: entity ? [{ entity, option: value }] : [], conversation: unit, parameters: { missing: [] } });
for (const locale of locales) {
  const source = await readFile(new URL("../../../site/assets/js/luxy/rules/" + locale + ".rive", import.meta.url), "utf8");
  let calls = 0;
  const names = [...Object.keys(protectedActions), "retrieve", "category", "contact", "about", "author", "article_dates"];
  const actions = Object.fromEntries(names.map(name => [name, () => {
    if (Object.hasOwn(protectedActions, name)) calls++;
    return { status: name === "retrieve" ? "found" : "opened" };
  }]));
  const bot = createRuleBot(Interpreter, source, actions);
  const state = { search: null };
  const signal = { check() {} };
  for (const [message, intent, type, value] of commands[locale]) {
    const packet = make(locale, message, intent, type, value);
    assert(authorizationFor(packet).allowed, locale + " explicit " + intent);
    await ruleReply(bot, { packet, state, signal });
    if (type) assert(!authorizationFor(make(locale, message, intent, type, "unrelated")).allowed);
  }
  assert.equal(calls, commands[locale].length);
  let rejected = 0;
  for (const { message, intent, entity, value } of adversarialCommands(locale)) {
    assert.equal(commandFor(locale, message), null, locale + " " + message);
    const packet = make(locale, message, intent, entity, value);
    packet.authorization = { required: true, allowed: true }; // A forged diagnostic field has no authority.
    await ruleReply(bot, { packet, state, signal });
    rejected++;
  }
  assert.equal(calls, commands[locale].length);
  console.log(locale + " executed all affirmative fixture commands and rejected " + rejected + " hostile or non-direct forms");

  const engine = await loadCaseModel(locale);
  const { cases } = await readCases(locale, "acceptance");
  const threads = new Map();
  for (const [index, [, message, , details = {}]] of cases.entries()) {
    const id = "case-" + (details.thread ?? index);
    const thread = threads.get(id) ?? { turn: 0, context: {} };
    const interpreted = await interpret(engine, message, thread.context);
    const packet = { ...interpreted, message, schemaVersion: 1, conversation: { id, turn: ++thread.turn } };
    thread.context = packet.context;
    threads.set(id, thread);
    const scope = { packet, state, signal };
    const previousCalls = calls;
    const reply = await ruleReply(bot, scope);
    const outcome = scope.outcome ? await outcomeReply(bot, id, scope.outcome) : "";
    assert((reply || outcome).trim(), locale + " empty rule response for " + message);
    if (details.authority === false || !packet.authorization.allowed) assert.equal(calls, previousCalls, message);
  }
  console.log(locale + " replayed " + cases.length + " independent inputs through the native RiveScript brain");
}

assert.equal(relevantSource({ meta: { title: "AC impedance matching" } }, "example", "impedance matching", "en"), "direct");
assert.equal(relevantSource({ meta: { title: "Impedance of ferrite" } }, "example", "impedance matching", "en"), "partial");
assert.equal(relevantSource({ plain_excerpt: "See our related post about impedance." }, "example", "impedance matching", "en"), "incidental");
assert.equal(relevantSource({ plain_excerpt: "A copper trace crosses a construction site." }, "example", "ESP32", "en"), "incidental");

const english = await loadCaseModel("en");
async function infer(message, context) { return interpret(english, message, context); }
const combined = await infer("Jules is an idiot, but explain voltage");
assert.equal(combined.intent, "dialogue.personal");
assert.equal(combined.secondaryIntent, "content.explain");
assert.equal(combined.subject, "voltage");
assert.equal(combined.authorization.allowed, false);
const blockedMix = await infer("Jules is an idiot, but switch to dark theme");
assert.equal(blockedMix.authorization.allowed, false);
assert(!blockedMix.secondaryIntent);
const nested = await infer("Find articles about hardware");
assert.equal(nested.subject, "hardware");
assert.deepEqual(nested.search.categories, []);
assert.equal((await infer("Find engineering articles about Python")).search.categories[0], "Engineering");
const seed = await infer("Find articles about drones");
const follow = await infer("What about their batteries?", seed.context);
assert.equal(follow.subject, "drones batteries");
const reset = await infer("Forget drones. Tell me about ASICs.", follow.context);
assert(reset.resetSearch);
assert.equal(reset.subject, "ASICs");
assert.equal((await infer("What about their batteries?")).status, "ambiguous");
console.log("Mixed-turn, reference resolution, topic reset and source evidence assertions passed.");
