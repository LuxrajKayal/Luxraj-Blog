# Luxraj Search Engine — Planning Decisions

Language architecture — Three independent website versions: blog.luxraj.com/ (English, default), blog.luxraj.com/ar/ (Arabic), and blog.luxraj.com/es/ (Spanish). Manual language switching through the topbar only; no automatic detection, recommendation, redirection or preference restoration.

Phase 1 — Use Pagefind for Normal Search. The former conversational assistant and its NLP.js/RiveScript stack are retired.

Phase 2 — Retain the shared search dialog and existing Normal Search and Tag Search interfaces. The shared search.js controller and article-index.js remain in use by Tag Search. Normal Search is the default.

Keep the existing tag system and its association files unchanged; review them separately later.

Phase 3 — Store the pinned, self-hosted browser dependencies and their licenses in site/assets/js/search-dependencies/ (pagefind/); keep custom engine logic and build tools separate, with Pagefind indexes generated during the site build.

Phase 4.1 — Completed. Use Pagefind's native indexing and search features for all HTML pages, excluding its built-in UI. Maintain three independent language websites with one universal engine, shared libraries and separate language indexes. GitHub remains the working platform; each once-daily Cloudflare production deployment automatically builds all three versions and regenerates their indexes in a single Pagefind run, with no manual index maintenance.

## Workflow Architecture

```mermaid
flowchart TD
    USER[User] --> UI[Website search interface]
    UI --> NS[Normal Search]
    UI --> TS[Tag Search]
    NS <-->|ui-pagefind.js| PF[Pagefind]
    TS --> TAG[Existing tag library, indexer and article index]
```

**Normal Search:** The UI sends the user's query to Pagefind through `ui-pagefind.js`. Pagefind processes the query using its native search logic and returns results to the UI through the same adapter. User and developer presentation modes remain unchanged.

**Tag Search:** Existing tag associations, rendering and pagination remain independent and unchanged.

**Scope:** The retired search assistant, all associated training and runtime components, and assistant-only build steps are removed. Luxy's Mail Cottage newsletter and all mascot assets are independent and remain untouched. No replacement assistant is included.

## File and Directory Structure

```text
Luxraj-Blog/
├── README.md
├── SEARCH-ENGINE-PLANNING.md
├── search-dependencies/
│   └── pagefind/
├── scripts/
│   ├── build-site.mjs
│   ├── build-pagefind.mjs
│   └── test-pagefind.mjs
└── site/
    └── assets/
        └── js/
            ├── search-dependencies/
            │   └── pagefind/
            └── adapter/
                └── search-adapters/
                    └── ui-pagefind.js
```

Preserve the pinned original Pagefind release and its license in the root-level `search-dependencies/pagefind/` directory. The existing build generates browser-compatible files and the native index in `_site/`.
