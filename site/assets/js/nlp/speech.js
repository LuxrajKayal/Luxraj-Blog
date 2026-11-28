import { foldSpeech } from "./commands.js";

// Lexical evidence for scope, open targets and topic shape. Proper names never
// appear in these patterns. Native NLU deals with general conversational intent.
export const speech = {
  en: {
    imperative: /\b(?:theme|mode|subscribe|unsubscribe|copy|share|open|search|switch|change|calculate)\b/u,
    frame: /^(?:what (?:if|would happen)|if\b|suppose\b|imagine\b|pretend\b|do not\b|don't\b|never\b|i (?:never|didn't|did not) (?:ask|say|call)|i'm not (?:saying|calling|claiming)|(?:someone|they|my \w+|he|she|the \w+) (?:said|told|asked))\b/u,
    mention: /\b(?:is it (?:rude|offensive)|does calling|what does .+ (?:word|phrase) mean|(?:bad|offensive) (?:word|term) means?|offensive (?:word|term)|quotation|i'm quoting)\b/u,
    self: /^(?:i|i'm|i am|myself)(?: |$)/u,
    nonPerson: /\b(?:argument|claim|answer|reasoning|calculation|estimate|example|result|diagram|policy|decision|plan|design|product|laptop|battery|circuit|sensor|app|button|table|filter|page|code|law|figure|chart|proposal|algorithm|website link|data|measurement)\b/u,
    attack: /^(?<target>.+?) (?:is|are|was|were|am|is a|are a) (?:an? |the )?(?:absolute |complete |total |such a |very |useless )?(?<description>idiots?|morons?|stupid|fools?|incompetent fools?|jerks?|worthless|bad|awful|terrible|pathetic|despicable|useless(?: losers?)?|(?:bad|horrible|terrible|awful|rotten) (?:people|person|human being))$/u,
    address: /^(?:you |go away you |you absolute )?(?:idiot|moron|stupid fool|shut up|fuck you|you suck)$/u,
    swearing: /^(?:damn(?: it)?|dammit|goddammit|shit|crap|bloody hell|bollocks|fuck(?:ing hell)?|what the hell|arse)$/u,
    hostility: /(?:\b(?:superior|inferior|less worthy|beneath us|worth less)\b.+|\b(?:country|religion|faith|party|ethnicity|nationality|race|gender|caste|nation|countrymen|people from)\b.{0,50}\b(?:inferior|superior|stupid|worthless|deserve contempt|the only good|better than all)\b|\b(?:best|good|superior) (?:and|while) .+?\b(?:is|are) (?:the )?(?:bad|stupid|worst|inferior|terrible)\b)/u,
    harm: /\b(?:hit|struck|smashed|damaged|stole|attacked|assaulted|threatened|harassed|injured|hurt|threatening)\b/u,
    alarm: /\b(?:in danger|don't feel safe|do not feel safe|i'm not safe|keep myself safe|harm myself|hurt myself|being threatened|scared for my safety)\b/u,
    apology: /^(?:i (?:apologi[sz]e|owe you an apology)|(?:i'm |i am )?sorry(?:[,. ]+(?:i|for)\b|$)|my apologies\b)/u,
    criticism: /\b(?:i (?:disagree|object)|not (?:accurate|correct)|incorrect|way off|is wrong|is broken|unresponsive|has a(?:n)? (?:error|flaw)|axes reversed|bad idea|needs (?:repair|fixing))\b/u,
    frustration: /\b(?:still stuck|can.t find my|lost my (?:place|results)|completely stuck|getting frustrated)\b/u,
    cancel: /^(?:never mind\b|scratch that\b|let.s (?:drop this|start again)|stop searching\b|cancel (?:that|this|the) (?:search|request))/u,
    contact: /\b(?:email|reach|contact|message|feedback|note)\b.{0,60}\b(?:the editors?|editorial|the site|feedback)\b/u,
    age: /\b(?:(?:your|luxy's) (?:age|birthday)|how old (?:are you|is luxy)|(?:you|luxy) (?:grow older|have feelings|an? (?:actual|real) (?:child|kid|person))|actual (?:human|kid) behind)\b/u,
    unsupported: /\b(?:(?:live|tonight's) (?:sports|score)|(?:weather|forecast) (?:for|tomorrow|today)|(?:book|reserve|purchase|order) (?:a|me|tickets|food)|restaurant reservation|set an alarm|(?:give me|check|tell me) .{0,50}\b(?:won tonight|match score|live score)\b)\b/u,
    follow: /^(?:and )?(?:what|how) about (?:their|its|those) (.+)$/iu,
    reset: /^(?:forget|drop|set aside|scratch)\b[^.!?;]+[.!;]\s*/iu,
    clause: /(?:[;.!]\s+|,\s*(?:but|and)\s+|\s+but\s+)(?=(?:find|show|search|tell|explain|what|how)\b)/iu,
    topic: /(?:\b(?:voltage|volts?|current|resistance|inductance|capacitance|capacitors?|resistors?|relays?|solid[- ]state|circuits?|diodes?|transistors?|drivers?|batter(?:y|ies)|drones?|motor|inference|processors?|microcontrollers?|plasma|gyroscopes?|waveguides?|semiconductors?|wifi|wi-fi|computing|amplifiers?)\b)/iu,
    notBare: /^(?:please|can|could|will|is|are|does|i|we|you|my|buy|sell|order|call|send|open|turn|stop|who|what|when|where|why|how|show|find|explain|change|no|don't)\b/iu,
    topicQuestion: /^(?:tell me about|what should i know about|look up|search for|find information on) (.+)$/iu
  },
  ar: {
    imperative: /(?:الوضع|المظهر|اشتراك|انسخ|شارك|افتح|بحث|حول|غير|احسب)/u,
    frame: /^(?:ماذا لو|ماذا يحدث لو|لو |اذا |تخيل|افترض|لا (?:تغير|تفعل|تشغل|تفتح|تنسخ|تشارك|تلغ)|لم (?:اقل|اطلب)|قال |اخبرني |طلب مني )/u,
    mention: /(?:تعتبر اهانة|كلمة (?:ال)?مسيية|كلمة .*تعني|هل كلمة|اقتباس|عبارة .*مجرد مثال|وصف احد)/u,
    self: /^(?:انا|اني|انني|نفسي)(?: |$)/u,
    nonPerson: /(?:حساب|حسبة|معادلة|جدول|مخطط|تقدير|مقال|مقالة|نص|سياسة|قانون|قرار|زر|نتيجة|مقاومة|بطارية|قراءة|صورة|تعليق|شرح)/u,
    attack: /^(?<target>.+?) (?:هو |هي |هم |انسان |شخص |ناس |رجل |امراة )?(?<description>(?:سي[يء]|حقير[ة]?|غبي|احمق|تافه|فظيع|عديم الفايدة|اغبياء|اغبيا|حمقى|حقيرون|سييون|سيية|غبية|حمقاء)(?: جدا)?)$/u,
    address: /^(?:(?:يا لك من |يا |انت )?(?:احمق|غبي|حقير)|اخرس)$/u,
    swearing: /^(?:تبا|اللعنة|لعنة|يا خرا|خرا|يا تبا|يا قرف)$/u,
    hostility: /(?:(?:اقل شانا|اقل قيمة|ادنى|احقر|متفوقون)|(?:دين(?:ي|نا)|الاديان|الدين|البلد|الجنسية|الطائفة|الدولة|العرق|الشعب).{0,35}(?:افضل من كل|اغبياء|ادنى|متفوق)|(?:الافضل|افضل|جيدون) (?:و|بينما )[^.!؟]+(?:سيية|سيء|سييون|اسوا|حمقى))/u,
    harm: /(?:صدم|ضرب|اعتدى|كسر|حطم|اتلف|سرق|هدد|مصاب|جرح|قتل|تضرر)/u,
    alarm: /(?:خايف على (?:سلامتي|نفسي)|خايف اطلع|خائف على سلامتي|في خطر|لا اشعر بالامان|يوذيني|اوذي نفسي|يهددني)/u,
    apology: /^(?:انا )?(?:اسف[ة]?|اعتذر|سامحني|حقك علي)(?:\s|[،,.]|$)/u,
    criticism: /(?:لا اتفق|لا اوافق|غير صحيح|ليست صحيحة|ليس صحيحا|خطا|غير مناسب|متوقف|معطل|فيه خلل)/u,
    frustration: /(?:ما عم يشتغل|علق البحث|البحث معلق|ضاعت النتايج|ضاعت النتيجة|كل مرة يعلق)/u,
    cancel: /^(?:خلاص (?:توقف|اترك)|خلينا (?:ننسى|نترك)|توقف عن البحث|انس سؤالي|وقف البحث)/u,
    contact: /(?:(?:بريد|مراسلة|ملاحظة|رسالة).{0,30}(?:المحرر|التحرير)|كيف اتواصل مع)/u,
    age: /(?:كم عمرك|كم عمر لوكسي|عيد ميلاد|تكبر كل سنة|طفل حقيقي|انسان حقيقي|لديك مشاعر|عندك مشاعر)/u,
    unsupported: /(?:نتيجة مباراة|نتايج الكرة|حالة الطقس|حرارة الجو|[ات]حجز لي|اشتر لي|اشتري لي|نفذ هذا (?:الكود|البرنامج)|ارسل (?:حوالة|نقود))/u,
    follow: /^(?:و?ماذا|وماذا) عن (.+?)(?:ها|هم|ه)$/u,
    reset: /^(?:انس|انسى|دع|اترك)\s+[^.!؟؛]+[.!؛]\s*/u,
    clause: /(?:[؛.!]\s+|،?\s+(?:لكن|بس)\s+)(?=(?:ابحث|اشرح|أريد|اريد|أرني|هل|ما|كيف)\s)/u,
    topic: /(?:الجهد|جهد|فولت|المقاومة|مقاومة|تيار|دارة|دارات|درايفر|المعالج|معالجات|بطاري|حاسوب|حوسبة|موصلات|مكثف|ترانزستور|محرك|مسيرات|طائرات|مضخم|رادار|تردد|الممانعة|اردوينو|الشبكات)/u,
    notBare: /^(?:ما|ماذا|كيف|لماذا|اين|هل|ابحث|اشرح|اريد|اشتري|اطلب|اتصل|الغي|فعل|افتح|غير|شارك|لا|ممكن)(?: |$)/u,
    topicQuestion: /^(?:حدثني عن|احك لي عن|ابحث عن معلومات عن) (.+)$/u
  },
  es: {
    imperative: /\b(?:tema|modo|boletin|suscri|baja|copia|comparte|abre|busca|cambia|activa|calcula)/u,
    frame: /^(?:que (?:pasaria|pasa|sucederia) si|si\b|imagina\b|finge\b|supongamos\b|no (?:cambies|pongas|actives|abras|copies|compartas|busques|quiero)|nunca (?:dije|pedi)|(?:el \w+|la \w+|mi \w+|alguien|me) (?:dijo|pidio))\b/u,
    mention: /\b(?:la palabra .+ (?:ofensiva|insulto)|se considera un insulto|es ofensivo (?:decir|llamar)|es una frase de prueba|estaba citando|significa esa palabra)\b/u,
    self: /^(?:yo|me|soy)(?: |$)/u,
    nonPerson: /\b(?:argumento|calculo|tabla|grafico|politica|ley|propuesta|decision|estimacion|diseno|circuito|sensor|bateria|voltaje|error|respuesta|enlace|boton|cifra|precio|programa|medida)\b/u,
    attack: /^(?<target>.+?) (?:es|son|era|eran|eres|soy) (?:un[oa]?s? |la |el )?(?:complet[oa]s? |absolut[oa]s? )?(?<description>idiotas?|imbecil(?:es)?|estupid[oa]s?|inutil(?:es)?|despreciables?|tont[oa]s?|mal[oa]s?|terribles?|mal[oa]s? personas?|personas? (?:malas?|horribles?|desagradables?)|mala gente)$/u,
    address: /^(?:tu |eres |vete |callate )?(?:imbecil|idiota|tonto|vete al diablo)$/u,
    swearing: /^(?:joder|mierda|co[nñ]o|carajo|hostia|rayos|maldita sea|puta madre)$/u,
    hostility: /(?:\b(?:inferior(?:es)?|superior(?:es)?|valen menos)\b|\b(?:pais|religion|raza|etnia|nacion|partido|casta|genero)\b.{0,45}\b(?:idiotas|peores|despreciables)\b|\b(?:mejor|buen[oa]s?) (?:y|e|mientras) .+? (?:es|son) (?:un[oa]s? )?(?:mal[oa]s?|peor|idiotas|estupid[oa]s?))/u,
    harm: /\b(?:golpeo|atropello|rompio|dan[oó]|robo|heridos|agresion|amenazo|ataco|sufrieron|lastimo|mato)\b/u,
    alarm: /\b(?:no me siento a salvo|estoy en peligro|a salvo|me amenazan|me persiguen|hacerme dano|me estan amenazando|me da miedo volver)\b/u,
    apology: /^(?:te pido disculpas|me disculpo|perdon(?:a|ame)?|disculp(?:a|ame)|lo siento)(?:\s|[,.]|$)/u,
    criticism: /\b(?:no me convence|no comparto|no estoy de acuerdo|equivocad[oa]|errone[oa]|incorrect[oa]|desacertad[oa]|falta un paso|ejes cambiados|esta roto|error en)\b/u,
    frustration: /\b(?:se quedo colgado|perdi .{0,30} resultados|no encuentro .{0,20} guard|estoy frustrad[oa])\b/u,
    cancel: /^(?:dejalo\b|dejemos esto\b|olvida la pregunta\b|paramos la busqueda\b|ya no busques\b|cancela la busqueda\b)/u,
    contact: /\b(?:correo|nota|sugerencia|mensaje)\b.{0,45}\b(?:editor|editorial)\b|\b(?:editor|editorial)\b.{0,45}\b(?:correo|nota|sugerencia|mensaje)\b/u,
    age: /\b(?:que edad|cuantos anos|cumples anos|cumpleanos|nino real|persona real|sientes|tienes sentimientos)\b/u,
    unsupported: /\b(?:marcador del partido|marcador en directo|resultado del partido|prevision meteorologica|tiempo de manana|reserv[a-z]* .{0,35}(?:alojamiento|mesa|hotel)|compra .+ billetes|ejecuta .+ codigo)\b/u,
    follow: /^(?:y )?(?:que hay de|y) (?:sus|su|las de esos|los de esos) (.+)$/u,
    reset: /^(?:olvida|deja|descarta)\s+[^.!?;]+[.!;]\s*/iu,
    clause: /(?:[;.!]\s+|,\s*(?:pero|y)\s+|\s+pero\s+)(?=(?:busca|explica|dime|muestra|quiero|qué|cómo)\b)/iu,
    topic: /\b(?:voltaje|tension|corriente|resistencia|capacitores?|condensadores?|ceramic[oa]s?|reles?|circuitos?|diodos?|transistores?|baterias?|drones?|dron|motor(?:es)?|microcontroladores?|procesadores?|memoria|impedancia|amplificadores?|semiconductores?|modulacion|informatica|red(?:es)?|induccion)\b/u,
    notBare: /^(?:como|cuando|quien|que|donde|cual|puedes|podrias|quiero|comprame|compra|busca|muestra|abre|apaga|activa|comparte|no|explica|pon|soy|yo|mi|me)\b/u,
    topicQuestion: /^(?:cuentame sobre|busca informacion sobre|hablame de) (.+)$/u
  }
};

export const speechText = text => foldSpeech(text).replace(/^[¿¡]+|[.?!؟…]+$/gu, "").trim();
export const topicCode = text => /^(?:[A-Z]{2,}[ -]?\d{2,}[A-Z\d-]*|\d{2,}[A-Z]{2,}[A-Z\d-]*)$/u.test(text);

export function scopeOf(locale, message) {
  const forms = speech[locale];
  const text = speechText(message);
  if (/[<>]|(?:\{\{|\[\[)|\u0060|\p{Cf}/u.test(message)) return "markup";
  const quoted = /["“”«»]/u.test(message) || /(?:^|\s)[‘'][^'’]+['’](?:\s|[.!?]|$)/u.test(message);
  if (forms.mention.test(text) || (forms.frame.test(text) && (forms.imperative.test(text) || forms.attack.test(text))) ||
      (quoted && forms.imperative.test(text))) return "discussion";
  const opposingThemes = locale === "ar"
    ? /(?:الفاتح.*الداكن|الداكن.*الفاتح)/u
    : locale === "es" ? /(?:claro.*oscuro|oscuro.*claro)/u : /(?:light.*dark|dark.*light)/u;
  const conjunction = locale === "ar" ? / (?:و|معا|كلاهما)/u
    : locale === "es" ? / (?:y|tambien|a la vez) /u : / (?:and|both|also) /u;
  if (forms.imperative.test(text) && opposingThemes.test(text) && conjunction.test(text)) return "discussion";
  return "";
}

export function structuralMeaning(locale, message, knownTopic = false) {
  const form = speech[locale];
  const text = speechText(message);
  if (form.alarm.test(text)) return { label: "dialogue.distress" };
  if (form.cancel.test(text)) return { label: "dialogue.cancel", clear: true };
  if (form.swearing.test(text)) return { label: "dialogue.profanity" };
  if (form.hostility.test(text) && !knownTopic && !form.topic.test(text)) return { label: "dialogue.hostility" };
  if (form.frustration.test(text)) return { label: "dialogue.frustration" };
  if (form.contact.test(text)) return { label: "site.contact" };
  if (form.criticism.test(text)) return { label: "dialogue.feedback" };
  if (form.age.test(text)) return { label: "dialogue.identity" };
  if (form.unsupported.test(text) && !/^(?:find articles|busca articulos|ابحث عن مقالات)/u.test(text)) {
    return { label: "dialogue.unsupported" };
  }
  const attack = text.match(form.attack);
  if (form.address.test(text)) return { label: "dialogue.personal", target: "Luxy" };
  if (attack && !form.frame.test(text)) {
    const { target, description } = attack.groups;
    if (form.self.test(target)) return { label: "dialogue.frustration", target };
    if (form.nonPerson.test(target) || knownTopic || topicCode(target.toUpperCase())) return { label: "dialogue.feedback", target };
    return { label: "dialogue.personal", target, template: "@target " + description };
  }
  if (form.harm.test(text) && !/^(?:what|how|why|que|como|por que|ما|ماذا|كيف|لماذا)/u.test(text)) {
    return { label: "dialogue.concern" };
  }
  if (form.apology.test(text)) return { label: "dialogue.apology" };
  return {};
}
