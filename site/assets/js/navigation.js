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


// The scroll viewport is desktop-only; the existing 1000px mobile breakpoint
// and hamburger interaction remain unchanged.
const desktopNavigation = () => window.matchMedia("(width > 1000px)").matches;

function positionDesktopMenu(item, port) {
  if (!desktopNavigation()) return;
  const menu = item.querySelector(".nav-dropdown");
  if (!menu || menu.hidden || !port) return;
  const anchor = item.getBoundingClientRect();
  const viewport = port.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  if (anchor.right <= viewport.left || anchor.left >= viewport.right ||
      anchor.bottom <= 0 || anchor.top >= height) {
    closeOne(item);
    return;
  }
  const gutter = 8;
  const below = Math.max(0, height - anchor.bottom - gutter);
  const above = Math.max(0, anchor.top - gutter);
  const useAbove = below < 100 && above > below;
  const available = useAbove ? above : below;
  menu.style.setProperty("--nav-menu-height", Math.max(1, available) + "px");
  const menuBox = menu.getBoundingClientRect();
  const rtl = getComputedStyle(item).direction === "rtl";
  const start = rtl ? anchor.right - menuBox.width : anchor.left;
  const alternate = rtl ? anchor.left : anchor.right - menuBox.width;
  const fits = x => x >= gutter && x + menuBox.width <= width - gutter;
  const preferred = fits(start) ? start : fits(alternate) ? alternate : start;
  const left = Math.max(gutter, Math.min(preferred, width - gutter - menuBox.width));
  const top = useAbove ? Math.max(gutter, anchor.top - menuBox.height + 1) : anchor.bottom - 1;
  menu.style.setProperty("--nav-menu-left", left + "px");
  menu.style.setProperty("--nav-menu-top", top + "px");
}

function initNavigationOverflow(nav) {
  const port = nav.querySelector("[data-nav-scrollport]");
  const list = port?.querySelector(".site-header__nav-list");
  const left = nav.querySelector('[data-nav-scroll="left"]');
  const right = nav.querySelector('[data-nav-scroll="right"]');
  if (!port || !list || !left || !right) return () => {};
  const desktop = window.matchMedia("(width > 1000px)");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;

  function update() {
    frame = 0;
    if (!desktop.matches) {
      left.hidden = right.hidden = true;
      left.disabled = right.disabled = true;
      if (nav.classList.contains("is-open")) {
        const top = Math.max(0, nav.getBoundingClientRect().top);
        nav.style.setProperty("--nav-mobile-height", Math.max(1, window.innerHeight - top - 8) + "px");
      }
      return;
    }
    // Compare intrinsic list width to the FULL navigation width, not the
    // smaller scrollport after controls appear. This avoids button oscillation
    // and removes the controls as soon as the entries can fit without them.
    const hasOverflow = list.scrollWidth > nav.clientWidth + 1;
    left.hidden = right.hidden = !hasOverflow;
    if (!hasOverflow) {
      left.disabled = right.disabled = true;
      port.scrollLeft = 0;
    } else {
      const viewport = port.getBoundingClientRect();
      const content = list.getBoundingClientRect();
      // Physical bounds work in both LTR and RTL without assuming the
      // browser's RTL scrollLeft sign convention.
      left.disabled = content.left >= viewport.left - 1;
      right.disabled = content.right <= viewport.right + 1;
    }
    const open = nav.querySelector(".nav-item.is-open");
    if (open) positionDesktopMenu(open, port);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function scroll(direction) {
    if (!desktop.matches) return;
    closeMenus(nav);
    port.scrollBy({left: direction * Math.max(80, port.clientWidth * 0.7),
      behavior: motion.matches ? "auto" : "smooth"});
    schedule();
  }

  left.addEventListener("click", () => scroll(-1));
  right.addEventListener("click", () => scroll(1));
  port.addEventListener("scroll", schedule, {passive: true});
  port.addEventListener("focusin", event => {
    if (!desktop.matches || !event.target.matches(".nav-link, [data-dropdown-toggle]")) return;
    // Focusing an off-screen category with Tab must reveal it without
    // scrolling the entire document or clipping a newly opened dropdown.
    const item = event.target.closest(".nav-item");
    const bounds = item?.getBoundingClientRect();
    const visible = port.getBoundingClientRect();
    if (bounds) {
      const delta = bounds.left < visible.left ? bounds.left - visible.left :
        bounds.right > visible.right ? bounds.right - visible.right : 0;
      if (delta) port.scrollBy({left: delta, behavior: "instant"});
    }
    schedule();
  });
  window.addEventListener("resize", schedule, {passive: true});
  window.addEventListener("scroll", schedule, {passive: true});
  desktop.addEventListener("change", () => {
    closeMenus(nav);
    schedule();
  });
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(schedule);
    observer.observe(nav);
    observer.observe(list);
  }
  document.fonts?.ready.then(schedule);
  update();
  return schedule;
}

// Keep the mobile menu's visual and accessibility states in sync.
function setMobileOpen(nav, mobile, open) {
  mobile.setAttribute("aria-expanded", String(open));
  mobile.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  mobile.setAttribute("title", open ? "Close navigation" : "Open navigation");
  nav.classList.toggle("is-open", open);
}

export function initNavigation() {
  const nav = document.querySelector("[data-main-nav]");
  if (!nav) return;

  const header = nav.closest(".site-header");
  const mobile = header?.querySelector("[data-mobile-nav-toggle]");
  const port = nav.querySelector("[data-nav-scrollport]");
  const refreshOverflow = initNavigationOverflow(nav);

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
      if (open) positionDesktopMenu(item, port);
    });

    button.addEventListener("keydown", event => {
      if (event.key !== "ArrowDown" || event.defaultPrevented) return;

      event.preventDefault();
      closeMenus(nav, item);
      button.setAttribute("aria-expanded", "true");
      menu.hidden = false;
      item.classList.add("is-open");
      positionDesktopMenu(item, port);
      if (!menu.hidden) menu.querySelector("a")?.focus({preventScroll: desktopNavigation()});
    });
  });

  if (mobile) {
    mobile.addEventListener("click", () => {
      const open = mobile.getAttribute("aria-expanded") !== "true";
      setMobileOpen(nav, mobile, open);
      refreshOverflow();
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
