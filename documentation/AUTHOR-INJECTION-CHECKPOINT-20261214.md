# Build-time author injection checkpoint — 2026-12-14

- Baseline main: 0cb60c0d6b1c4b8ab42169cb49e302085a3280d8.
- Snapshot: snapshot-before-author-injection-20261214.
- Development implementation commit: 674ef6acb0f31e1759ce1d7f2b09f569338ffe73.
- 54 unpopulated categorized standard article sources: exactly one changed line per file, setting author-luxraj-kayal and both dates to 2027-01-01. Six populated references left unchanged.
- Build-time identity, avatar, handle, relative profile links, author meta, Open Graph author/date and JSON-LD author/date are resolved from the existing Author Library and article attributes. The generated bar uses existing classes, skips runtime author rendering, and retains sharing interactions. Legacy non-categorized runtime behavior remains.
- Optional twitter:creator is omitted from generated pages until a verified xHandle is supplied in the Author Library. A website handle is not evidence of a social account. Production metadata uses the existing sitemap origin https://blog.luxraj.com/; visible links are relative, and sharing JS uses the actual browser URL.
- No changes to Page IDs, article contents, CSS, boilerplate mapping, unrelated SEO fields, or source files outside categorized articles. Existing NewsArticle/BlogPosting structured-data type mismatches are outside this author-only scope and are preserved.
- Local targeted Node 22 test: injector file hash verified against repository blob 95018fe59ea2a906fd65727e563b0aadb6d1113d; existing author library blob verified; copied exported runtime date/icon helpers used. Twelve fixture combinations (two SEO types, two layout types, three date pairs) and three invalid-input rejection cases passed. This was not a full repo build or browser test.
- Repository test script scripts/test-article-author.mjs is available for actual repository testing; not yet executed against a full checkout.
- Full GitHub Actions build and live browser regression remain pending. Local environment cannot resolve GitHub and connector provides no dispatch action. Run the existing Pages workflow on the development branch. Main has not been changed.
- Preserve 2027-01-01 as a development default; replace with real dates at final publication.

## Preserved reference dates
- site/categories/engineering/drone-technology/standard-article/a-pre-flight-inspection-checklist-for-small-drones.html: 2026-10-28 / 2026-11-02
- site/categories/how-to/linux/standard-article/how-to-choose-a-linux-desktop-for-an-older-computer.html: 2026-11-20 / 2026-11-20
- site/categories/software/operating-systems/standard-article/operating-system-sample-choosing-the-right-environment.html: 2026-11-22 / 2026-11-22
- site/categories/buying-advice/phones/standard-article/buying-a-phone-which-features-are-worth-paying-for.html: 2026-11-23 / 2026-11-23
- site/categories/hardware/storage/standard-article/storage-sample-ssd-interfaces-and-real-world-workloads.html: 2026-11-21 / 2026-11-21
- site/categories/tech-news/ai/standard-article/ai-on-the-edge-what-local-inference-changes.html: 2026-11-19 / 2026-11-19
