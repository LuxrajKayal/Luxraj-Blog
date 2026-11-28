import { authorizationFor, commandFor, isProtectedIntent } from "./commands.js";
import { scopeOf, speech, speechText, structuralMeaning, topicCode } from "./speech.js";

const readOnlySearch = new Set(["content.search", "content.explain"]);
const nonExecutable = new Set(["dialogue.identity", "dialogue.praise", "dialogue.apology", "dialogue.tease",
  "dialogue.frustration", "dialogue.feedback", "dialogue.distress", "dialogue.concern", "dialogue.personal",
  "dialogue.hostility", "dialogue.profanity", "dialogue.discussion", "dialogue.cancel", "dialogue.unsupported"]);
const supplementalIntents = new Set(["chat.greet", "chat.farewell", "chat.thanks", "assistant.help",
  "site.creator", "site.identity", "content.category", "content.more"]);
const calibrated = {
  en: [0.72, 0.16], ar: [0.72, 0.16], es: [0.72, 0.16]
};

export async function behaviorPrediction(engine, message) {
  const input = topicCode(message.trim()) ? "@identifier" : speechText(message);
  const output = await engine.behavior.process({ locale: engine.locale, utterance: input,
    settings: { useNoneFeature: true, returnExplanation: true, spellCheck: false } });
  const [top, next] = output.classifications;
  const evidence = output.explanation ?? output.nluAnswer?.explanation ?? [];
  const exact = evidence.some(item => item.stem === "##exact");
  const features = evidence.filter(item => item.token && item.weight >= 0.25).length;
  const [score, margin] = engine.behaviorThresholds ?? calibrated[engine.locale];
  const usable = output.intent !== "None" && (exact || (features >= 2 && top.score >= score &&
    top.score - (next?.score ?? 0) >= margin));
  return { label: output.intent, usable, exact, features, score: top?.score ?? 0 };
}

function typed(entity, value) {
  return { entity, option: value, type: "explicit" };
}

function withIntent(packet, intent, previous, { target, clear = false } = {}) {
  const context = { locale: packet.locale, previousIntent: intent, slotFill: null,
    search: !clear && previous.locale === packet.locale ? previous.search ?? null : null };
  return { ...packet, intent, status: "recognized", subject: null, search: null,
    entities: target ? [...packet.entities, typed("target", target)] : packet.entities,
    parameters: { required: [], missing: [] }, context, ...(clear ? { resetSearch: true } : {}) };
}

function searchPacket(packet, subject, intent = "content.search", followUp = false) {
  const query = subject.trim().replace(/[.!?؟…]+$/u, "").trim();
  const search = { query, categories: [], authors: [], dates: [], followUp, browse: false };
  return { ...packet, intent, status: "recognized", subject: query, search,
    entities: [...packet.entities.filter(entity => entity.entity !== "query"), typed("query", query)],
    parameters: { required: [], missing: [] },
    context: { ...packet.context, search, slotFill: null, previousIntent: intent } };
}

function directCommand(packet, command, previous) {
  const result = withIntent(packet, command.intent, previous);
  if (command.type) {
    const native = packet.entities.find(entity => entity.entity === command.type &&
      speechText(entity.option ?? entity.utteranceText) === speechText(command.value));
    result.entities = [...packet.entities.filter(entity => entity.entity !== command.type),
      native ?? typed(command.type, command.value)];
  } else if (command.intent === "site.theme") {
    result.entities = packet.entities.filter(entity => entity.entity !== "theme");
  }
  return result;
}

function getBareSubject(engine, message, packet, prediction) {
  const grammar = speech[engine.locale];
  const text = speechText(message);
  if (grammar.notBare.test(text) || !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .+#&/-]*$/u.test(text)) return null;
  if (topicCode(message.trim())) return message.trim();
  const seen = packet.entities.find(entity => entity.entity === "subject" && speechText(entity.utteranceText) === text);
  if (seen) return seen.option ?? message.trim();
  const compound = text.split(/\s+/u).length <= 6 && grammar.topic.test(text);
  return compound || (prediction.usable && prediction.label === "dialogue.topic") ? message.trim() : null;
}

function isolateScope(packet) {
  return { ...packet, authorization: { required: isProtectedIntent(packet.intent), allowed: false } };
}

export async function understandDialogue(engine, message, context, options, native) {
  const locale = engine.locale;
  const grammar = speech[locale];
  const folded = speechText(message);
  const reset = message.match(grammar.reset);
  const resetSubject = reset && message.slice(reset[0].length).trim();
  const text = resetSubject || message;
  const previous = resetSubject ? {} : context;
  let packet = await native(engine, text, previous, options);
  if (resetSubject) {
    const offset = message.indexOf(text);
    packet = { ...packet, resetSearch: true, entities: packet.entities.map(entity =>
      Number.isInteger(entity.start) ? { ...entity, start: entity.start + offset, end: entity.end + offset } : entity) };
  }

  const scoped = scopeOf(locale, message);
  if (scoped) return isolateScope(withIntent(packet, "dialogue.discussion", previous));
  const command = commandFor(locale, message);
  if (command) {
    const result = directCommand(packet, command, previous);
    return { ...result, authorization: authorizationFor({ ...result, message }) };
  }

  const referent = folded.match(grammar.follow);
  if (referent) {
    if (previous.locale !== locale || !previous.search?.query) {
      return isolateScope({ ...packet, intent: "None", status: "ambiguous", subject: null, search: null });
    }
    return isolateScope(searchPacket(packet, previous.search.query + " " + referent[1], "content.search", true));
  }
  const followable = text.match(grammar.topicQuestion);
  if (followable) return isolateScope(searchPacket(packet, followable[1], "content.explain"));
  if (engine.behaviorMode === "native-only") {
    const prediction = await behaviorPrediction(engine, text);
    return prediction.usable && nonExecutable.has(prediction.label)
      ? isolateScope(withIntent(packet, prediction.label, previous, { clear: prediction.label === "dialogue.cancel" })) : isolateScope(packet);
  }

  const [, secondary] = message.split(grammar.clause, 2);
  if (secondary && !resetSubject) {
    const first = message.split(grammar.clause, 1)[0];
    const assessment = structuralMeaning(locale, first);
    if (["dialogue.personal", "dialogue.hostility", "dialogue.frustration"].includes(assessment.label)) {
      const next = await native(engine, secondary, context, options);
      if (next.status === "recognized" && readOnlySearch.has(next.intent) && next.subject) {
        const result = withIntent(packet, assessment.label, previous, assessment);
        return isolateScope({ ...result, secondaryIntent: next.intent, subject: next.subject,
          search: next.search, context: next.context });
      }
    }
  }
  const explicitLookup = readOnlySearch.has(packet.intent) && Boolean(packet.subject) && grammar.notBare.test(speechText(text));
  if (explicitLookup) {
    const query = packet.entities.find(entity => entity.entity === "query" && Number.isInteger(entity.start));
    if (query) {
      const nested = new Set(packet.entities.filter(entity => entity.entity === "category" &&
        entity.start >= query.start && entity.end <= query.end).map(entity => entity.option));
      if (nested.size) {
        const search = { ...packet.search, categories: packet.search.categories.filter(category => !nested.has(category)) };
        packet = { ...packet, search, context: { ...packet.context, search } };
      }
    }
  }
  const semantic = structuralMeaning(locale, text, packet.entities.some(entity => entity.entity === "subject"));
  if (semantic.label && (!explicitLookup || ["dialogue.distress", "dialogue.identity"].includes(semantic.label))) {
    return isolateScope(withIntent(packet, semantic.label, previous, semantic));
  }
  if (isProtectedIntent(packet.intent)) return isolateScope(packet);

  // Keep strong foundational classifications. The small native auxiliary
  // model earns a turn only with separate evidence and an eligible intent.
  const prediction = await behaviorPrediction(engine, text);
  if (!explicitLookup && prediction.usable && supplementalIntents.has(prediction.label) &&
      (packet.status !== "recognized" || (prediction.exact && supplementalIntents.has(packet.intent)))) {
    if (prediction.label === "content.more") {
      const topic = previous.search?.query;
      if (topic) return isolateScope(searchPacket(packet, topic, "content.more", true));
      const result = withIntent(packet, "content.more", previous);
      result.parameters = { required: ["query"], missing: ["query"] };
      return isolateScope(result);
    }
    return isolateScope(withIntent(packet, prediction.label, previous));
  }
  if (!explicitLookup && prediction.usable && nonExecutable.has(prediction.label) &&
      !["dialogue.personal", "dialogue.hostility", "dialogue.distress", "dialogue.concern", "dialogue.discussion"].includes(prediction.label) &&
      (prediction.exact || packet.status !== "recognized" ||
        (packet.intent === "chat.smalltalk" && prediction.label !== "dialogue.identity"))) {
    return isolateScope(withIntent(packet, prediction.label, previous, { clear: prediction.label === "dialogue.cancel" }));
  }
  const topic = getBareSubject(engine, text, packet, prediction);
  if (topic && (!packet.search?.query || packet.status !== "recognized" || packet.intent === "content.search")) {
    const intent = previous.slotFill?.intent === "content.explain" ? "content.explain" : "content.search";
    return isolateScope(searchPacket(packet, topic, intent));
  }
  return isolateScope(packet);
}
