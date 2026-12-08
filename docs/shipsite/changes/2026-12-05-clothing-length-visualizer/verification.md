# Verification: garment sizer acceptance on built output

Status: blocking. Failed and unverifiable bullets are not waived. Source and dist were not modified. Reviewed the built files in this snapshot against pinned base b1cdf10f198fc72f34e2117a15ea78459c22df85. Required CI checks were not self-reported as run.

`seo-content.mjs` already defines the intended title, H1, four answers, and `lastModified: "2026-12-05"`. The built HTML and sitemap do not emit them.

## Change acceptance bullets

### 1. Title and H1 contain "garment sizer"; H1 still led by clothing length visualizer

Result: FAIL (blocking)

Rendered in `dist/clothing-length-visualizer/index.html`:

- title: `Clothing Length Visualizer | Size on Me`
- h1: `Clothing Length Visualizer`
- meta description: `Preview dress length by height and see where the hem lands. Compare lengths for dresses, tops, skirts and pants on an adjustable body reference.`
- JSON-LD name: `Clothing Length Visualizer`

"garment sizer" does not occur in the title or the H1. The H1 is only `Clothing Length Visualizer`, so the lead-term rule is met in isolation, but the required synonym is absent.

Source strings not rendered (`seo-content.mjs` `toolSeo.clothing`):

- title: `Clothing Length Visualizer, a garment sizer`
- h1: `Clothing length visualizer, a garment sizer`

### 2. Practical answers for garment sizer, garment length, clothes length, and clothing meter

Result: FAIL (blocking)

Counts in rendered `/clothing-length-visualizer` HTML:

- `garment sizer`: 0. No practical answer.
- `garment length`: 1, link text only: `How to measure garment length` targeting `/guides/garment-length/`. That is not an explanation of how to read garment length.
- `clothes length`: 0. No practical answer.
- `clothing meter`: 0. No practical answer.

Rendered body sections stop at `Where to measure` and `Where will this dress length hit?`. Section `id="garment-sizer-answers"` is not in the built page.

Source answers present in `seo-content.mjs` and not rendered:

- `What does a garment sizer show?` — `A garment sizer puts a listed length on a body at your height so you can see the hem before you order.`
- `How do you read garment length?` — `Garment length is the distance from the point the retailer starts measuring to the hem, and that starting point changes the answer.`
- `Where does the same clothes length fall on another height?` — `Clothes length stays fixed while the body under it changes.`
- `Should a clothing meter reading go in centimetres or inches?` — `A clothing meter is the tape you run from the retailer starting point to the hem.`

### 3. Visualizer input, A/B, share, and download still present; markup and scripts unchanged from base SHA 515e4860

Result: controls are present in built HTML. Unchanged-from-SHA check is NOT VERIFIED (blocking, not waived).

Exact rendered tool strings in `dist/clothing-length-visualizer/index.html`:

- `<body data-tool="clothing">`
- `<button type="button" id="units" data-action="units">cm / in</button>`
- `<button type="button" class="solid" data-action="paste" aria-controls="editor" aria-pressed="false">Paste product specs</button>`
- `<button type="button" data-action="manual" aria-controls="editor" aria-pressed="false">Enter dimensions</button>`
- `<button type="button" data-action="demo">Try example</button>`
- `<section class="editor" id="editor" aria-label="Product measurements">`
- `<div class="body-panel" id="editor-body"></div>`
- `<button type="button" data-action="swap">Swap A/B</button>`
- `<button type="button" data-action="share">Share comparison</button>`
- `<button type="button" data-action="export">Download diagram</button>`
- `<script type="module" src="/app.mjs"></script>`
- share dialog ids: `share-dialog`, `share-link`, `share-status`; copy control `data-action="copy"`

Height and garment-length inputs are not static HTML. They are mounted by `/app.mjs` into `#editor-body` and `#body-adjustment-fields`. The same `data-action` set (paste, manual, demo, swap, share, export) appears on the home studio markup. No extra tool control or disclosure was added in the rendered clothing chrome.

Blocking: this snapshot does not include the visualizer markup or scripts at base SHA 515e4860, and no diff against that SHA was supplied. Presence is not proof the interactive markup and scripts are unchanged. Not waived.

### 4. Home and /guides/garment-length/ link to /clothing-length-visualizer, and that page links back to home and the guide

Result: PASS for link existence in rendered HTML. Anchor text requested in the change notes is only partly met; that gap is recorded and does not replace the failed copy bullets.

Home `dist/index.html` → `/clothing-length-visualizer/` (two identical targets, no others):

- `<a data-category="clothing" href="/clothing-length-visualizer/">Clothing</a>` in header `nav[aria-label="Main navigation"]`
- `<a data-category="clothing" href="/clothing-length-visualizer/">Clothing</a>` in `nav.category`
- Anchor text: `Clothing`. It does not contain `garment sizer` or `clothing length`.

Guide `dist/guides/garment-length/index.html` → visualizer:

- `<a href="/clothing-length-visualizer/#dress-length-by-height">See where the same dress length falls at two heights</a>`
- Anchor text does not contain `garment sizer` or `clothing length`.
- Richer source anchors such as `clothing length visualizer` in `garmentMeasuringGuide` are not in this built page.

Visualizer `dist/clothing-length-visualizer/index.html` backlinks:

- Home: `<a class="brand" href="/">Size on Me</a>` in the header and the footer. Target `/`.
- Guide: `<a href="/guides/garment-length/">How to measure garment length</a>`
- Source-only backlink not rendered: `Other body references start on the <a href="/">home page</a>`.

### 5. Route lastModified is 2026-12-05

Result: FAIL (blocking)

Rendered sitemap entry in `dist/sitemap.xml`:

`<url><loc>https://sizechart2.com/clothing-length-visualizer/</loc></url>`

There is no `<lastmod>` child. The date `2026-12-05` does not appear anywhere in `dist/sitemap.xml`. No URL in that sitemap has a lastmod.

Source field not rendered: `toolSeo.clothing.lastModified` = `2026-12-05`.

### 6. No pricing, payment, analytics, or other-page changes; build not self-certified

Result: NOT VERIFIED (blocking, not waived)

No git diff was supplied. Pricing, checkout, billing, worker payment, and analytics paths were not in this snapshot, so zero changed files under those paths cannot be confirmed. Files available for this review:

- `dist/clothing-length-visualizer/index.html`
- `dist/index.html`
- `dist/guides/garment-length/index.html`
- `dist/sitemap.xml`
- `seo-content.mjs`
- `package.json`

`package.json` scripts are `build`, `preview:try-on`, `accounts:db`, and `accounts:dev`. That is the current file, not a diff. This review did not run the build or the required checks.

## Blocking summary

- Title and H1 "garment sizer": fail on rendered HTML.
- Four query answers: fail on rendered HTML.
- Sitemap lastmod `2026-12-05`: fail.
- Visualizer unchanged versus SHA 515e4860: not verified.
- Diff scope for pricing, billing, checkout, worker payment, analytics, and other routes: not verified.
- Three-direction links: present in rendered HTML at the targets listed above.
