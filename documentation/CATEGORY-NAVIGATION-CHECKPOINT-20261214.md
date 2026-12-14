# Universal category navigation checkpoint — December 14, 2026

- Baseline main: 8bd79b90595d486b9157ab3831314d2d97284b38.
- Rollback snapshot: snapshot-before-category-navigation-20261214.
- Development: development/category-navigation-20261214.
- Scope: main header navigation only; no controller app, category files, article content, landing pages, footer, sitemap, Page IDs, or author injector modified.
- The exact original 7 main groups and 44 subcategory entries (51 names, navigation IDs, paths and their order) were compared against generated HTML. All 51 destinations exist in the repository.
- Build-time configuration: site/settings/category-settings.json. Every entry has an independent unique ID, display name, enabled flag and site-relative landing page. Top-level entries have a subcategories array. Duplicate destinations are allowed; duplicate IDs are not. Disabled entries remain in JSON but are not rendered. Invalid/missing/empty landing files fail the build.
- Header shell and existing navigation behaviors remain; only navigation data and controls are generated. No runtime fetch is introduced.
- Desktop: actual overflow only; left/right controls initially hidden and enabled by measured available width, disabled at scroll boundaries, hidden again when all items fit. Existing 1000px mobile breakpoint retained; controls always hidden on mobile. Mobile menu retains existing vertical layout and can scroll vertically only if needed.
- Removed seventh-category CSS selector; fixed desktop dropdowns are positioned against the viewport, outside the scrollport's clipping mechanism. RTL arrow ordering is physical. Existing keyboard and click interactions retained.
- Verification executed using connector-side JavaScript: exact inventory, destination existence, escaped labels, adding categories and children, disabled entries, childless links, duplicate/unsafe input rejection, plus 10 simulated DOM/HTML assertions for no overflow, overflow, both scroll boundaries, resize, mobile control hiding, edge placement and complete header injection.
- A committed Node test suite is available: node --test scripts/test-category-navigation.mjs. It is not wired into the existing Pages workflow; test suite as a whole has not run in a Node checkout.
- Browser appearance, dropdown clipping, keyboard focus and actual scrolling still require browser tests. Full repository Pages build also requires execution on the development branch.
- Existing preliminary Arabic homepage root-path issue remains out of scope.
- No automatic dispatch action is exposed by the GitHub connector. Manually run the existing Pages workflow on this development branch. The production main branch must remain untouched until separate GREEN after testing.
