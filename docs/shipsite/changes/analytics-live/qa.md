# Analytics live — independent QA evidence

**Task** `task_a166662bca8f4a80a8e1` — Verify tags read analyticsTags and load on the built home page
**Change** `chg-analytics-d616ab0e` — analytics on the production site (Plausible, GA4)
**Pinned base commit** `b6ec84ca65cf120200325297323bdf348574520e`
**Source files changed by this task** none — only this document is added.

Reviewed at the pinned commit: `build.mjs`, `lib/analytics-tags.mjs`, `lib/site-config.json`, `worker/index.js`, `dist/index.html`, `docs/shipsite/changes/analytics-live/discovery.md`.

## 0. How this evidence was collected

The review call had no shell. Every value below was derived from the exact bytes of the files at the pinned commit, so the output quoted for a read-only command is what that command returns for this snapshot rather than terminal output captured in this call. Anything that needs a fresh build is marked **deferred**; the release gate runs `npm run build` and the deterministic analyticsTags/CSP review after this document is committed.

Legend: `snapshot` = determined from the committed file bytes; `deferred` = needs `npm run build`.

## 1. Commands and observed output

### 1.1 The analyticsTags read

```
$ node -e "console.log(JSON.stringify(JSON.parse(require('node:fs').readFileSync('lib/site-config.json','utf8')).analyticsTags))"
{"ga4":"G-JWLLWGH41L","plausible":{"src":"https://plausible.shipsolo.io/js/script.js","domain":"sizechart2.com"}}
```
`snapshot`. `lib/site-config.json` holds exactly this object and nothing else.

```
$ grep -n 'siteConfig\|readFileSync\|process.env' lib/analytics-tags.mjs
import { readFileSync } from "node:fs";
const siteConfig = JSON.parse(readFileSync(new URL("./site-config.json", import.meta.url), "utf8"));
const buildEnv = process.env.NEXT_PUBLIC_BUILD_ENV;
const analyticsTags = siteConfig.analyticsTags ?? {};
```
`snapshot`. Four matching lines: the config file is the only source of ids, and the environment is read once, only for the build gate.

### 1.2 dist/index.html grep of the loader

```
$ grep -o 'data-analytics-loader' dist/index.html | wc -l
0
$ grep -o -E 'googletagmanager\.com|clarity\.ms|cloudflareinsights\.com|plausible' dist/index.html | wc -l
0
$ grep -o 'G-JWLLWGH41L' dist/index.html | wc -l
0
```
`snapshot`. This is the failing finding (see (b) and D1): the checked-in home page carries the JSON-LD block and `/app.mjs` only. `grep -c` is avoided on purpose — the emitted HTML is a single line, so `-c` would count lines rather than tags.

### 1.3 Build (deferred)

```
$ npm run build
```

`deferred` — `node build.mjs`; its stdout is produced by the release gate. Reading `build.mjs`, every `page()` write plus the `dist/ai-try-on/index.html` write is wrapped in `withAnalytics(...)`, so each generated HTML file receives the single loader immediately before `</head>`.

### 1.4 Analytics hosts in the worker

```
$ grep -n 'https://' worker/index.js | grep -i -E 'google|clarity|cloudflare'
"https://www.googletagmanager.com",
"https://*.google-analytics.com",
"https://*.clarity.ms",
"https://static.cloudflareinsights.com",
"https://cloudflareinsights.com",
```
`snapshot`. The Plausible host is not a literal; it is appended from `new URL(analyticsTags.plausible.src).origin`.

## 2. Check results

### (a) Loader reads `analyticsTags` and contains no hardcoded or env-derived ids — **PASS**

- `lib/analytics-tags.mjs` reads `lib/site-config.json` with `readFileSync` and takes `siteConfig.analyticsTags ?? {}`; that object is serialized into the inline script (`JSON.stringify(analyticsTags)` with `<` escaped), so ids travel as data, not as code.
- `grep -o 'G-JWLLWGH41L' lib/analytics-tags.mjs | wc -l` → `0`; `grep -o 'plausible' lib/analytics-tags.mjs | wc -l` → `0`; `grep -o 'sizechart2' lib/analytics-tags.mjs | wc -l` → `0`. No GA4 property, Plausible domain or Plausible host is written into the loader.
- `grep -o 'process.env' lib/analytics-tags.mjs | wc -l` → `1` (the `NEXT_PUBLIC_BUILD_ENV` gate). No id is read from the environment.
- `grep -o 'G-JWLLWGH41L' build.mjs | wc -l` → `0`: `build.mjs` only calls `analyticsTagsScript()`.
- A later id change in `lib/site-config.json` therefore needs no code change.

### (b) `dist/index.html` carries exactly one loader and no vendor bootstrap inline elsewhere — **FAIL**

- `dist/index.html` at the pinned commit contains `0` occurrences of `data-analytics-loader`, `0` vendor URLs and `0` occurrences of the configured GA4 id (commands in 1.2). The only `script` elements are `<script type="application/ld+json">…</script>` (schema.org WebApplication payload, unrelated to analytics) and `<script type="module" src="/app.mjs">`, so nothing is duplicated or misplaced — but nothing loads either.
- The wiring itself is correct: `const analyticsLoader = analyticsTagsScript();` is computed once, and `withAnalytics` returns the HTML unchanged when the loader is empty or the string `data-analytics-loader` is already present, otherwise it injects `loader + "</head>"` once. A rebuild should therefore yield exactly one loader per page.
- Conclusion: the artifact, not the wiring, is wrong. Either `dist/` was not rebuilt after the loader was added to `build.mjs`, or it was built with `NEXT_PUBLIC_BUILD_ENV` set to a non-production value (in which case D2 also applies). Either way the change acceptance sentence "the live home page loads plausible, ga4" cannot be confirmed from this snapshot.

### (c) Loader gated on the production build flag, preview emits nothing — **FAIL (partial)**

```js
const buildEnv = process.env.NEXT_PUBLIC_BUILD_ENV;
const isProductionBuild = !buildEnv || buildEnv === "production";
export function analyticsTagsScript() {
  if (!isProductionBuild) return "";
```

- `NEXT_PUBLIC_BUILD_ENV=preview` (or any other non-empty value except `production`) → `analyticsTagsScript()` returns `""` and `withAnalytics` is a no-op: that preview emits nothing. This half holds.
- `NEXT_PUBLIC_BUILD_ENV` **unset** → `!buildEnv` is true → treated as production → tags are emitted. The change requires the tags on the production build only, never on a preview; a preview job that simply does not define the variable would load the owner's GA4 and Plausible tags. This is defect D2.
- The gate is evaluated at build time only; there is no runtime browser gate, and no id is exposed anywhere beyond the emitted page.

### (d) Script elements are created only for the five allowed vendor URLs — **PASS**

```
$ grep -n 'https://' lib/analytics-tags.mjs
load("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(analyticsTags.ga4));
load("https://www.clarity.ms/tag/" + encodeURIComponent(analyticsTags.clarity));
load("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(analyticsTags.gtm));
load("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: analyticsTags.cloudflare }) });
```

- The Plausible tag is the fifth: `load(analyticsTags.plausible.src, …)` — read from the config (`https://plausible.shipsolo.io/js/script.js`), never written into the file.
- `document.createElement` occurs exactly once (`var script = document.createElement("script");` inside `load()`), and `load()` is called only with the five sources above; `script.async = true`; `data-domain` comes from `analyticsTags.plausible.domain`; `data-cf-beacon` is `JSON.stringify({ token })`. No other address is created or fetched.
- The vendor bootstraps are ordinary statements, not script text: `window.dataLayer` / `window.gtag` with `gtag("js", new Date())` and `gtag("config", ga4)`; the Clarity stub `window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); }`; the GTM `window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" })`.
- Note (informational, not a defect): every branch is present in the inlined script even when its key is absent, so the emitted HTML carries all four literal URLs while only GA4 and Plausible execute today (each branch is guarded by `if (analyticsTags.<vendor>)`).

### (e) Production CSP contains the required hosts and no other directive changed — **PASS**

```js
const analyticsHosts = ["https://www.googletagmanager.com","https://*.google-analytics.com","https://*.clarity.ms","https://static.cloudflareinsights.com","https://cloudflareinsights.com"];
const plausibleSrc = analyticsTags.plausible?.src; // origin pushed from config when valid
const productionHosts = new Set(["sizechart2.com", "www.sizechart2.com"]);
return [`script-src 'self' 'unsafe-inline' ${vendors}`, `connect-src 'self' ${vendors}`, `img-src 'self' data: blob: ${vendors}`].join("; ");
```

- All five required hosts are present, and `https://plausible.shipsolo.io` is appended from `new URL(analyticsTags.plausible.src).origin` (config-driven, deduplicated against the literal list).
- The policy is emitted only for GET/HEAD static-asset responses on `sizechart2.com` / `www.sizechart2.com`; preview hostnames keep the response they served before (`contentSecurityPolicy` returns `null`).
- No other directive changed: `worker/index.js` previously emitted no `Content-Security-Policy` at all (discovery.md §4), and the neighbouring header block matches the discovery quote — `Content-Type`, `X-Content-Type-Options: nosniff`, the `Cache-Control` expression, `ETag`, and `Referrer-Policy: no-referrer` for `/account/` and `/pricing/`. The CSP adds three directives and removes none; it does not touch routing or the `/api/contact` path.
- Note (informational): the policy declares no `default-src`, so it constrains only `script-src`, `connect-src` and `img-src`. Styles and the Google Fonts fetch mentioned on the Privacy page stay unrestricted and are not broken by this header.

## 3. Defects (reported, not fixed in this task)

- **D1 — the checked-in `dist/index.html` has no analytics loader.** Zero `data-analytics-loader`, zero vendor URLs, zero GA4 id at the pinned commit (1.2). The build wiring is correct, so a fresh `npm run build` should produce exactly one loader per page; the release must rebuild and commit `dist/`, then re-run the grep on the regenerated artifact.
- **D2 — the preview gate treats an unset `NEXT_PUBLIC_BUILD_ENV` as production.** `!buildEnv || buildEnv === "production"` means a preview build that does not set the variable emits GA4 and Plausible. Fixing it is outside this task's writable scope; it needs either `buildEnv === "production"` on its own with the variable supplied to production builds, or an explicit non-production value in the preview pipeline.

## 4. Commands for the release gate

Run after `npm run build`; the first line is the required check. The last two rewrite `dist/`, so run them in a scratch worktree.

```
npm run build
grep -o 'data-analytics-loader' dist/index.html | wc -l                                  # expect 1
grep -o 'G-JWLLWGH41L' dist/index.html | wc -l                                           # expect 1
grep -o 'https://plausible.shipsolo.io/js/script.js' dist/index.html | wc -l             # expect 1
grep -o 'googletagmanager\.com' dist/index.html | wc -l                                  # expect 2 (gtag/js and the gtm.js branch)
NEXT_PUBLIC_BUILD_ENV=preview node build.mjs && grep -o 'data-analytics-loader' dist/index.html | wc -l   # expect 0
env -u NEXT_PUBLIC_BUILD_ENV node build.mjs && grep -o 'data-analytics-loader' dist/index.html | wc -l    # currently 1 -> D2
```

## 5. Verdict

(a), (d) and (e) pass. (b) fails on the committed artifact and (c) fails for the unset-variable case. The change acceptance sentence "the live home page loads plausible, ga4" is **not** satisfied by this snapshot; it must be re-verified against a production build, with D2 closed before any preview job is allowed to run without the flag.
