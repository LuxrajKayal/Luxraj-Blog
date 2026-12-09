# Luxraj Deffred Experiment

This branch is a standalone experiment based on production commit e764abc3342c05d59ef074bf9c2b4555d9c8ec51. No production deployment or CMS change is part of this experiment.

## Build and preview

From a fresh checkout of this branch, using Node 26 (same version as the existing website workflow):

```sh
node scripts/deffred-experiment.mjs --test
node scripts/build-site.mjs
node scripts/build-pagefind.mjs
node scripts/test-pagefind.mjs
python -m http.server 8000 --directory _site
```

Open http://localhost:8000/ for the homepage. Open http://localhost:8000/deffred/ for the publishing control room. The existing site builder may persist SEO markers into the local source tree, as on main; the experimental postprocessor itself only writes generated output.

## What the experiment does

- Scans already-assembled article and landing pages during the static build, eliminating per-article browser requests for the experimental feeds.
- Uses actual visible article headings, introductions, published dates and featured images. Rejects visibly incomplete or placeholder articles. This is a heuristic, not editorial fact-checking.
- Allocates the home lead and category shelves using deterministic date ordering, balanced category/topic exposure and a shared duplicate-prevention set. The existing independently configured hero and pioneer carousel are preserved and may repeat a story.
- Generates category/topic shelves, article counts, directory links, and paginated archive pages. Existing listings are retained when no complete articles are found.
- Adds same-topic/category related articles as a generated module; source article files are untouched.
- Builds a responsive editorial design using CSS grid, reserved image dimensions and lazy loading of secondary card images.
- Writes a machine-readable catalog and human-readable diagnostic report. These are experiment outputs, not a replacement for CMS metadata.
- Computes conservative ad placements only when an explicit data-cms-ad="true" marker is present, with minimum card or word counts. No ad network, third-party script, targeting, or revenue measurement is enabled. Use the simulator to exercise eligible and ineligible cases; append ?dx-ads=1 to eligible generated pages to see mock slots. Article slots require an existing empty sidebar rail. Legal and unclassified pages receive no placement.

## Research

- https://web.dev/articles/optimize-lcp/ — prioritize primary visual resources, lazy-load secondary images.
- https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading — crawlable archive navigation instead of JS-only endless scrolling.
- https://support.google.com/adsense/answer/1282097 — separate ad presentation from content and favor responsive formats.
- https://support.google.com/adsense/answer/1346295 — avoid accidental clicks and deceptive placement.

## Limits

This is an experimental first implementation, not a production release. It has not been deployed to the production or preview Pages site. Full browser, device, performance and ad-provider testing are still required. No real advertising is enabled. Existing placeholder articles and editorial sample data have not been rewritten. The catalog is generated from recognized category paths and the site's existing markup, so new markup variants require validation. Archive pages and diagnostics are noindex in this experiment. Existing production sitemap and search rules have not been replaced. Do not merge this branch wholesale; evaluate individual modules and their compatibility first.
