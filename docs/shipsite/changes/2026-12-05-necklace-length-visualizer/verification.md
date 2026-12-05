# Verification evidence — growth change 2026-12-05

Records: `strat-2026-12-05-fbf21bec` (tool_ux, page `/`), `strat-2026-12-05-64242b67` (new_page, keyword *necklace length visualizer*).

| Field | Value |
| --- | --- |
| Task | `task_579b95ae055a412b9184` — Verify build, sitemap freshness and scope containment |
| Change | `chg-12f9f23fd54942f088f1` |
| Pinned base commit (snapshot) | `566e12e5aa20dbf988cc7f937381c803d2a3e1c3` |
| Diff-review base SHA | `74a96e9e00c60dd60401edb76dc66576109e1be0` |
| Content change date | 2026-12-05 |
| Risk | low |

No build, test run, preview, PR, merge or deployment was executed or observed while writing this note. `npm run build` and the deterministic diff review against `74a96e9e00c6` are executed by the runtime / CI; the sections below separate **what the readable snapshot proves** from **what the runtime must still confirm**.

---

## (a) Homepage tool events wired to existing analytics

**What the snapshot proves**

- `size-lookup/client.ts` adds no analytics vendor and injects no script. It reads the globals the page already leaves behind and forwards events to whichever one exists:

```ts
/**
 * The analytics this page already loads, read back from the globals its own
 * snippet leaves behind: a first-party helper, the tag layer's queue, or the
 * function a page-view script defines. Nothing is downloaded or injected here.
 */
```

  Detection order: `window.somTrack` → `window.dataLayer.push({event, ...params})` → `window.gtag("event", …)` → `window.umami.track` → `window.plausible(event, {props})`; returns `null` when none is present, in which case the event is only announced on the document.
- `createTrack()` emits two funnel steps from the tool — the interaction (`track(...)` from the tool component) and the answer it produced — with a de-duplicating `Set` keyed on `event + JSON.stringify(params)` so a repeated identical interaction is sent once:

```ts
sink?.(event, params);
document.dispatchEvent(new CustomEvent("som:analytics", { detail: { event, ...params } }));
```

- No analytics configuration, tag-manager snippet, vendor key or new third-party origin appears in any file in this snapshot. The only new network-visible artefact is the same-origin bundle `/lookup-assets/client.js`.

**Gap still open for the runtime (G1)**

`build.mjs` loads that bundle only on the size-lookup route:

```js
(lookup?'<script type="module" src="/lookup-assets/client.js"></script>':'')
```

where `const lookup=route==="/size-charts/";`. The built homepage in this snapshot (`dist/index.html`) therefore contains no event call at all — only `<script type="module" src="/app.mjs"></script>` and the `<body data-tool="bag">` marker. The homepage studio tool's script `dist/app.mjs` was **not included in the loaded snapshot contents**, so whether the `/` tool reports “tool used” and “result” cannot be confirmed from this note. Runtime check:

```sh
npm run build
grep -n 'som:analytics\|analytics\|"event"' dist/index.html dist/app.mjs | head -40
```

If `dist/app.mjs` contains no sink for the studio tool, `strat-2026-12-05-fbf21bec` is **not** satisfied for the homepage and the change needs a follow-up implementation task. This note does not assert that it is satisfied.

---

## (b) Necklace length visualizer page

Source of the route: `build.mjs` builds a `necklaceLengthVisualizer` block and appends it only for the necklace tool route —

```js
page(link(key),k.title,seo.description??notes[key],studio(k.title,intro,more+extra+(key==="necklace"?necklaceLengthVisualizer:""),k.title),key);
```

with `link("necklace")` = `/necklace-length-visualizer/` (from `kinds.necklace.path`).

**Title and H1 (primary keyword)**

- `<title>` is built as `'<title>'+title+' | '+site+'</title>'` with `title = kinds.necklace.title` → `Necklace Length Visualizer | Size on Me` (no `lookupPages` override exists for this route).
- H1 is emitted by `hero(title, subtitle)` → `<h1>Necklace Length Visualizer</h1>`.

The exact lowercase search string appears in the body copy: “Necklace length visualizer: where 14 to 30 inches land”.

**Tool control (14/16/18/20/24/30 in with cm)**

- Six radios `name="necklace-length"` with values `14`, `16`, `18` (checked), `20`, `24`, `30`; each label carries the centimetre equivalent (35.6 / 40.6 / 45.7 / 50.8 / 61.0 / 76.2 cm).
- A neck-and-chest SVG (`viewBox="0 0 200 264"`, `role="img"` with `<title>`) draws the chain (`#necklace-chain` path), a dashed neck-base guide (`#necklace-guide`), the drop point (`#necklace-drop`) and a numeric label (`#necklace-drop-label`); an inline, dependency-free script rewrites the path/point/label and the `aria-live="polite"` caption (`#necklace-caption`) on change.

**Length segments** — `#necklace-length-segments` defines each named segment in inches and cm: choker 14–16 in (35.6–40.6 cm), princess 18 in (45.7 cm), matinee 20–24 in (50.8–61 cm), opera 28–36 in (71–91 cm), rope 36 in+ (91.4 cm+), plus a full table (`Length / Centimetres / Name / Where it lands / Drop on the figure`).

**Height and neckline guidance** — `#necklace-height-neckline` gives three height bands (under ~160 cm, ~165 cm reference, over ~172 cm) and a table of `16 / 18 / 20 / 24 in` against crew neck, V-neck and turtleneck.

**How to measure the drop you want** — `#necklace-measure-drop`, four ordered steps plus a note on measuring a chain you already own, linking to `/guides/necklace-length/`.

**FAQ** — `#necklace-faq` with seven `<details>` answers: “What length is a choker?”, “Where does an 18-inch necklace fall?”, “How do I convert necklace length to cm?”, “What length is a matinee necklace?”, “Does the same chain fall differently on a tall person?”, “What necklace length works with a V-neck?”, “How do I measure the length I want without a tape measure?”

**Internal links (hub, siblings, related)** — `#necklace-more-tools` links `https://…/` (“Compare bags, necklaces and clothing on the same body reference”) as the hub/comparison entry, plus siblings and related pages: `/jewelry-size-visualizer/`, `/bag-size-visualizer/`, `/clothing-length-visualizer/`, `/earring-size-visualizer/`, `/bracelet-size-guide/`, `/ring-size-guide/`, `/size-charts/#visual-references`, `/guides/necklace-length/`, `/guides/strap-drop/`, `/methodology/`. The page also inherits the site header nav (Bags / Jewelry / Clothing / Size charts).

**No paywall or new paid control** — the block contains no `data-checkout`, no `/pricing/` link, no plan name and no price string, consistent with “本站当前全免费、没有价格页，本页不设付费墙”.

**Stale artefact in this snapshot (G2)**

`dist/necklace-length-visualizer/index.html` as stored in this snapshot is **older than the source**: it has the hero, the “Where does an 18-inch necklace fall?” chart section and the size-lookup-style tool shell, but none of `#necklace-length-visualizer` (radios), `#necklace-length-segments`, `#necklace-height-neckline`, `#necklace-measure-drop`, `#necklace-faq` or `#necklace-more-tools`. `dist/` is generated by `npm run build`; that build has to run before the “build output contains the new route and its sections” criterion can be evaluated. Runtime check:

```sh
npm run build
for id in necklace-length-visualizer necklace-length-segments necklace-height-neckline necklace-measure-drop necklace-faq necklace-more-tools; do
  grep -c "id=\"$id\"" dist/necklace-length-visualizer/index.html
done
grep -c 'name="necklace-length"' dist/necklace-length-visualizer/index.html   # expect 6
grep -o '<h1>[^<]*</h1>' dist/necklace-length-visualizer/index.html           # expect Necklace Length Visualizer
grep -o '<title>[^<]*</title>' dist/necklace-length-visualizer/index.html
```

**Observation (O1, informational)** — the meta description for this route comes from `toolSeo.necklace.description` and opens with “Compare 16-inch and 18-inch necklace lengths…”; the primary keyword is in the title and H1 (as required) but not in the description. Acceptance does not require it; no change made here.

---

## (c) Sitemap entry and lastModified

`build.mjs` carries the real content-change date explicitly and writes it only where one exists:

```js
// The date a route's content last changed for real, written into the sitemap.
const contentChangedAt=new Map([["/necklace-length-visualizer/","2026-12-05"]]);
```

```js
const changed=contentChangedAt.get(route);
return "  <url><loc>"+escapeHtml(origin+route)+"</loc>"+(changed?"<lastmod>"+changed+"</lastmod>":"")+"</url>";
```

The route is registered through the normal `page()` path (it is indexed, so it is in `indexedPages` and lands in `dist/sitemap.xml` in insertion order, after `/bag-size-visualizer/`), and **every other route stays without `<lastmod>`** — no dates are invented for pages that did not change.

**Stale artefact in this snapshot (G3)** — the stored `dist/sitemap.xml` lists the URL without a date:

```xml
<url><loc>https://sizechart2.com/necklace-length-visualizer/</loc></url>
```

That file predates the change. After `npm run build` the entry must read:

```xml
<url><loc>https://sizechart2.com/necklace-length-visualizer/</loc><lastmod>2026-12-05</lastmod></url>
```

Runtime check:

```sh
grep -n 'necklace-length-visualizer' dist/sitemap.xml
grep -c '<lastmod>' dist/sitemap.xml     # expect 1
grep -c '<lastmod>2026-12-05</lastmod>' dist/sitemap.xml   # expect 1
```

---

## (d) Scope containment (pricing, payment, analytics config, unrelated pages)

Files that carry the change, per the readable snapshot:

| File | Change visible here |
| --- | --- |
| `build.mjs` | new `necklaceLengthVisualizer` block for the necklace route; `contentChangedAt` map + `<lastmod>` emission |
| `seo-content.mjs` | `toolSeo.necklace.intro` / `.description`, guide link, `#necklace-length-chart` extra section |
| `size-lookup/client.ts` | `existingSink()` + `createTrack()` (funnel events, no vendor added) |

Nothing in those files imports, formats or gates pricing or payment code.

Evidence that pricing / payment are untouched by this change:

- `dist/plans.mjs` still holds exactly the pre-existing `free 0 / plus 6.99 / pro 12.99` table; no necklace reference.
- `dist/pricing-ui.mjs` still posts only to `/api/billing/checkout` and `/api/billing`, and `dist/pricing/index.html` still shows the pre-existing disabled “Coming soon” buttons. No checkout, plan, credit or entitlement string appears in the new page source.
- The necklace route is built by the same generic `page()` call as every other tool route; it does not receive `pricing.css`, `pricing-ui.mjs`, `account.mjs` or any billing markup.
- No analytics configuration file exists among the changed paths; the tracking reads existing globals only, and no script tag for a third-party origin is added anywhere in `build.mjs`.
- Unrelated pages are not rewritten: the only route-level conditionals added are `key === "necklace"` (the necklace tool page), `route === "/"` verification meta (pre-existing) and the single sitemap date entry. Other routes' copy, sections and canonical URLs are built from unchanged inputs.

Runtime check (deterministic diff review against the base SHA):

```sh
git diff --stat 74a96e9e00c60dd60401edb76dc66576109e1be0
git diff 74a96e9e00c60dd60401edb76dc66576109e1be0 -- dist/plans.mjs dist/pricing-ui.mjs dist/account.mjs pricing.mjs policies.mjs
```

The second command must be empty; if it is not, the “no pricing / payment / analytics configuration changes” criterion fails and this change must not be promoted.

---

## Summary of what is verified here vs. left to the runtime

| Criterion | Status in this note |
| --- | --- |
| (a) homepage reports tool-used / result events through existing analytics; no analytics config added | **Not confirmed** — sink exists and adds no vendor, but `dist/app.mjs` (homepage script) was not in the loaded snapshot and `dist/index.html` shows no event call. See G1. |
| (b) new route in build output with title/H1 keyword, tool control, segments, height/neckline guidance, FAQ, internal links | **Source-verified**; the stored `dist/` page is stale (G2) and must be regenerated by the runtime build. |
| (c) sitemap lists the route with `lastModified` = real content-change date | **Source-verified** (`2026-12-05`); the stored `dist/sitemap.xml` is stale (G3) and must be regenerated. |
| (d) no pricing / payment / analytics config / unrelated-page changes | **Read-only inspection: none found.** Confirmation requires the deterministic diff review (commands above). |
| `npm run build` succeeds | **Not run here.** Executed by the runtime / CI. |

Open items to resolve before the change is called done:

1. **G1** — confirm the homepage studio tool emits “tool used” and “result” events through the existing sink; if `dist/app.mjs` has no such calls, `strat-2026-12-05-fbf21bec` is unmet and needs a follow-up task.
2. **G2** — run `npm run build` and re-check the necklace page sections and title/H1 in `dist/`.
3. **G3** — run `npm run build` and confirm the single `<lastmod>2026-12-05</lastmod>` on the necklace URL and nowhere else.
4. **Deterministic diff review** against `74a96e9e00c60dd60401edb76dc66576109e1be0` must be clean for `dist/plans.mjs`, `dist/pricing-ui.mjs`, `dist/account.mjs`, the pricing page and any analytics configuration.

Nothing in this note should be read as a deployment, preview, PR or merge record.
