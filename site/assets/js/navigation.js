import { t } from "./edition-language.js";
// Main navigation behaviour only. Category content and links belong to the HTML.

function closeOne(item, restoreFocus = false) {
  const button = item.querySelector("[data-dropdown-toggle]");
  const menu = item.querySelector(".nav-dropdown");

  if (!button || !menu) return;

  button.setAttribute("aria-expanded", "false");
  menu.hidden = true;
  item.classList.remove("is-open");

  if (restoreFocus) button.focus();
}

function closeMenus(nav, except = null) {
  nav.querySelectorAll(".nav-item.is-open").forEach(item => {
    if (item !== except) closeOne(item);
  });
}

// Match the current URL or declared parent to existing navigation links.
function markCurrent(nav) {
  const path = location.pathname.replace(/\/+$/, "");

  nav.querySelectorAll("[data-nav-parent], [data-nav-category]").forEach(link => {
    const target = new URL(link.href, location.href).pathname.replace(/\/+$/, "");

    if (target !== path) return;

    link.setAttribute("aria-current", "page");
    const item = link.closest(".nav-item");

    if (!item) return;

    item.classList.add("is-active");

    if (link.hasAttribute("data-nav-category")) {
      item.classList.add("has-current-child");
    }
  });

  const parent = document.body.dataset.parentSection;

  if (parent) {
    const group = Array.from(nav.querySelectorAll("[data-nav-group]"))
      .find(item => item.dataset.navGroup === parent);

    group?.classList.add("is-active");
  }
}

// Keep the mobile menu's visual and accessibility states in sync.
function setMobileOpen(nav, mobile, open) {
  mobile.setAttribute("aria-expanded", String(open));
  mobile.setAttribute("aria-label", open ? t("Close navigation") : t("Open navigation"));
  mobile.setAttribute("title", open ? t("Close navigation") : t("Open navigation"));
  nav.classList.toggle("is-open", open);
}

export function initNavigation() {
  const nav = document.querySelector("[data-main-nav]");
  if (!nav) return;

  const header = nav.closest(".site-header");
  const mobile = header?.querySelector("[data-mobile-nav-toggle]");

  // Bind only the dropdown controls inside the main navigation.
  nav.querySelectorAll("[data-dropdown-toggle]").forEach(button => {
    const item = button.closest(".nav-item");
    const menu = item?.querySelector(".nav-dropdown");

    if (!item || !menu || !nav.contains(item)) return;

    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") !== "true";

      closeMenus(nav, item);
      button.setAttribute("aria-expanded", String(open));
      menu.hidden = !open;
      item.classList.toggle("is-open", open);
    });

    button.addEventListener("keydown", event => {
      if (event.key !== "ArrowDown" || event.defaultPrevented) return;

      event.preventDefault();
      closeMenus(nav, item);
      button.setAttribute("aria-expanded", "true");
      menu.hidden = false;
      item.classList.add("is-open");
      menu.querySelector("a")?.focus();
    });
  });

  if (mobile) {
    mobile.addEventListener("click", () => {
      const open = mobile.getAttribute("aria-expanded") !== "true";
      setMobileOpen(nav, mobile, open);
    });
  }

  // Outside clicks close only this navigation's dropdowns.
  document.addEventListener("click", event => {
    if (!(header || nav).contains(event.target)) closeMenus(nav);
  });

  // Escape belongs to navigation only while focus is in its controls.
  // Other interactive components retain their own keyboard handling.
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;

    const inNavigation = nav.contains(event.target) || mobile?.contains(event.target);
    if (!inNavigation) return;

    const item = nav.querySelector(".nav-item.is-open");
    const mobileOpen = mobile && nav.classList.contains("is-open");

    if (item) closeOne(item, true);

    if (mobileOpen) {
      setMobileOpen(nav, mobile, false);
      mobile.focus();
    }

    if (item || mobileOpen) event.preventDefault();
  });

  markCurrent(nav);
}
