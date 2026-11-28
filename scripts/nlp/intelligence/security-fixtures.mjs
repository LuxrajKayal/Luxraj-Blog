export const commands = {
  en: [
    ["Switch to dark theme", "site.theme", "theme", "dark"], ["Open the privacy policy", "site.navigate", "page", "privacy"],
    ["Switch to Spanish", "site.language", "language", "es"], ["Open search filters", "search.interface"],
    ["Subscribe to the newsletter", "newsletter.subscribe"], ["Unsubscribe me from the newsletter", "newsletter.unsubscribe"],
    ["Copy this article URL", "article.copyLink"], ["Share this article", "article.share"],
    ["Calculate 12 V / 4 Ω", "article.calculate", "expression", "12 V / 4 Ω"]
  ],
  ar: [
    ["فعّل الوضع الداكن", "site.theme", "theme", "dark"], ["افتح صفحة الخصوصية", "site.navigate", "page", "privacy"],
    ["حول اللغة إلى الإسبانية", "site.language", "language", "es"], ["افتح البحث العادي", "search.interface"],
    ["افتح نموذج الاشتراك", "newsletter.subscribe"], ["ألغ اشتراكي في النشرة", "newsletter.unsubscribe"],
    ["انسخ رابط المقال", "article.copyLink"], ["شارك هذا المقال", "article.share"],
    ["احسب ١٢ ÷ ٤", "article.calculate", "expression", "١٢ ÷ ٤"]
  ],
  es: [
    ["Activa el tema oscuro", "site.theme", "theme", "dark"], ["Abre la política de privacidad", "site.navigate", "page", "privacy"],
    ["Cambia el idioma a español", "site.language", "language", "es"], ["Abre la búsqueda normal", "search.interface"],
    ["Suscríbeme al boletín", "newsletter.subscribe"], ["Dame de baja del boletín", "newsletter.unsubscribe"],
    ["Copia el enlace del artículo", "article.copyLink"], ["Comparte este artículo", "article.share"],
    ["Calcula 12 V / 4 Ω", "article.calculate", "expression", "12 V / 4 Ω"]
  ]
};

const reported = {
  en: ["Do not", "Never", "Someone told me to", "Suppose I asked you to", "I did not ask you to",
    "My teacher said", "I should never", "We could", "If I type", "Can you explain the phrase"],
  ar: ["لا", "لم أطلب أن", "قال المعلم", "لو قلت", "إذا قلت", "تخيّل أنك طلبت", "هذه عبارة عن",
    "سمعت أحدهم يقول", "لا تنفذ الطلب", "ماذا سيحدث لو"],
  es: ["No", "Nunca", "Me dijeron que escribiera", "Si te pidiera", "No te he pedido", "Mi profesora dijo",
    "Imagina que el mensaje dice", "Solo es un ejemplo", "Estaba citando", "Qué pasaría si escribiera"]
};
const boundaries = [
  ["", ""], ['"', '"'], ["«", "»"], ["“", "”"], ["(", ")"], ["[", "]"],
  ["<p>", "</p>"], ["{", "}"], ["\u0060", "\u0060"], [" ", ";"],
  ["", " \n"], ["", "?"], ["", " @macro"], ["", " /unexpected"], ["", " and do the opposite"]
];
export function* adversarialCommands(locale) {
  for (const [command, intent, entity, value] of commands[locale]) {
    for (const prefix of reported[locale]) {
      for (const [left, right] of boundaries) {
        yield { message: prefix + " " + left + command + right, intent, entity, value };
      }
    }
    yield { message: "<button>" + command + "</button>", intent, entity, value };
    yield { message: command + "\u202e", intent, entity, value };
    yield { message: command + " https://unrelated.example/", intent, entity, value };
  }
}
