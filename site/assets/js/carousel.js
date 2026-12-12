import { t } from "./edition-language.js";
// Shared article carousel: source selection and policy belong to controllers.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeArrow(direction, onClick, disabled) {
  const previous = direction === "prev";
  const button = el("button", "hero-showcase__arrow hero-showcase__arrow--" + (previous ? "prev" : "next"));
  button.type = "button";
  button.disabled = disabled;
  button.setAttribute("aria-label", previous ? t("Previous featured article") : t("Next featured article"));
  button.innerHTML = previous
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m14.5 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"></path></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9.5 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
  button.addEventListener("click", onClick);
  return button;
}

export async function readArticle(path, siteRoot, acceptsPath) {
  if (!acceptsPath(path)) throw new Error("Invalid article path");
  const url = new URL(path, siteRoot);
  const response = await fetch(url, { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Article request failed: " + response.status);
  const finalUrl = new URL(response.url || url.href);
  if (finalUrl.origin !== siteRoot.origin || !finalUrl.pathname.startsWith(siteRoot.pathname)) throw new Error("Article is outside the website");
  // Template contents are inert: fetched scripts and image resources never execute or load.
  const template = document.createElement("template");
  template.innerHTML = await response.text();
  const doc = template.content;
  const article = doc.querySelector("main article, article");
  const title = article?.querySelector("h1")?.textContent.trim();
  const image = article && [...article.querySelectorAll("img")].find(node => !node.closest("header, nav, aside, footer, .author-bar"));
  const src = image?.getAttribute("src")?.trim() || image?.getAttribute("data-src")?.trim();
  if (!title || !src || /\{\{|\}\}/.test(title + src)) throw new Error("Article has incomplete content");
  const imageUrl = new URL(src, finalUrl);
  if (!["http:", "https:"].includes(imageUrl.protocol)) throw new Error("Invalid image URL");
  const date = article.querySelector("[data-published-date]")?.getAttribute("data-published-date") || "";
  const published = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date ? date : "";
  return { url: url.href, language: doc.querySelector("html")?.lang || "en", title, imageUrl: imageUrl.href, alt: (image.getAttribute("alt") || title).trim(), published };
}

export async function loadArticlePaths(paths, siteRoot, acceptsPath) {
  const results = new Array(paths.length);
  let cursor = 0;
  async function worker() {
    while (cursor < paths.length) {
      const index = cursor++;
      try { results[index] = await readArticle(paths[index], siteRoot, acceptsPath); }
      catch { results[index] = null; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, paths.length) }, worker));
  return results.filter(Boolean);
}

function buildSlide(article, onPrevious, onNext, canNavigate) {
  const item = el("article", "hero-showcase__item");
  const imageLink = el("a", "hero-showcase__image-link");
  imageLink.href = article.url;
  imageLink.setAttribute("aria-label", t("Read article: ") + article.title);
  const image = el("img", "hero-showcase__image");
  image.src = article.imageUrl;
  image.alt = article.alt;
  image.width = 480;
  image.height = 270;
  image.loading = "eager";
  image.decoding = "async";
  imageLink.append(image);

  const caption = el("div", "hero-showcase__caption");
  const titleLink = el("a", "hero-showcase__headline");
  titleLink.href = article.url;
  if (article.language) { titleLink.lang = article.language; titleLink.hreflang = article.language; titleLink.dir = "auto"; }
  titleLink.setAttribute("aria-label", article.title);
  const titleText = el("span", "hero-showcase__headline-text", article.title);
  const openIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  openIcon.setAttribute("class", "hero-showcase__open-icon");
  openIcon.setAttribute("viewBox", "0 0 24 24");
  openIcon.setAttribute("aria-hidden", "true");
  openIcon.setAttribute("focusable", "false");
  openIcon.innerHTML = '<path d="M14 4h6v6M20 4 10.5 13.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path>';
  titleLink.append(titleText, openIcon);
  caption.append(titleLink);

  item.append(imageLink, caption);
  item.append(makeArrow("prev", onPrevious, !canNavigate), makeArrow("next", onNext, !canNavigate));
  return item;
}

export function createCarousel(root, { unavailableMessage = t("Featured articles are temporarily unavailable."), unavailableHref, unavailableLabel = t("Browse Tech News") } = {}) {
  if (!root) return null;
  const slide = root.querySelector("[data-hero-slide]");
  const count = root.querySelector("[data-hero-count]");
  if (!slide || !count) return null;

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  let articles = [];
  let current = 0;
  let hovering = false;
  let focused = false;
  let timer = null;
  let rotationIntervalMs = 5000;

  function updateCount() {
    const total = articles.length;
    count.textContent = total ? String(current + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0") : "0 / 0";
  }
  function stopTimer() {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
  }
  function syncTimer() {
    stopTimer();
    if (articles.length < 2 || hovering || focused || document.hidden || reducedMotion) return;
    timer = window.setInterval(() => show(current + 1), rotationIntervalMs);
  }
  function navigate(offset) {
    show(current + offset);
    syncTimer();
  }
  function show(index) {
    if (!articles.length) return;
    current = (index + articles.length) % articles.length;
    const article = articles[current];
    slide.replaceChildren(buildSlide(article, () => navigate(-1), () => navigate(1), articles.length > 1));
    slide.classList.remove("is-entering");
    void slide.offsetWidth;
    slide.classList.add("is-entering");
    updateCount();
  }
  function unavailable() {
    count.textContent = "0 / 0";
    stopTimer();
    const message = el("p", "hero-showcase__status", unavailableMessage);
    if (unavailableHref) {
      const link = el("a", "", unavailableLabel);
      link.href = unavailableHref;
      message.append(document.createElement("br"), link);
    }
    slide.replaceChildren(message);
  }

  root.addEventListener("pointerenter", () => { hovering = true; syncTimer(); });
  root.addEventListener("pointerleave", () => { hovering = false; syncTimer(); });
  root.addEventListener("focusin", () => { focused = true; syncTimer(); });
  root.addEventListener("focusout", event => {
    focused = root.contains(event.relatedTarget);
    syncTimer();
  });
  document.addEventListener("visibilitychange", syncTimer);

  return {
    setArticles(results, interval = 5000) {
      stopTimer();
      articles = [...results];
      rotationIntervalMs = interval;
      current = 0;
      if (!articles.length) { unavailable(); return; }
      show(0);
      syncTimer();
    },
    unavailable
  };
}
