# Analytics on the production site — discovery

Pinned base commit: `74a96e9e00c60dd60401edb76dc66576109e1be0`

Scope of this note: it only records where the two implementation tasks must touch code.
No production code (`build.mjs`, `worker/index.js`) is changed here.

## 1. Config source

`lib/site-config.json` is the single canonical source of analytics ids. It holds:

```json
{"analyticsTags":{"ga4":"G-JWLLWGH41L","plausible":{"src":"https://plausible.shipsolo.io/js/script.js","domain":"sizechart2.com"}}}
```

No analytics id may be written into a component, a template string, or read from an
evironment variable at build time; the loader must `import`/read `analyticsTags` from this file.
At base commit no analytics id appears anywhere else in the repository, so this file is the
only place ids exist.

## 2. Where the shared document head is emitted (build.mjs)

File: `build.mjs`
Function: `page(route, title, desc, content, tool = "", index = true)`

The function builds one HTML string and writes it with a single call near the end of the function:

```js
writeFileSync(dir+"index.html", '<!doctype html><html lang="en"><head>' + ... + '</head><body data-tool="'+tool+'">' ... )
```

The `<head>` segment of that concatenation is the one and only shared head template for every
generated page under `dist/` (`dist/index.html`, `dist/<route>/index.html`, …). Anything appended
by the analytics loader must be injected there (e.g. right before the closing `</head>`), so it is
rendered for every generated page exactly once.

Notes for the implementer:

- Import of `seo-content.mjs` / `lib/site-config.json` at the top of `build.mjs` is where the
  config is read (build.mjs is ESM, `package.json` has `"type": "module"`; a JSON import needs an
  import assertion or `JSON.parse(readFileSync(...))` — `readFileSync` is already imported in
  build.mjs).
- One page is not produced by `page()`: `dist/ai-try-on/index.html`, which is written from
  `ai-try-on/index.html` via `readFileSync(...).replace(...)` + `writeFileSync`. If the loader must
  appear there too, that second write is the place; it is a separate, explicit insertion point.
- `dist/llms.txt`, `dist/sitemap.xml`, `dist/robots.txt` are not HTML heads and need no change.

## 3. How production vs preview is signalled today

There is **no** `NEXT_PUBLIC_BUILD_ENV` (or any other build-env variable) in this repository at the
pinned commit: the string does not appear in `build.mjs`, `package.json`, or
`scripts/build-worker.mjs`. This is a static, non-Next.js site (`npm run build` → `node build.mjs`),
so the Google-Analytics-style `NEXT_PUBLIC_BUILD_ENV=production` gate does not exist yet and must
be introduced by the implementation task.

The only production/preview discriminator that exists today is the site origin, read at the top of
`build.mjs`:

```js
const origin = new URL(process.argv[2] || "https://sizechart2.com").origin;
```

and it is used as the production test for site verification inside `page()`:

```js
const siteVerification = route === "/" && origin === "https://sizechart2.com" ? '<meta name="waffo-verify" ...>' : "";
```

So the current, already-working expression for "this is the production build" is
`origin === "https://sizechart2.com"`. The implementation task should make the production gate
(`process.env.NEXT_PUBLIC_BUILD_ENV === "production"`, supplied by the release environment) and/or
this `origin` check the single documented condition, evaluated only in `build.mjs` at build time —
never at runtime in the browser.

## 4. Where the CSP directive lives (worker/index.js)

File: `worker/index.js`

There is **no `Content-Security-Policy` header emitted today** — a CSP directive location does not
yet exist in this file. The only place response headers are constructed is the default export's
request handler:

```js
export default {
  async fetch(request, env) {
    ...
    const headers = new Headers({
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": ...,
      "ETag": etag,
    });
    if (["/account/", "/pricing/"].includes(pathname)) headers.set("Referrer-Policy", "no-referrer");
    ...
  },
};
```

That `new Headers({...})` block (plus the following `headers.set(...)` lines) is the single point in
`worker/index.js` where a `Content-Security-Policy` (or any security header) has to be added, for
the static-asset responses served out of `assets`. Early returns (404 `new Response("Page not found")`,
the 308 trailing-slash redirect, account/billing/try-on routes) build their own responses and bypass
this block, so they are unaffected.

The CSP edit must allow, at minimum:

- `https://www.googletagmanager.com` (GA4 gtag.js, GTM)
- `https://*.google-analytics.com` (GA4 beacons)
- `https://*.clarity.ms` (Clarity tag)
- `https://static.cloudflareinsights.com` and `https://cloudflareinsights.com` (Cloudflare Web Analytics)
- the host of `analyticsTags.plausible.src` → `https://plausible.shipsolo.io` (read from
  `lib/site-config.json`, not hardcoded)

## 5. Facts the QA/verification step can rely on

- `node -e "JSON.parse(require('fs').readFileSync('lib/site-config.json','utf8'))"` must succeed.
- `analyticsTags.ga4 === "G-JWLLWGH41L"`, `analyticsTags.plausible.src ===
  "https://plausible.shipsolo.io/js/script.js"`, `analyticsTags.plausible.domain === "sizechart2.com"`.
- Optional vendor keys (`clarity`, `gtm`, `cloudflare`) are intentionally absent: the loader must
  render each tag only when its key exists, so today only GA4 and Plausible are emitted.
