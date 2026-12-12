import { t } from "./edition-language.js";
// Footer behaviour only. The shared HTML owns authors, sections and links.
export function initFooter() {
  const footer = document.querySelector(".site-footer");
  const viewport = footer?.querySelector("[data-footer-authors-viewport]");
  const track = viewport?.querySelector("[data-footer-authors-list]");
  const control = footer?.querySelector("[data-footer-authors-motion]");

  if (!viewport || !track || !control) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const speed = 24; // CSS pixels per second.
  let overflow = false;
  let visible = false;
  let paused = false;
  let hovering = false;
  let focused = false;
  let pointer = null;
  let frame = null;
  let lastTime = null;
  let position = 0;
  let direction = 1;
  let resumeTimer = null;

  const scrollSign = getComputedStyle(viewport).direction === 'rtl' ? -1 : 1;
  const maxScroll = () => Math.max(0, viewport.scrollWidth - viewport.clientWidth);

  function stop() {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
  }

  function eligible() {
    return overflow && visible && !document.hidden && !reducedMotion.matches &&
      !paused && !hovering && !focused && pointer === null && resumeTimer === null;
  }

  // Reverse at either end rather than clone author cards or jump to the start.
  function animate(time) {
    frame = null;
    if (!eligible()) {
      stop();
      return;
    }

    const limit = maxScroll();
    if (limit <= 1) {
      measure();
      return;
    }

    if (lastTime !== null) {
      position += direction * speed * Math.min(time - lastTime, 50) / 1000;
      if (position >= limit) {
        position = limit;
        direction = -1;
      } else if (position <= 0) {
        position = 0;
        direction = 1;
      }
      viewport.scrollLeft = scrollSign * position;
    }

    lastTime = time;
    frame = window.requestAnimationFrame(animate);
  }

  function update() {
    if (!eligible()) {
      stop();
      return;
    }

    if (frame === null) {
      position = Math.max(0, scrollSign * viewport.scrollLeft);
      lastTime = null;
      frame = window.requestAnimationFrame(animate);
    }
  }

  function measure() {
    overflow = maxScroll() > 1;
    control.hidden = !overflow || reducedMotion.matches || !("IntersectionObserver" in window);
    if (overflow) viewport.tabIndex = 0;
    else {
      viewport.removeAttribute("tabindex");
      viewport.scrollLeft = 0;
    }
    update();
  }

  function waitAfterInteraction() {
    if (!overflow) return;
    if (resumeTimer !== null) window.clearTimeout(resumeTimer);
    stop();
    resumeTimer = window.setTimeout(() => {
      resumeTimer = null;
      update();
    }, 1500);
  }

  control.addEventListener("click", () => {
    paused = !paused;
    control.textContent = paused ? t("Resume scrolling") : t("Pause scrolling");
    update();
  });

  viewport.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    hovering = true;
    update();
  });
  viewport.addEventListener("pointerleave", () => {
    hovering = false;
    update();
  });
  viewport.addEventListener("focusin", () => {
    focused = true;
    update();
  });
  viewport.addEventListener("focusout", event => {
    focused = viewport.contains(event.relatedTarget);
    update();
  });
  viewport.addEventListener("pointerdown", event => {
    if (event.isPrimary === false) return;
    pointer = event.pointerId;
    update();
  });

  function releasePointer(event) {
    if (pointer !== event.pointerId) return;
    pointer = null;
    waitAfterInteraction();
    update();
  }

  window.addEventListener("pointerup", releasePointer);
  window.addEventListener("pointercancel", releasePointer);
  viewport.addEventListener("wheel", waitAfterInteraction, { passive: true });
  document.addEventListener("visibilitychange", update);
  reducedMotion.addEventListener?.("change", measure);

  // Measure actual rendered dimensions, not the number of authors.
  if ("ResizeObserver" in window) {
    const resize = new ResizeObserver(measure);
    resize.observe(viewport);
    resize.observe(track);
  } else {
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
  }

  // If visibility observation is unavailable, keep the list manually scrollable.
  if ("IntersectionObserver" in window) {
    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      update();
    });
    intersection.observe(viewport);
  }

  measure();
}
