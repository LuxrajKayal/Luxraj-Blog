// Daily homepage data is the generated record, never the master JSON.
import { createCarousel, loadArticlePaths } from "./carousel.js";

const ARTICLE_ZERO = "pages/pioneer-tribute.html";
const validArticle = path => typeof path === "string" &&
  (path === ARTICLE_ZERO || /^categories\/(?:[a-zA-Z0-9_-]+\/)+articles\/[a-zA-Z0-9_-]+\.html$/.test(path));

export function pioneerDateKey(date = new Date()) {
  return String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function sourceURL(value, base) {
  if (!value) throw new Error("Missing source URL");
  const url = new URL(value, base);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new Error("Invalid source URL");
  return url.href;
}
export function parsePioneerRecord(html, recordURL) {
  // Inert template parsing avoids even speculative requests for fetched document
  // images/styles, unlike attaching HTML or loading the record in an iframe.
  const template = document.createElement("template");
  template.innerHTML = html;
  const doc = template.content;
  const text = id => {
    const value = doc.querySelector("#" + id)?.textContent.trim();
    if (!value) throw new Error("Missing pioneer field: " + id);
    return value;
  };
  const source = id => sourceURL(doc.querySelector("#" + id)?.getAttribute("href"), recordURL);
  const portrait = doc.querySelector("#pioneer-portrait");
  let portraitURL = "";
  try {
    const url = new URL(portrait?.getAttribute("src") || "", recordURL);
    if (portrait && url.protocol === "https:" && url.origin === "https://assets.luxraj.com" &&
        url.pathname.startsWith("/luxraj-blog/images/pioneers/") && /\/\d{2}-\d{2}\.webp$/.test(url.pathname))
      portraitURL = url.href;
  } catch {}
  const articlePaths = [...doc.querySelectorAll("#pioneer-articles [data-article-path]")]
    .map(link => link.getAttribute("data-article-path"));
  const paths = [...new Set(articlePaths.filter(validArticle))];
  // The builder chooses fallback versus assignments; protect against malformed
  // mixed records without choosing a different article or imposing a count limit.
  const articles = paths.length > 1 ? paths.filter(path => path !== ARTICLE_ZERO) : paths;
  return {
    name: text("pioneer-name"), birthDate: text("pioneer-birth-date"), birthSource: source("pioneer-birth-date"),
    contribution: text("pioneer-contribution"), quote: text("pioneer-quote"), quoteSource: source("pioneer-quote"),
    portraitURL, portraitAlt: portrait?.getAttribute("alt") || "", articles
  };
}
function fillLink(node, label, href) {
  node.textContent = label;
  node.href = href;
}
export async function initTechnicalPioneer() {
  const root = document.querySelector("[data-technical-pioneer]");
  if (!root || root.dataset.pioneerState) return;
  const siteRoot = new URL(document.body.dataset.siteRoot || "./", document.baseURI);
  const recordURL = new URL("pioneers/" + pioneerDateKey() + ".html", siteRoot);
  const status = root.querySelector("[data-pioneer-status]");
  const content = root.querySelector("[data-pioneer-content]");
  const carouselRoot = root.querySelector("[data-pioneer-carousel]");
  root.dataset.pioneerState = "loading";
  const carousel = createCarousel(carouselRoot, {
    unavailableMessage: "Related articles are temporarily unavailable.",
    unavailableHref: recordURL.href, unavailableLabel: "View today's pioneer record"
  });
  try {
    const response = await fetch(recordURL, { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("Pioneer request failed: " + response.status);
    const finalURL = new URL(response.url || recordURL.href);
    if (finalURL.origin !== recordURL.origin || finalURL.pathname !== recordURL.pathname) throw new Error("Unexpected pioneer record URL");
    const record = parsePioneerRecord(await response.text(), recordURL);
    root.querySelector("[data-pioneer-name]").textContent = record.name;
    fillLink(root.querySelector("[data-pioneer-birth]"), record.birthDate, record.birthSource);
    root.querySelector("[data-pioneer-contribution]").textContent = record.contribution;
    fillLink(root.querySelector("[data-pioneer-quote]"), record.quote, record.quoteSource);
    root.querySelector("[data-pioneer-attribution-link]").href = recordURL.href;
    const image = root.querySelector("[data-pioneer-portrait]");
    const imageStatus = root.querySelector("[data-pioneer-image-status]");
    const imageUnavailable = () => { image.hidden = true; imageStatus.hidden = false; };
    image.alt = record.portraitAlt || "Portrait of " + record.name;
    image.addEventListener("error", imageUnavailable, { once: true });
    // Publish text first. Neither image decode nor article metadata gates it.
    content.hidden = false;
    status.hidden = true;
    root.dataset.pioneerState = "ready";
    if (record.portraitURL) image.src = record.portraitURL;
    else imageUnavailable();
    if (carousel) {
      loadArticlePaths(record.articles, siteRoot, validArticle)
        .then(articles => carousel.setArticles(articles))
        .catch(error => { console.warn("[Luxraj pioneer carousel]", error); carousel.unavailable(); });
    }
  } catch (error) {
    console.warn("[Luxraj pioneer]", error);
    root.dataset.pioneerState = "unavailable";
    status.replaceChildren(document.createTextNode("Today's pioneer is temporarily unavailable. "));
    const link = document.createElement("a");
    link.href = recordURL.href;
    link.textContent = "View today's record";
    status.append(link);
    carousel?.unavailable();
  }
}
