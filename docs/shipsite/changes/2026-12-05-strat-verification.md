# Verification evidence — 包袋页与首页分流（strat 2026-12-05）

- Change: chg-2a3d2307ff7548a3a9f9
- Task: task_26e97dd5665f4ce19356 (Build, behavior and scope verification evidence)
- Pinned base commit: da99e8a20e5bfcadbce3d9fe7166ba77e23e352a
- Records under test: strat-2026-12-05-9dcbbbaf (new page `/handbag-size-visualizer/`), strat-2026-12-05-a726c485 (rework of `/`)
- Scope of this task: documentation only. No implementation file is edited here; every failure below routes back to the owning implementation task.

## 0. What this document does and does not claim

This run had no execution environment. The change was verified by reading the repository snapshot at the pinned base and by deriving the generated markup by hand from `build.mjs`. Every statement is tagged:

| Tag | Meaning |
| --- | --- |
| PASS-S | Confirmed in this run by reading the named source file. |
| PENDING-B | Depends on generated output. The assertion and the exact command are given; the runtime runs `npm run build` after this artifact is committed and records the outcome. Nothing here asserts that the build passed. |
| GAP | Not confirmable inside this task's read scope; the owner action is named. |
| NOTE | Observation with no acceptance impact. |

No build, test, preview, deployment or merge is reported as having happened in this document.

## 1. Files read in this run

`build.mjs`, `seo-content.mjs`, `size-lookup/home.json`, `dist/index.html`, `dist/sitemap.xml`, `package.json`, `package-lock.json`.

`dist/handbag-size-visualizer/index.html` is named in this task's read globs but did not resolve in the snapshot (the matched file index lists seven files and that path is not among the loaded contents). The new page is therefore evidenced from the generator that produces it, not from a built file — see GAP-1 and NOTE-1.

## 2. Commands

Executed by the runtime after this artifact is committed (recorded by the runtime, not by this document):

```
npm run build
git diff --name-only da99e8a20e5bfcadbce3d9fe7166ba77e23e352a...HEAD
```

Re-runnable assertions for the same checks:

```
# new route is generated
test -f dist/handbag-size-visualizer/index.html

# keyword is in title and H1
grep -o '<title>[^<]*</title>' dist/handbag-size-visualizer/index.html
grep -o '<h1>[^<]*</h1>' dist/handbag-size-visualizer/index.html

# A/B inputs and body reference are on the first screen
grep -c 'data-bag="a"' dist/handbag-size-visualizer/index.html
grep -c 'data-bag="b"' dist/handbag-size-visualizer/index.html
grep -o 'id="body-height"[^>]*' dist/handbag-size-visualizer/index.html

# home sections are in the required order
node -e 'const fs=require(`fs`);const h=fs.readFileSync(`dist/index.html`,`utf8`);const ids=[`tool-first`,`pick-your-question`,`hands-over`,`one-line-per-item`];const p=ids.map(i=>h.indexOf(i));console.log(p,ids.every((x,n)=>p[n]>0&&(n===0||p[n]>p[n-1])));'

# home keywords
grep -o 'bag size comparison on body' dist/index.html | head -n 3
grep -o 'international clothing size' dist/index.html | head -n 3

# sitemap route and lastmod
grep -o '<loc>[^<]*handbag-size-visualizer/[^<]*</loc><lastmod>[^<]*</lastmod>' dist/sitemap.xml

# pricing, payment, analytics untouched
git diff --name-only da99e8a2..HEAD | grep -Ei 'pricing|payment|checkout|waffo|pancake|analytics|gtag|plausible|posthog|wrangler' || echo 'no pricing/payment/analytics path touched'
```

## 3. Criteria checklist

| # | Criterion (condensed) | Verdict |
| --- | --- | --- |
| A1 | `/handbag-size-visualizer/` exists and is published; title and H1 lead with handbag size visualizer | PASS-S / PENDING-B |
| A2 | First screen is the tool: width, height, depth and strap drop drawn on an adjustable body reference, two bags side by side | PASS-S (markup) / GAP (rendering) |
| A3 | Size bands, crossbody strap drop on different heights and torsos, measuring how-to, FAQ | PASS-S |
| A4 | Hub and sibling links to `/` and the other tool pages, back-links to site guides | PASS-S |
| A5 | Sitemap carries the route with lastModified 2026-12-05 | PASS-S (source) / PENDING-B (output) |
| B1 | Home page rewritten in the four given sections, in order | PASS-S / PENDING-B |
| B2 | Home copy carries bag size comparison on body plus handbag, necklace and clothing length visualizer and international clothing size | PASS-S / PENDING-B |
| B3 | One measuring line per question; detail stays on its own page | PASS-S |
| B4 | Existing home tools and interactions still present and wired | PASS-S (markup) / PENDING-B (behavior) |
| C1 | Pricing, payment, analytics config and non-target pages untouched | PASS-S / PENDING-B (authoritative diff) |

### A1 — route, title, H1

- Evidence: `seo-content.mjs` exports `handbagSizeVisualizer.title` = `Handbag Size Visualizer: See a Bag on Your Body` and `.h1` = `Handbag Size Visualizer`; `build.mjs` renders `handbagHero` from `handbag.h1` and calls `page(handbag.route, handbag.title, handbag.description, handbagContent, "")` with `route` = `/handbag-size-visualizer/` and indexing left at its default (`index = true`), so the page file and its canonical are generated.
- PENDING-B: the file itself must exist at `dist/handbag-size-visualizer/index.html` after `npm run build`; the path is absent from the pinned snapshot (GAP-1).

### A2 — tool first, A/B comparison

- Evidence: `build.mjs` composes the handbag page as hero, category nav, then `handbagTool` immediately, before the how-to steps and prose sections. `handbagTool` emits, inside `#handbag-tool`:
  - body reference fields `#body-height` (min 120, max 220, default 165) and `#body-torso` (shoulder-to-hip, default derived from `anchors({height:165})`);
  - a unit select `#bag-unit` (cm / in);
  - four numeric fields per bag (`data-bag` `a` and `b`, `data-field` width, height, depth, drop) — an A/B pair on the same screen;
  - preview `#bag-visuals` with `style=--count:2`, a live region `#bag-summary`, and `<script type="module" src="/bag-visualizer.mjs">`.
- GAP-1: the drawing behaviour lives in `bag-visualizer.mjs`, which `build.mjs` copies to `dist/bag-visualizer.mjs` but which is outside this task's read scope, so it could not be read here. What is confirmed is the markup contract (ids, `data-*` hooks, two-bag count) and that the module is referenced. A missing file fails the build loudly at `copyFileSync`; the scale/placement behaviour still needs a browser pass. Owner if broken: the new-page task (strat-2026-12-05-9dcbbbaf).

### A3 — explanations and FAQ

- Evidence, `seo-content.mjs`:
  - `handbagSizeBands` — five bands (Mini 18×12×7, Small 23×15×8, Medium 28×18×10, Large 33×24×13, Tote 38×30×14 cm) each with `sitsOnBody` and `holds`, plus cm/in conversions.
  - `handbagStrapDropGuide` — three drop ranges (38–45, 46–54, 55–65 cm) crossed with a 155 cm short torso and a 175 cm long torso, stating waist / hip / seat landing points.
  - `handbagSizeVisualizer.sections` — ids `size-bands`, `crossbody-strap-drop`, `cm-and-inches`, `how-to-measure`, the last covering bag body, strap drop, total strap length, reading a listing and comparing two bags.
  - `handbagSizeVisualizerFaq` — five questions covering the four required real-world queries: handbag size visualizer; how long a crossbody strap drop should be; converting bag width and height between cm and inches; what a 28 cm bag looks like on a 165 cm body; plus self-measure versus listing.
- `build.mjs` renders them with `handbagSection`, `handbagTable` (escaping every cell), `handbagSteps` and `handbagFaq` (`details` / `summary`).

### A4 — internal links

- Evidence: `handbagSizeVisualizerLinks` gives hub `/`, siblings `/bag-size-visualizer/`, `/clothing-length-visualizer/`, `/jewelry-size-visualizer/`, `/size-charts/`, guides `/guides/strap-drop/`, `/guides/garment-length/`, `/methodology/`, and the related deep link `/bag-size-visualizer/#crossbody-example`. `build.mjs` `handbagLinks` renders all of them as a list under `Related tools and guides`, and the header/category nav adds the site-wide routes.

### A5 — sitemap

- Evidence: `build.mjs` builds `dist/sitemap.xml` from `indexedPages`, and `lastModified` maps exactly one route: `/handbag-size-visualizer/` to `2026-12-05`. Only that route gets a `lastmod` element.
- PENDING-B: `grep` for `<loc>https://sizechart2.com/handbag-size-visualizer/</loc><lastmod>2026-12-05</lastmod>` in the generated sitemap.
- NOTE-1: the sitemap committed at the pinned base contains neither the new route nor any `lastmod`, so the committed `dist/` is pre-build.

### B1 — home section order

- Evidence: `size-lookup/home.json` `home.sections` is, in order, `tool-first` (`Tool first: paste specs or enter dimensions`), `pick-your-question` (`Pick your question: bags / necklaces / garments`), `hands-over` (`Each question hands over to its own tool page`), `one-line-per-item` (`One measuring line per item, details stay on its own page`). `build.mjs` loads that file, treats the first section as the tool block (`homeIsTool` matches `tool-first`) and emits the rest in array order via `homeNotesBlock`, each as `<section class="guides" id="...">` with its heading, body and list.
- The tool block also renders the hero (`homePage.h1`), the category nav and `<div id="tool">` before the other three sections, so the tool is above them on the page.

### B2 — home keywords

- Evidence: `home.title` = `Bag size comparison on body: handbag size visualizer, necklace length visualizer, clothing length visualizer`; `home.description` and `home.heroText` add `international clothing size`; `home.h1` = `Bag size comparison on body`. `hands-over.body` and the `Labels instead of numbers` item both name the international clothing size lookup. Those strings reach `<title>`, the meta description and the `<h1>` through `page("/", homePage.title, homePage.description, ...)` and `hero(...)`.
- Question links resolve through `homeTargets`, so the bags question points at `/handbag-size-visualizer/`, necklaces at `/necklace-length-visualizer/`, garments at `/clothing-length-visualizer/`, charts at `/size-charts/`.

### B3 — one measuring line per question

- Evidence: in `hands-over`, each of the three items opens with `One measuring line:` and hands the rest to its tool page; `one-line-per-item.body` states that bands, conversion tables and worked examples stay on the owning page. The bands and tables themselves live only in `seo-content.mjs` and are rendered only on the tool pages, not on `/`.
- NOTE-2: `/` still ends with the site-wide `guides()` block (three one-sentence cards), which is existing page furniture kept by the brief's instruction to preserve the rest of the page. It is not a fifth section and repeats no band or table.

### B4 — existing tools and interactions

- Evidence: `homeToolBlock` wraps the unchanged `workspace(kinds.bag.title)` inside `<div id="tool">`, so `Paste product specs`, `Enter dimensions`, `Try example`, `Swap A/B`, `Share comparison`, `Download diagram`, `#editor-body`, `#visuals`, `#results`, `#body-adjustment`, the profile and share dialogs and `/app.mjs` are all still on the page; `page("/", ..., "bag")` keeps `body data-tool="bag"`.
- PENDING-B: the client behaviour is unchanged in this change (`app.mjs` is not among the changed files), so the risk is regression from the new markup only. A browser pass over paste, manual entry and swap is the closing check.

### C1 — scope

- Evidence: the change is carried by three source files — `build.mjs`, `seo-content.mjs`, `size-lookup/home.json`. No pricing, payment, checkout, account or analytics module appears among them.
- Pricing: `build.mjs` still renders `/pricing/` exactly as before, from `pricingPage` imported from `pricing.mjs`, with no new argument; the new page's content contains no price, checkout or paywall control, and its only pricing reference is the site-wide header nav that every route gets from `siteHeader`.
- Analytics and verification: no analytics snippet is added; the only conditional head tag remains the pre-existing `waffo-verify` meta, emitted only on `/` for the production origin.
- PENDING-B (authoritative): the deterministic scope diff. `git diff --name-only da99e8a2..HEAD` is expected to list only `build.mjs`, `seo-content.mjs`, `size-lookup/home.json`, generated `dist/` output and this artifact; anything else, or any hit from the pricing/payment/analytics filter, is a scope violation.

## 4. Findings and routing

| ID | Finding | Routing |
| --- | --- | --- |
| GAP-1 | `bag-visualizer.mjs` is referenced by the new page and copied by the build but lies outside this task's read scope; the A/B drawing behaviour is unverified. | Owning task strat-2026-12-05-9dcbbbaf if the module is missing or does not draw both bags to scale on the adjustable body. |
| NOTE-1 | The committed `dist/` is stale: `dist/index.html` is still the pre-rework home (hero `See how it sizes up on you`, no four sections) and `dist/sitemap.xml` has neither `/handbag-size-visualizer/` nor any `lastmod`. | No code fix needed if deploy builds first. If the target serves the committed `dist/` as-is, the change is not live and the rebuilt `dist/` must be committed by the owning change. |
| NOTE-2 | The retained site-wide `How to measure` block still renders below the four sections on `/`. | None; consistent with keeping the rest of the page. |
| NOTE-3 | Two bag entry points now exist: header nav `Bags` still goes to `/bag-size-visualizer/`, while the home bags question routes to `/handbag-size-visualizer/`. | Owner decision; the brief lists `/bag-size-visualizer/` as a sibling, so this is not a defect. |
| NOTE-4 | `lastmod` is emitted only for the new route; `/` changed on 2026-12-05 but carries no `lastmod`. | None against this acceptance; recorded so the sitemap does not read as a full last-modified index. |

## 5. Verdict

- strat-2026-12-05-9dcbbbaf: PASS-S on structure, copy, links and sitemap wiring; publication still PENDING-B on the generated page. Closes only if `npm run build` produces `dist/handbag-size-visualizer/index.html` with the H1 and A/B hooks above and the sitemap entry carries `2026-12-05`.
- strat-2026-12-05-a726c485: PASS-S on the four-section order, the required keywords and the single measuring line per question; PENDING-B on the generated `/` and on the interactions still working in a browser.
- Scope: PASS-S on the source set; PENDING-B on the deterministic diff, which is the authoritative check.
- Nothing in this artifact replaces the runtime's build and diff results; if either fails, the fix goes back to the owning implementation task, not here.
