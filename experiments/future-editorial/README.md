# Luxraj Future Editorial Lab

An isolated, self-contained interface experiment for the Luxraj Blog.

## Open the prototype

Open `index.html` directly in a modern browser, or serve this directory with any static file server. No package installation, framework, backend, API key or build step is required.

## Included experiments

- Responsive editorial homepage concept with a distinct visual identity.
- Keyboard-first command palette (`Ctrl/⌘ + K`) with client-side article search.
- Category filtering across a small sample archive.
- Browser-local saved reading list using `localStorage`.
- Reading progress indicator.
- Persistent light/dark theme preference.
- Reduced-motion support and keyboard-accessible controls.
- Semantic landmarks, skip link, labels and dialog-based overlays.

## Boundaries

This directory is deliberately outside `site/`; the existing `scripts/build-site.mjs` only assembles the `site/` tree. This prototype is not injected into, linked from, or deployed with the production website. Sample article records are illustrative, not real published content. No production CSS, JavaScript, article, setting, workflow, or deployment configuration is changed.

## Adoption notes

The command palette, saved-list state model, theme persistence, and progress indicator are separable patterns. Before adoption, connect search to the actual Pagefind adapter, align tokens with the approved Luxraj design system, test storage behavior and accessibility, and run the existing production build/tests on a separate integration branch.

## Status

Experimental prototype. No claim of production readiness.