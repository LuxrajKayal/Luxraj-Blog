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
