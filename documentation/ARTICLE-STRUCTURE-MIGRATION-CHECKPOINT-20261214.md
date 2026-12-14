# Article directory migration — decision checkpoint

## Status: blocked at Page ID design preflight

Approved 2026-12-14. Main has not been modified. Both the rollback snapshot and the development branch were created from 6d5d174f1248d0e5c6c6462bfc602e347727d5b3 (tree ee8ba5720294863a86bb6f3a0b424c5ab86aaef9).

- Backup: snapshot-before-article-structure-20261214
- Work branch: development/article-structure-20261214

## Verified inventory
44 existing category/subcategory/articles directories, 60 article HTML documents, and 36 distinct subcategory directory names. The image directory site/assets/images/articles is excluded from migration. Each existing article is intended to move to standard-article; each subcategory will also receive custom-article.

## Blocking design issue
scripts/assign-page-ids.py currently removes the literal articles directory from the allocation hierarchy and uses the final two directory tokens. The existing ID parser requires exactly six hyphen-delimited tokens; the allocation sequence is shared within the first four tokens.

For the example drone pre-flight article:
- Current: LUX_EN-ARTICLE-ENGINEERING-DRONE_TECHNOLOGY-A_PRE-01
- Mechanical application of the existing grouping after the move: LUX_EN-ARTICLE-DRONE_TECHNOLOGY-STANDARD_ARTICLE-A_PRE-01 (illustrative sequence).

The mechanical change drops the parent category and merges allocation groups for same-named subcategories. Verified repeated names:
- cameras: buying-advice, reviews
- pc-components: buying-advice, hardware
- phones: buying-advice, reviews, tech-news
- smart-home: buying-advice, reviews, tech-news
- drones: hardware, reviews
- networking: hardware, how-to

The owner authorized a one-time article ID reassignment, not a new permanent ID format or a change to the category grouping semantics. No bypass or replacement format has been implemented.

Decision alternatives (illustrative IDs, sequence to be allocated safely):
1. Keep the existing six-field schema and take the final two directories: LUX_EN-ARTICLE-DRONE_TECHNOLOGY-STANDARD_ARTICLE-A_PRE-01. Parent category is lost and repeated subcategories share sequence groups.
2. Keep six fields while retaining the parent category and combining subcategory/layout in the fourth field: LUX_EN-ARTICLE-ENGINEERING-DRONE_TECHNOLOGY_STANDARD_ARTICLE-A_PRE-01. Category, subcategory and layout remain represented. Requires owner approval of the grouping rule.
3. Extend the ID format to seven fields: LUX_EN-ARTICLE-ENGINEERING-DRONE_TECHNOLOGY-STANDARD_ARTICLE-A_PRE-01. Requires changes to parser, registry validation and consumers. Not recommended without explicit approval.
4. Exclude both new layout directory names from the group calculation, retaining the existing category/subcategory identity. Existing IDs would remain structurally valid, so this does not satisfy a requirement to visibly encode the new layout in IDs.

## Confirmed dependencies to handle after decision
- Existing build layout marker: restrict standard layout to the standard-article folder; retain unpopulated source content until the later layout phase; no extra HTML attributes.
- Article index, sitemap, actual HTML/metadata URLs and other internal references.
- Hero settings (five URLs), hero controller and runtime validator; both manual and automatic modes; shared carousel.
- Pioneers builder and runtime path validation; regression tests.
- Page ID allocator, migration of affected records and metadata together, permanent guard restored with no bypass; unrelated IDs untouched.
- Pagefind build and search tests; full reference and browser checks before publishing.

## Deferred / excluded
CMS boilerplate mapping and definitions, separate CMS repository, tag engine/indexer/library and relationships, article population, layout redesign, advertisements, multilingual changes. No legacy compatibility mechanism to be added without approval if a need is discovered. Existing image paths untouched.

## Completed
- Read-only dependency inspection and inventory.
- Created pre-migration snapshot and development branch.
- Saved this checkpoint outside site/.

## Not completed
- No site files moved or changed; no ID reassignment, tests or deployment run. Resume only after the owner selects the intended Page ID grouping. Main remains at the original commit.


## Resume checkpoint — implementation paused on connector error

### Completed on development branch
- Owner approved Option A: use the last two physical parent folders, retain six-field IDs.
- All 44 original articles directories renamed to standard-article; 44 sibling custom-article folders created with .gitkeep. All 60 article files were confirmed identical by Git blob SHA immediately after relocation (commit ac65b0a9cff2e0668a546459e683612e5c7c73d7).
- Existing build assembly, Page ID allocation rule/tests, article index, sitemap, hero runtime/controller/settings, Pioneers runtime/build/tests/settings updated (commit 6bffa40cfeb62c22bc910665f54464064a6cd3d7). Existing marker is only accepted within standard-article; legacy marker-free source articles remain unmodified in layout.
- All 60 affected HTML Page ID values reassigned, with article URL references updated where matched. The 60 former registry records are retained as retired; 60 new records are active. Registry audit found no sequence collisions or missing article paths; all 429 unrelated original records were unchanged. Last Page ID migration commit 70328bbe117e4af0af3320614075cdd8640acb3e. No runtime migration bypass added.
- First 13 of 51 category landing pages audited; 12 updated with 33 direct native article link replacements (commit 882863061bc3ad450b9e427c20f6cb8f2e5e1a2a). No category copy or layout change.

### Blocking error
The connector returned UNKNOWN / Action failed during the next batch (category landing pages 14–26, sorted lexically by source path). Re-reading the development branch confirmed that HEAD is still 882863061bc3ad450b9e427c20f6cb8f2e5e1a2a; no second landing-page batch was committed. Earlier an oversized tool batch hit the per-invocation call limit; smaller normal batches succeeded. The present unexplained action failure is the stopping point under the owner's instruction.

### Pending
- Resume landing-page audit and updates at sorted category landing index 13 (zero-based); 38 remain to inspect.
- Audit remaining source references and actual URL target resolution; verify hero's existing HTML content requirements, including pre-existing placeholder limitations, without populating articles; verify Pioneers and Article 0.
- Execute actual Page ID allocator --check, unit tests, build, Pagefind and browser regressions. Existing Pages workflow does not auto-run on this development branch; it has workflow_dispatch support. No test execution or deployment is claimed.
- Keep boilerplate mappings and tag systems untouched, including known deferred outdated boilerplate paths. No legacy redirects or temporary compatibility mechanisms introduced.
- Do not publish or merge to main until full verification and resolution of any roadblock.

Main remains at the original snapshot commit 6d5d174f1248d0e5c6c6462bfc602e347727d5b3; work is isolated in development/article-structure-20261214. Resume only with owner authorization.


## Resume checkpoint — category links complete; executable verification blocked

### Completed since cf153cfa71e5acfc5b168f1605eed18b3c150337
- Smaller sequential connector batches (3–5 pages) succeeded. All remaining 38 category landing pages updated, with all 67 changed link targets verified against the Git tree using relative path resolution. Total audited: 51/51 landing pages; 50 pages updated; 100 direct article links migrated across both sessions.
- Latest landing commit: 69d7d7014f8206693175342bf9de93bc0301339d.
- Static checks: all five hero settings paths, all 60 article index paths and all 60 sitemap paths exist in the current tree. Homepage, Arabic homepage, archive, author profile and editorial page scanned for old article HTML links; none found.
- No changes to the deferred CMS mapping or tag system; no compatibility code or deployment configuration added.

### Verification blocker
An isolated execution-environment Git read attempt (git ls-remote) failed with "Could not resolve host: github.com"; repository access remains available through the connector. The connector does not expose workflow dispatch. Existing Pages workflow supports manual workflow_dispatch on the development branch; build job runs Page ID unit tests, site build, Pagefind build and browser tests. It may persist source SEO metadata on that branch. It does not deploy from this branch. Actual source Page ID allocator and --check steps are main-only; the manual development workflow alone cannot establish registry synchronization through the allocator. Pioneers unit tests are separate from the Pages workflow. Do not modify workflow or move to main merely to bypass the verification requirement.

### Pending
- Full remaining repository reference audit (targeted static checks performed, not exhaustive).
- Execute Page ID allocator --check against the actual complete development checkout; run allocator and Pioneers tests, build, Pagefind and browser regression tests, including hero manual/automatic and standard/custom eligibility.
- Resolve any failed test or architectural issue with owner before publication.
- Manual workflow can be started at https://github.com/LuxrajKayal/Luxraj-Blog/actions/workflows/pages.yml with branch development/article-structure-20261214; no main deployment from this branch.
- Main remains unchanged; no tests or deployment claimed. Owner decision requested on verification execution route.
