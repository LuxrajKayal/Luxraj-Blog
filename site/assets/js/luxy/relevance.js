// Verify evidence in the data returned by Pagefind. Do not change its index,
// stemming, query syntax or ranking.
const common = {
  en: new Set(["the", "a", "an", "for", "and", "in", "of", "to", "with", "on", "their", "its"]),
  ar: new Set(["في", "من", "عن", "على", "الى", "مع", "هذا", "هذه", "ذلك", "او", "و"]),
  es: new Set(["el", "la", "un", "una", "los", "las", "de", "del", "con", "en", "para", "por", "y"])
};
const folding = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function terms(value, locale) {
  return (folding(String(value ?? "")).match(/[\p{L}\p{N}]+/gu) ?? []).filter(term =>
    !common[locale]?.has(term)).map(term => {
      if (locale === "ar" && term.startsWith("ال") && term.length > 4) return term.slice(2);
      if (locale === "en" && term.length > 4 && /(?<!s)s$/u.test(term)) return term.slice(0, -1);
      return term;
    });
}

export function relevantSource(row, route, query, locale) {
  const needed = [...new Set(terms(query, locale))];
  if (!query) return "direct";
  if (!needed.length) return "incidental";
  const excerpt = String(row.plain_excerpt ?? row.excerpt ?? "").replace(/<\/?mark>/giu, "");
  const headings = [row.meta?.title, ...((row.sub_results ?? []).map(item => item.title))];
  // Route labels are useful evidence when the page title is an editorial
  // placeholder, and still reflect the actual published path.
  const file = route.split("/").at(-1)?.replace(/\.html?$/iu, "");
  const titleWords = new Set(terms([...headings, file].join(" "), locale));
  const excerptWords = terms(excerpt, locale);
  const seen = new Set([...titleWords, ...excerptWords]);
  const mentions = needed.filter(term => seen.has(term));
  if (needed.every(term => titleWords.has(term))) return "direct";
  if (needed.length > 1 && mentions.length === needed.length) return "direct";
  if (needed.length === 1 && excerptWords.filter(term => term === needed[0]).length > 1) return "partial";
  if (mentions.length > 0 && (needed.some(term => titleWords.has(term)) || mentions.length > 1)) return "partial";
  return "incidental";
}
