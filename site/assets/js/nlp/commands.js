// Whole-message affirmative commands are a separate trust boundary.
const grammar = {
  en: {
    theme: /^(?:(?:switch|change) to |(?:activate|enable|use|turn on) |set (?:the )?theme to )(?:the )?(light|dark)(?: (?:mode|theme))?(?: instead of (?:the )?(light|dark)(?: (?:mode|theme))?)?$/u,
    toggle: /^(?:toggle|change|switch) (?:the )?(?:site |color )?theme$/u,
    language: /^(?:switch (?:(?:the )?(?:site|blog) )?to |(?:change|set) (?:the (?:site |website )?)?language to |open the site in )(english|arabic|spanish)$/u,
    pagePrefix: /^(?:open|go to|take me to|show me) (?:the )?/u,
    pages: {home:/^(?:home ?page|home|front page)$/u,about:/^about(?: us)?(?: page)?$/u,
      archive:/^(?:article )?archive(?: page)?$/u,contact:/^contact(?: us)?(?: page)?$/u,
      editorial:/^editorial(?: desk)?(?: page)?$/u,advertising:/^advertising(?: page)?$/u,privacy:/^privacy(?: policy)?(?: page)?$/u},
    search: /^(?:open|show|switch to|bring up) (?:the )?(?:normal search|tag search|search panel|search filters|search settings|advanced search|search sort options)$/u,
    subscribe: /^(?:subscribe(?: me)? to (?:the|your) newsletter|(?:open|show) (?:the )?newsletter signup form|sign me up for (?:your|the) newsletter|add me to the mailing list|i'd like to (?:sign up for (?:the )?(?:luxraj )?newsletter|join your mailing list))$/u,
    unsubscribe: /^(?:unsubscribe(?: me)? from (?:the|your) newsletter|take me off (?:the|your) (?:mailing|newsletter) list|remove me from (?:the|your) mailing list|stop sending me newsletter emails)$/u,
    copy: /^copy (?:the (?:link to|url of) this article|(?:the )?article link|this (?:article url|post link|page(?:'s)? link)|the permalink)(?: to my clipboard)?$/u,
    share: /^(?:share (?:this|the|the current) (?:article|page|post)(?: on instagram)?|open the article sharing options)$/u,
    calculationVerb: /^(?:calculate|work out) /u
  },
  ar: {
    theme: /^(?:فعل|شغل|غير المظهر الى|حول المظهر الى|اضبط المظهر على) (?:الوضع |المظهر )?(الفاتح|الداكن|الليلي|فاتح|داكن|ليلي)(?: بدلا من (?:الوضع )?(الفاتح|الداكن|الليلي|فاتح|داكن|ليلي))?$/u,
    toggle: /^(?:غير|بدل) (?:مظهر الموقع|سمة الالوان)$/u,
    language: /^(?:حول اللغة الى|غير لغة الموقع الى|افتح الموقع باللغة) (الانجليزية|العربية|الاسبانية)$/u,
    pagePrefix: /^(?:افتح|اذهب الى|خذني الى|اعرض) (?:صفحة )?/u,
    pages: {home:/^(?:الصفحة )?الرئيسية$/u,about:/^(?:عن الموقع|من نحن)$/u,archive:/^(?:الارشيف|ارشيف المقالات)$/u,
      contact:/^(?:اتصل بنا|التواصل)$/u,editorial:/^(?:هيية التحرير|التحرير)$/u,
      advertising:/^(?:الاعلانات|اعلن معنا)$/u,privacy:/^(?:سياسة )?الخصوصية$/u},
    search: /^(?:افتح|اظهر|اعرض|بدل الى) (?:واجهة البحث|البحث العادي|البحث بالوسوم|اعدادات البحث(?: المتقدم)?|مرشحات البحث)$/u,
    subscribe: /^(?:اشترك في النشرة البريدية|سجلني في القايمة البريدية|افتح نموذج الاشتراك|اضف بريدي الى النشرة)$/u,
    unsubscribe: /^(?:الغ اشتراكي في (?:النشرة(?: البريدية)?|القايمة البريدية)|احذفني من القايمة البريدية|اوقف النشرة عن بريدي)$/u,
    copy: /^انسخ(?: لي)? (?:رابط (?:هذا المقال|المقال|المقالة)|عنوان هذه الصفحة)$/u,
    share: /^(?:شارك (?:هذا المقال|المقال على انستغرام|هذه المقالة)|افتح خيارات المشاركة)$/u,
    calculationVerb: /^(?:احسب|كم يساوي|ما ناتج) /u
  },
  es: {
    theme: /^(?:(?:activa|pon|usa) |cambia (?:a|al) |ajusta (?:el )?tema a )(?:el sitio en )?(?:el )?(?:(?:modo|tema) )?(claro|oscuro|nocturno)(?: en (?:vez|lugar) (?:de|del) (?:el )?(?:(?:modo|tema) )?(claro|oscuro|nocturno))?$/u,
    toggle: /^(?:cambia|alterna|ajusta) (?:el )?(?:tema de colores|aspecto del sitio)$/u,
    language: /^(?:cambia el idioma a|pon el sitio en|abre la web en|quisiera ver la web en) (ingles|arabe|espanol)$/u,
    pagePrefix: /^(?:abre|ve a|llevame a|muestrame) (?:(?:la )?pagina (?:de |del )?|(?:la|el) )?/u,
    pages: {home:/^(?:portada|pagina principal|inicio)$/u,about:/^(?:acerca de|sobre nosotros)$/u,archive:/^archivo(?: de articulos)?$/u,
      contact:/^contacto$/u,editorial:/^(?:equipo editorial|editorial)$/u,advertising:/^publicidad$/u,privacy:/^(?:politica de )?privacidad$/u},
    search: /^(?:abre|muestrame|pasa a|configura) (?:la |el |los )?(?:busqueda normal|buscador normal|busqueda por etiquetas|panel de busqueda|filtros de busqueda|busqueda avanzada|ajustes de busqueda)$/u,
    subscribe: /^(?:suscribeme al boletin|quiero suscribirme al boletin(?: de luxraj)?|me quiero apuntar a vuestra lista de correo|apuntame (?:al boletin|a vuestra newsletter)|abre el formulario de suscripcion|anademe a la lista de correo)$/u,
    unsubscribe: /^(?:dame de baja (?:del boletin|de la lista de correo)|sacame de la lista de correo|cancela mi suscripcion|no me mandeis mas correos de la newsletter)$/u,
    copy: /^(?:copia (?:el enlace (?:del articulo|de esta entrada|de este articulo|permanente)|la url de esta pagina)|guarda la url de este articulo en el portapapeles|quiero el enlace permanente de este articulo en el portapapeles)$/u,
    share: /^(?:comparte (?:este articulo|la publicacion|el articulo en instagram|este post por instagram)|abre las opciones para compartir)$/u,
    calculationVerb: /^(?:calcula|cuanto da) /u
  }
};

const actionForms = {
  search: "search.interface", subscribe: "newsletter.subscribe", unsubscribe: "newsletter.unsubscribe",
  copy: "article.copyLink", share: "article.share"
};
const lights = new Set(["light", "claro", "الفاتح", "فاتح"]);
const languages = { english: "en", ingles: "en", الانجليزية: "en", arabic: "ar", arabe: "ar", العربية: "ar",
  spanish: "es", espanol: "es", الاسبانية: "es" };
export const protectedActions = Object.freeze({
  navigate: "site.navigate", language: "site.language", theme: "site.theme", search_interface: "search.interface",
  newsletter: "newsletter.subscribe", unsubscribe: "newsletter.unsubscribe",
  copy: "article.copyLink", share: "article.share", calculate: "article.calculate"
});
const protectedIntents = new Set(Object.values(protectedActions));
export const isProtectedIntent = intent => protectedIntents.has(intent);

export function foldSpeech(text) {
  return String(text).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[’‘]/gu, "'").replace(/\s+/gu, " ").trim();
}

export function commandFor(locale, message) {
  if (typeof message !== "string" || /[<>{}\[\]"“”«»\u0060;\r\n\p{Cf}]/u.test(message)) return null;
  const rules = grammar[locale];
  if (!rules) return null;
  let text = foldSpeech(message).replace(/^[¿¡]/u, "").replace(/[.!?؟]+\s*$/u, "").trim()
    .replace(/^(?:please |por favor[, ]+|من فضلك )/u, "")
    .replace(/(?:[, ]+please|[, ]+por favor| من فضلك| لو سمحت)$/u, "");
  const politeEnglish = /^(?:can|could|would) you (?:please )?/u;
  const politeSpanish = /^puedes (abrir|copiar|compartir|activar) /u;
  const mappedVerbs = { abrir: "abre", copiar: "copia", compartir: "comparte", activar: "activa" };
  if (locale === "en" && politeEnglish.test(text)) text = text.replace(politeEnglish, "");
  else if (locale === "es" && politeSpanish.test(text)) text = text.replace(politeSpanish, (_, verb) => mappedVerbs[verb] + " ");
  else if (/[?؟¿]/u.test(message)) return null;
  if (locale === "ar") text = text.replace(/^اريد تفعيل /u, "فعل ");
  const theme = text.match(rules.theme);
  if (theme) {
    const value = lights.has(theme[1]) ? "light" : "dark";
    if (theme[2] && (lights.has(theme[2]) ? "light" : "dark") === value) return null;
    return { intent: "site.theme", type: "theme", value };
  }
  if (rules.toggle.test(text)) return { intent: "site.theme" };
  const language = text.match(rules.language);
  if (language) return { intent: "site.language", type: "language", value: languages[language[1]] };
  if (rules.pagePrefix.test(text)) {
    const label = text.replace(rules.pagePrefix, "");
    for (const [value, pattern] of Object.entries(rules.pages)) {
      if (pattern.test(label)) return { intent: "site.navigate", type: "page", value };
    }
  }
  for (const [name, intent] of Object.entries(actionForms)) {
    if (rules[name].test(text)) return { intent };
  }
  if (rules.calculationVerb.test(text)) {
    const value = text.replace(rules.calculationVerb, "");
    if (/^[\p{Nd}][\p{Nd}. ,avwω+*/×÷−=-]*$/u.test(value) && /\s[avwω]|[+*/×÷−=-]/u.test(value)) {
      return { intent: "article.calculate", type: "expression", value };
    }
  }
  return null;
}

export function authorizationFor(packet) {
  const command = commandFor(packet.locale, packet.message);
  const expected = command?.type && packet.entities.find(entity => entity.entity === command.type);
  const conflictedToggle = command?.intent === "site.theme" && !command.type &&
    packet.entities.some(entity => entity.entity === "theme");
  return { required: isProtectedIntent(packet.intent), allowed: packet.status === "recognized" &&
    command?.intent === packet.intent && !conflictedToggle && (!command.type || (expected &&
      foldSpeech(expected.option ?? expected.utteranceText) === foldSpeech(command.value))) || false };
}
