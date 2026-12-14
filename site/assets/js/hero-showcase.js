import { createCarousel, loadArticlePaths } from "./carousel.js";

function validPath(path) {
  return typeof path === "string" && /^categories\/(?:[a-zA-Z0-9_-]+\/)+(?:standard-article|custom-article)\/[a-zA-Z0-9_-]+\.html$/.test(path);
}
function validateSettings(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      !["manual", "auto"].includes(value.mode) ||
      !Number.isSafeInteger(value.maximumArticles) || value.maximumArticles < 1 ||
      !Number.isInteger(value.rotationIntervalMs) || value.rotationIntervalMs < 1000 || value.rotationIntervalMs > 60000 ||
      !Array.isArray(value.manualArticles) ||
      !value.manualArticles.every(validPath) || new Set(value.manualArticles).size !== value.manualArticles.length) {
    throw new Error("Invalid hero settings. Use a positive whole-number article count, unique website-relative article paths, and a rotation interval of 1–60 seconds.");
  }
  return { mode: value.mode, maximumArticles: value.maximumArticles, rotationIntervalMs: value.rotationIntervalMs, manualArticles: [...value.manualArticles] };
}

async function discoverArticles(siteRoot) {
  const response = await fetch(new URL("sitemap.xml", siteRoot), { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Sitemap request failed");
  const doc = new DOMParser().parseFromString(await response.text(), "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Invalid sitemap");
  const paths = [...doc.getElementsByTagNameNS("*", "loc")].flatMap(loc => {
    try {
      const url = new URL(loc.textContent.trim(), siteRoot);
      const path = url.pathname.startsWith(siteRoot.pathname) ? url.pathname.slice(siteRoot.pathname.length) : url.pathname.replace(/^\/+/, "");
      return validPath(path) ? [path] : [];
    } catch { return []; }
  });
  return [...new Set(paths)];
}

async function loadArticles(settings, siteRoot) {
  const paths = settings.mode === "auto" ? await discoverArticles(siteRoot) : settings.manualArticles;
  let articles = await loadArticlePaths(paths, siteRoot, validPath);
  if (settings.mode === "auto") {
    const today = new Date().toISOString().slice(0, 10);
    articles = articles.filter(article => article.published && article.published <= today)
      .sort((a, b) => b.published.localeCompare(a.published) || a.url.localeCompare(b.url));
  }
  return articles.slice(0, settings.maximumArticles);
}

export function initHeroShowcase() {
  const root = document.querySelector("[data-hero-showcase]");
  if (!root) return;
  const siteRoot = new URL(document.body.dataset.siteRoot || "./", document.baseURI);
  const carousel = createCarousel(root, {
    unavailableHref: new URL("categories/tech-news/tech-news-index.html", siteRoot).href
  });
  if (!carousel) return;
  let rotationIntervalMs = 5000;
  fetch(new URL("settings/hero-settings.json", siteRoot), { cache: "no-cache", signal: AbortSignal.timeout(12000) })
    .then(response => {
      if (!response.ok) throw new Error("Hero settings request failed");
      return response.json();
    })
    .then(validateSettings)
    .then(settings => {
      rotationIntervalMs = settings.rotationIntervalMs;
      return loadArticles(settings, siteRoot);
    })
    .then(results => {
      carousel.setArticles(results, rotationIntervalMs);
    })
    .catch(error => {
      console.warn("[Luxraj hero]", error);
      carousel.unavailable();
    });
}
