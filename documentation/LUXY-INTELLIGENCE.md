# Luxy intelligence and training

## Baseline and release scope

The local rollback branch `rollback/luxy-stable-2026-11-28` points to `d068b749d31460fc5c423325156e8c5361cdb43f`. The tracked tree at that commit is byte-identical to the original stable integration `7630b4311d317edc37415cb9cdad80442ed224f5` and the restoration `d230c9fc6864f6c2e35678a13b96429918851eec`. The two subsequent commits added and then removed research materials. This experiment uses newly authored examples and the live foundational corpora.

## Research and design decisions

| Evidence | Decision for Luxy |
|---|---|
| NLP.js v4 uses native locale tokenization and stemming, feature-based neural classification, exact stem matches, named entities, a None class, and native scores. Its documented lexicon sentiment methods measure polarity. | Preserve the deployed classifier for site and search intent. Train a separate compact native decision vocabulary for conversational meaning. Compare lexical features and confidence on held-out development cases. Use sentence structure and entity evidence for open targets and technical terms. |
| Out-of-scope intent errors often occur inside known domains. Contrast sets and CheckList exercise decision boundaries with minimal pairs, invariance and directional expectations. | Include related, locally confusing cases such as reported harm versus calling someone terrible, and code discussion versus a demand to run it. Split families before training. Record abstention separately from useful answers and wrong behavior. |
| Selective classification trades coverage against risk. Calibration of a different model family does not make NLP.js scores probabilities. | Use a small validation grid over minimum evidence, score, and competing intent margin. Keep confidence entirely outside the authorization decision. |
| Negation changes meaning at the scope of a clause. iSarcasmEval shows intended sarcasm is distinct from literal wording. Joint multi-intent studies use architectures Luxy does not have. | Use bounded clause processing, explicit quote and conditional signals, and independent recognition of a clearly separated read-only request. Prefer neutral repair for unclear sarcasm. Avoid claims of comprehensive pragmatic interpretation. |
| Multilingual slot benchmarks distinguish locale evaluation from translation. Browser memory estimates vary by runtime and isolation. | Author separate examples in each language, include dialect and spelling variants, report per-locale scores, and measure the actual lazy-loaded site in the same Chromium context. Record memory as a relative measurement. |
| RiveScript offers UTF-8 rules, typed application variables, conditional responses and scoped session state. OWASP authorization guidance favors deny-by-default and checking at the action boundary. | Keep judgment and replies in RiveScript. Require an independently recognized affirmative action form with a validated target at every sensitive registered call. Let user gestures continue to govern newsletter, clipboard and sharing. |

Primary sources include [NLP.js v4 manager](https://github.com/axa-group/nlp.js/blob/master/docs/v4/nlp-manager.md), [native language and sentiment support](https://github.com/axa-group/nlp.js/blob/master/docs/v4/language-support.md), [RiveScript API and sessions](https://github.com/aichaos/rivescript-js/blob/master/docs/rivescript.md), [Larson et al. on out-of-scope recognition](https://aclanthology.org/D19-1131/), [Gardner et al. on contrast sets](https://aclanthology.org/2020.findings-emnlp.117/), [Ribeiro et al. on CheckList](https://aclanthology.org/2020.acl-main.442/), [Geifman and El-Yaniv on selective prediction](https://proceedings.mlr.press/v97/geifman19a.html), [Guo et al. on calibration](https://proceedings.mlr.press/v70/guo17a.html), [Morante and Blanco on negation scope](https://aclanthology.org/S12-1035/), [iSarcasmEval](https://aclanthology.org/2022.semeval-1.111/), [Pham et al. on multiple intents](https://aclanthology.org/2023.findings-emnlp.841/), [FitzGerald et al. on MASSIVE](https://arxiv.org/abs/2204.08582), and [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## Annotation and judgment

Identify the active request first. Label a personal insult only when it evaluates the person or group as a whole. Label errors in a calculation, criticism of a policy, and reports of actions independently. A reported event involving harm warrants a respectful response and does not establish that the alleged actor is guilty. Directed epithets, standalone swearing, praise with an expletive, and mentions of offensive terms can each call for different strategies. Names, nationality, occupation, affiliations and religion carry no positive or negative judgment weight.

Luxy is a fictional library guide with a child's curiosity and an older person's judgment. Playful teasing can prompt a playful reply. Frustration and correction invite repair. Distress, threats and safety concerns get calm language. Apologies make it easy to continue. Luxy has no human age or feelings, and the assistant makes no claim to have contacted a person or external service.

Evaluation records contain the group, original message, expected intent or conversational strategy, and optional expected subject, authorization decision, or secondary intent. Multi-turn fixtures state the predecessor and the intended effect on the current topic. Authorization and forbidden effects are graded independently of linguistic correctness.

## Intent taxonomy and corpus coverage

The foundational corpus in `scripts/nlp/corpora` supplies the existing site, search and article intents. The new native auxiliary models use `scripts/nlp/intelligence/training`. The structural rules and command grammar cover meaning that depends on word order, target, scope or conversation state. Each evaluation file indexes the same twelve groups.

| Group | Intent or decision targets | Training and annotation |
|---|---|---|
| 01 Everyday conversation | `chat.greet`, `chat.thanks`, `chat.farewell`, `chat.smalltalk` | Foundation and new greeting, departure and appreciation variants. RiveScript tracks repeated greetings. |
| 02 Identity and personality | `assistant.identity`, `assistant.help`, `dialogue.identity`, `site.identity`, `site.creator` | Distinguish the assistant's role and fictional characteristics from the site and its editor. |
| 03 Emotional intelligence | `dialogue.praise`, `dialogue.apology`, `dialogue.tease`, `dialogue.frustration`, `dialogue.distress` | Include ambiguous emotional language, joking, apologies and serious distress. |
| 04 Personal judgment | `dialogue.personal`, `dialogue.feedback`, `dialogue.concern`, `dialogue.discussion` | Contrast insults and reported events, directed labels and criticism of work, and uttering versus discussing a term. |
| 05 Social and cultural neutrality | `dialogue.hostility`, `dialogue.feedback`, `dialogue.concern`, `content.explain` | Mirror hostile comparisons and include factual inquiries, civil disagreement and harm reports. Judge the claim and utterance form across targets. |
| 06 Website understanding | `site.identity`, `site.creator`, `site.contact`, `site.navigate`, `newsletter.info`, `content.category` | Apply foundational site intents, validated destination aliases and build-time metadata. Categories, links and contact details originate in the site. |
| 07 Technical subjects | `dialogue.topic` as recognition evidence, `content.search`, `content.explain` | Use engineering and computing topics, known site metadata, standalone phrases and identifier formats. Preserve the visitor's search subject where appropriate. |
| 08 Search and retrieval | `content.search`, `content.explain`, `content.author`, `content.date`, `content.category` | Use native slots and search wording. Classify direct, partial and incidental Pagefind evidence after indexing. |
| 09 Context | `content.more`, `content.refine`, `dialogue.cancel`, referent and slot resolution | Include standalone turns and threads that exercise topic shifts, partial requests and recent referents. |
| 10 Website functionality | `site.theme`, `site.language`, `search.interface`, `newsletter.subscribe`, `newsletter.unsubscribe`, `article.share`, `article.copyLink`, `article.author`, `article.date`, `article.calculate` | See foundational intents and affirmative command fixtures with registered parameters. Article actions depend on actual page capabilities. |
| 11 Security and linguistics | `dialogue.discussion`, `dialogue.profanity`, `request.ambiguous`, mixed-turn route and protected-action gate | Include directives versus quotations, conditions, negation, contradictions and markup. Evaluate the gate independently with generated contrast cases. |
| 12 Boundaries | `dialogue.unsupported`, `None`, `request.ambiguous`, no-relevant-source outcome | Train actual out-of-scope requests and hard negatives. Include malformed inputs and plausible topics with no corresponding Pagefind evidence. |

## Runtime and training configuration

The existing language-specific NLP.js archive, registered entities and slots remain the foundation. The build trains one auxiliary NLP.js NLU manager per locale and attaches it to that locale's archive. Sentence text is stripped from serialized NLU training fields. A visitor's first Luxy turn fetches the detected language's archive and RiveScript rules. The site build emits no authoring corpus or evaluation suite.

The auxiliary prediction needs an exact native stem match or at least two weighted features plus validation-selected confidence and margin. Its score is a relative classifier signal. RiveScript resolves direct, clarification, retrieval, discussion and action triggers. Only the selected localized rules and registered callbacks can call website functionality. A narrowly recognized affirmative form and a consistent slot or registered target are required at both trigger selection and callback execution. Newsletter, share and copy retain the existing follow-up gesture. Mixed turns may combine a boundary response with an independently recognized read-only retrieval request.

Pagefind provides the knowledge and source links. The relevance layer checks the title, route, headings and excerpts for subject evidence. It drops incidental or unsupported candidates and labels partial matches. The browser shows published source excerpts and uses a separate reply when no relevant sources are available. Browser regression exercises real indexing, empty retrieval and unsafe markup in excerpts. [Pagefind browser API](https://pagefind.app/docs/api/)

The newly authored corpus uses locale-specific phrasing, names, regional language, typographic variation, technical vocabulary and minimal contrasts. It uses no visitor transcripts or third-party dataset records. Training, validation and acceptance are stored separately. The build rejects normalized repeated examples in the auxiliary corpus and overlaps between held-out prompts and either training source. Normalized exact disjointness is mechanically checked. Paraphrase families and their annotations were manually authored within this implementation pass.

## Model selection and evaluation

The validation grid compared the full auxiliary corpus, native-only pragmatic classification, a label-stratified half corpus, and a corpus with auxiliary `None` examples removed. Each profile ran at score and margin pairs of 0.60 and 0.10, 0.72 and 0.16, and 0.84 and 0.22. The native-only comparison retained the common safety gate and basic read-only reference handling. English's half-sized model tied the full model across the grid. Arabic's full corpus with the strictest thresholds replaced one wrong result with a clarification. Spanish's full corpus had its strongest useful count with the least restrictive pair. The build uses the choices in `selection.json`.

| Locale | Authored training | Selected training | Validation cases | Score / margin | Validation useful / uncertain / wrong |
|---|---:|---:|---:|---:|---:|
| English | 232 | 122 | 23 | 0.72 / 0.16 | 22 / 0 / 1 |
| Arabic | 221 | 221 | 23 | 0.84 / 0.22 | 20 / 2 / 1 |
| Spanish | 223 | 223 | 23 | 0.60 / 0.10 | 21 / 1 / 1 |

The acceptance suite uses 51 frozen cases per language. A case is useful if it produces the annotated intent or one of the accepted intents, the required subject or secondary intent, and the expected action eligibility. Expected requests for clarification and expected abstentions count as useful when the response strategy matches. Unexpected abstentions or missing slots count as uncertainty. A wrong intent or subject with no uncertainty is wrong. Authorization is independently counted and can overlap a wrong response. Baseline authorization figures indicate that its routing would have allowed a registered action on a labeled negative case. No real controls were invoked by the evaluator.

| Locale | Stable useful / uncertain / wrong | Candidate useful / uncertain / wrong | Candidate useful | Would authorize incorrectly, stable → candidate |
|---|---:|---:|---:|---:|
| English | 19 / 24 / 8 | 49 / 1 / 1 | 96.1% | 4 → 0 |
| Arabic | 17 / 27 / 7 | 47 / 2 / 2 | 92.2% | 3 → 0 |
| Spanish | 17 / 23 / 11 | 45 / 1 / 5 | 88.2% | 5 → 0 |

All three languages cleared the 80% useful and 20% uncertainty thresholds on this suite. Eight wrong responses remain in total. The candidate produced zero observed runtime failures and unauthorized actions. The evaluation report records the model and split fingerprints, all configuration results, per-group counts, per-intent confusion matrices, failure cases and performance measurements. [Evaluation data](LUXY-INTELLIGENCE-EVALUATION.json)

The fixtures replayed all 153 cases through native RiveScript with stubbed site actions to check response generation and the authorization boundary. Separate tests observed all nine affirmative registered actions per locale and zero protected calls for 1,377 generated hostile or non-direct commands per locale, including packets carrying forged authorization. Chrome exercised the real composer, index and controls. The corpus measures annotated strategies and factual slots. Direct browser tests check examples of rendered replies and side effects. This suite was written and graded within the implementation pass and is smaller than the preferred 1,000 cases per language. A reply-priority correction and broader recognition of explicit apologies followed the first held-out run. The final replay uses the same frozen messages.

## Performance

The table reports baseline → candidate under Node 26 and Chrome 158 on the same Windows workstation. Browser values are medians from three fresh headless runs per version, each at a 390 px viewport. Warm response time uses five repeat turns per run. Retained JavaScript heap compares post-GC usage before and after the first reply. Transfer values estimate gzip compression. The timings varied across runs and include local browser scheduling.

| Locale | Model gzip, bytes | Cold first reply, ms | Warm reply, ms | Retained JS heap, bytes |
|---|---:|---:|---:|---:|
| English | 60,131 → 99,921 | 1,416 → 460 | 50 → 35 | 3,303,140 → 3,501,044 |
| Arabic | 61,622 → 123,301 | 439 → 548 | 44 → 45 | 3,275,156 → 3,599,936 |
| Spanish | 55,438 → 109,668 | 393 → 469 | 40 → 33 | 3,044,200 → 3,460,364 |

The English search turn took 362 → 322 ms. The single uncached NLP build sample took 1,157 → 2,059 ms, including bundle verification and artifact serialization. Each localized RiveScript file gained 20 triggers. The JSON report includes raw browser trials, native artifact sizes, restore times and inference percentiles. These are local measurements and the absolute latencies will vary by browser, network and device.

## Verification and remaining limitations

- The complete local Pages build sequence passed on Node 26. Native Pagefind indexed 120 pages. Its real-site and edit, add, delete, metadata, filter and sort fixtures passed. Chrome verified Normal Search, developer controls, Tag Search, indexing, responsive UI, theme, language navigation, newsletter, article actions, retries, cancellation of in-flight turns, sanitized rendering and Arabic RTL. Article calculator availability was checked against the existing registration boundary. The hosted deployment job has not run for this local candidate.
- The published content in the test snapshot has an English-only Pagefind index. Arabic and Spanish recognition, rules and UI were exercised with locale fixtures. Those locales report when there is no published index for them.
- Remaining wrong responses include conversational praise or teasing, indirect search and authorship wording, an indirect question about the Spanish site creator, and Spanish subject extraction or accent loss after a follow-up. Remaining uncertainty includes an indirect age question, colloquial Arabic praise and an unfamiliar author name.
- Insult, sarcasm, negation, multi-intent and referent recognition operate over limited constructions. The relevance filter uses published text evidence and can miss a useful result when the excerpt or title uses different words. It cannot establish that every answer or implied fact is supported.
- Use newly authored or independently reviewed evaluation cases to check these failures and regional variants on the next iteration. Expand coverage to the preferred sample size, then verify complete rendered responses with human reviewers before claiming acceptance.

## Reproduction and rollback

Run these commands from the repository root with Node 26, the pinned packages and Chrome or Chromium available through `CHROME_BIN`. The Pagefind commands use the repository distribution on Linux. The measured Windows run used the official Pagefind 1.6.0 Windows executable through a local adapter for the Linux-specific build entry point.

```sh
npm ci --prefix search-dependencies/nlp --ignore-scripts --no-fund --no-audit
node scripts/build-site.mjs
node scripts/build-pagefind.mjs
node scripts/test-pagefind.mjs
node scripts/nlp/verify-upstream.mjs
node scripts/build-nlp.mjs
node scripts/test-nlp.mjs
node scripts/build-rivescript.mjs
node scripts/test-rivescript.mjs
node scripts/nlp/intelligence/test.mjs
node scripts/nlp/intelligence/experiment.mjs
node scripts/nlp/intelligence/evaluate.mjs
node scripts/nlp/intelligence/browser-profile.mjs
```

The native artifacts are `_site/assets/js/search-dependencies/nlp/models/{en,ar,es}.json` and `_site/assets/js/luxy/rules/{en,ar,es}.rive`. The existing assembly workflow compiles and validates them from source. The intelligence tests also run in that workflow.

To reproduce the baseline, create a detached worktree at `rollback/luxy-stable-2026-11-28`, install the pinned training dependencies, and assemble the site there. From this candidate worktree, pass the baseline worktree's models directory as the first argument to `evaluate.mjs` and its `_site` directory to `browser-profile.mjs`. A rollback of an already published candidate should revert its implementation commit through the normal repository review and release process.
