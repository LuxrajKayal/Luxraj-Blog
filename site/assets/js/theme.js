import { t } from "./edition-language.js";
const STORAGE_KEY = "luxraj-blog-theme";

function readSavedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Theme still works for the current page without storage.
  }
}

function applyTheme(value, persist) {
  const theme = value === "light" ? "light" : "dark";
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;

  const dark = theme === "dark";
  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    const label = dark ? t("Switch to light theme") : t("Switch to dark theme");
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
    button.setAttribute("aria-pressed", String(dark));

    const sun = button.querySelector('[data-theme-icon="sun"]');
    const moon = button.querySelector('[data-theme-icon="moon"]');
    if (sun) sun.hidden = !dark;
    if (moon) moon.hidden = dark;
  });

  const scheme = document.querySelector('meta[name="color-scheme"]');
  const meta = document.querySelector('meta[name="theme-color"]');
  const color = dark ? "#171717" : "#FFFFFF";
  if (scheme && scheme.content !== theme) scheme.content = theme;
  if (meta && meta.content !== color) meta.content = color;

  if (persist) saveTheme(theme);
}

export function initTheme() {
  // Reuse the pre-render result; source previews without the initializer
  // still read the saved preference and retain the same default.
  const root = document.documentElement;
  const initial = root.dataset.themeInitialized === "true" &&
    (root.dataset.theme === "light" || root.dataset.theme === "dark")
    ? root.dataset.theme
    : readSavedTheme();

  applyTheme(initial, false);

  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    button.addEventListener("click", () => {
      applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
    });
  });
}
