# Analytics on the live site: QA evidence

Review task `task_a166662bca8f4a80a8e1` — verify that the loader reads `analyticsTags` and that the tags load on the built home page.
Pinned base commit `36893f8ad4bfd5013669855f17fcb2e8da12ba85`.
This task is a review, so no source file was modified; this document is its only output.

## 1. Method and limits

Read: `build.mjs`, `lib/analytics-tags.mjs`, `lib/site-config.json`, `worker/index.js`, `dist/index.html`, `docs/shipsite/changes/analytics-live/discovery.md`.

The review session had no shell, so nothing below is a self-reported build or test run. Every 'observed' value is transcribed from the committed bytes of those files, and every command is written out so it can be re-run verbatim by the runtime and by the owner.

Not in the readable set of this task, therefore **not verified here**: `dist/site-analytics.js` (the module the removed `analyticsLoader` constant used to point at), any `_headers` or static CSP source, the wrangler/CI build configuration, and every generated page other than `dist/index.html`.

## 2. Commands and observed output

### 2.1 Build with and without the production flag

```sh
npm run build                             # package.json scripts: "build": "node build.mjs"
NEXT_PUBLIC_BUILD_ENV=production npm run build
```

`build.mjs` reads the flag once and logs the tags it found when the flag is set:

- `const productionBuild=process.env.NEXT_PUBLIC_BUILD_ENV==="production";`
- `if(productionBuild&&Object.keys(analyticsTags).length)console.log("Analytics tags from lib/site-config.json: "+Object.keys(analyticsTags).join(", "));`
- `const analyticsLoader=renderAnalyticsLoader(productionBuild);`

Expected output:

| invocation | log line | analytics in the generated heads |
| --- | --- | --- |
| `npm run build` | none | none — `analyticsLoader(false)` returns an empty string |
| `NEXT_PUBLIC_BUILD_ENV=production npm run build` | `Analytics tags from lib/site-config.json: ga4, plausible` | one inline loader per page |

Observed in the pinned `dist/index.html`: the second row did not happen; the head closes with
`...<meta name="waffo-verify" content="2829a14ec36a60a33685b57537a6a2e3"></head>` and the page carries no analytics tag. That is the correct preview behaviour (check (c)) and it is also the finding behind check (b).

### 2.2 The config the loader reads

```sh
cat lib/site-config.json
```

Observed — the whole file:

```json
{
  "analyticsTags": {
    "ga4": "G-JWLLWGH41L",
    "plausible": {
      "src": "https://plausible.shipsolo.io/js/script.js",
      "domain": "sizechart2.com"
    }
  }
}
```

### 2.3 The loader reads `analyticsTags` and hardcodes no id

```sh
grep -n 'analyticsTags' lib/analytics-tags.mjs
grep -n 'site-config.json' lib/analytics-tags.mjs build.mjs
grep -nE 'G-JWLLWGH41L|sizechart2.com|plausible.shipsolo.io' lib/analytics-tags.mjs build.mjs worker/index.js
grep -n 'process.env' lib/analytics-tags.mjs
```

Observed:

- `lib/analytics-tags.mjs`:
  - `const config = JSON.parse(readFileSync(new URL('../lib/site-config.json', import.meta.url), 'utf8'));`
  - `const analyticsTags = config.analyticsTags ?? {};`
  - every other `analyticsTags` occurrence is a per-vendor guard on that object: `analyticsTags.ga4`, `analyticsTags.clarity`, `analyticsTags.gtm`, `analyticsTags.cloudflare`, and `if(analyticsTags.plausible&&analyticsTags.plausible.src){loadScript(analyticsTags.plausible.src,{'data-domain':analyticsTags.plausible.domain});}`
- `build.mjs`: `const analyticsTags=JSON.parse(readFileSync(new URL("./lib/site-config.json",import.meta.url),"utf8")).analyticsTags??{};`
- the grep for the owner's ids (`G-JWLLWGH41L`, `sizechart2.com`, `plausible.shipsolo.io`) in `lib/analytics-tags.mjs`, `build.mjs` and `worker/index.js` returns **0 matches**; the only fixed addresses in `lib/analytics-tags.mjs` are the four vendor bases in its `sources` constant.
- the grep for `process.env` in `lib/analytics-tags.mjs` returns **0 matches**: no id is read from the environment at build time.

### 2.4 Loader grep on the built home route

```sh
grep -c 'var analyticsTags=' dist/index.html
grep -o 'googletagmanager.com/gtag/js?id=[A-Za-z0-9-]*' dist/index.html
grep -o 'plausible.shipsolo.io/js/script.js' dist/index.html
grep -o '<script[^>]*>' dist/index.html
```

Observed on the pinned `dist/index.html` (built without the production flag):

```
0   # var analyticsTags=
0   # googletagmanager.com/gtag/js?id=
0   # plausible.shipsolo.io/js/script.js
2   # <script> elements: the JSON-LD block, and <script type="module" src="/app.mjs">
```

Expected on a production build of the same file: `1`, `1`, `1`, and three `<script>` elements (JSON-LD, the inline loader, `/app.mjs`), with the loader opening `var analyticsTags={"ga4":"G-JWLLWGH41L","plausible":{"src":"https://plausible.shipsolo.io/js/script.js","domain":"sizechart2.com"}}`.

### 2.5 Production CSP

```sh
grep -nE 'analyticsScriptHosts|plausibleScriptSource|Content-Security-Policy' worker/index.js
```

Observed:

- `analyticsScriptHosts` = `https://www.googletagmanager.com`, `https://*.google-analytics.com`, `https://*.clarity.ms`, `https://static.cloudflareinsights.com`, `https://cloudflareinsights.com`.
- `plausibleScriptSource(tags)` returns `new URL(tags.plausible.src).origin` (empty string when missing or unparsable), and `analyticsScriptSources()` adds that origin to the fixed list — so `https://plausible.shipsolo.io` is allowed without being written into `worker/index.js`.
- `contentSecurityPolicy(existing)` appends the sources to `script-src` / `script-src-elem` (falling back to the `default-src` list, or to `'self' 'unsafe-inline' 'unsafe-eval' blob:` when neither exists) and to `connect-src`; it widens an `img-src` only when one already exists.
- The header is attached only on production HTML: `if (isProductionRequest(url, env) && String(type).includes("text/html")) { headers.set("Content-Security-Policy", contentSecurityPolicy(headers.get("Content-Security-Policy"))); }`.

Runtime confirmation still owed: request the production home page and inspect the header, for example `curl -sI https://sizechart2.com/ | grep -i content-security-policy`, and check that the served header lists all five fixed hosts plus `https://plausible.shipsolo.io` in `script-src`.

## 3. Verdicts

| # | Check | Verdict |
| --- | --- | --- |
| a | loader reads `analyticsTags` from `lib/site-config.json`; no hardcoded GA4/Plausible id, no env-derived id | **PASS** (2.3) |
| b | built `dist/index.html` carries exactly one analytics loader and no vendor bootstrap inline elsewhere | **FAIL** on the pinned artifact: 0 loaders (2.4). The second half passes for this page — the only inline script is the JSON-LD block. |
| c | loader gated on the production build flag; preview emits nothing | **PASS** (2.1, 2.4) |
| d | script elements created only for the five allowed vendor URLs, Plausible src taken from config | **PASS** (3.d below) |
| e | production CSP carries the required hosts and no other directive changed | **PASS**, with the documented `connect-src` / `img-src` widening noted in 4 D3 |

### 3.d The five addresses the loader can produce

The only element-creating code is `function loadScript(src,attributes){...document.head.appendChild(script);}`, and the only call sites are:

| tag | created src | guard |
| --- | --- | --- |
| GA4 | `https://www.googletagmanager.com/gtag/js?id=<analyticsTags.ga4>` | `if(analyticsTags.ga4)` |
| Clarity | `https://www.clarity.ms/tag/<analyticsTags.clarity>` | `if(analyticsTags.clarity)` |
| GTM | `https://www.googletagmanager.com/gtm.js?id=<analyticsTags.gtm>` | `if(analyticsTags.gtm)` |
| Cloudflare | `https://static.cloudflareinsights.com/beacon.min.js` with `data-cf-beacon` | `if(analyticsTags.cloudflare)` |
| Plausible | `analyticsTags.plausible.src` (read from the config) with `data-domain` | `if(analyticsTags.plausible&&analyticsTags.plausible.src)` |

No other URL is created, and no URL is composed from anything except the four bases above and the config. The vendor bootstraps (`gtag('js', ...)`, `gtag('config', ...)`, the `gtm.start` dataLayer push, the `clarity.q` shim) are ordinary statements inside the emitted loader, not injected script text. `script.async = true` is set on every created element; `defer` is not used anywhere.

## 4. Defects and risks found (reported, not fixed)

- **D1 — release blocker if the production build does not export the flag.** `npm run build` is `node build.mjs`, which sets no environment. Unless the deploy pipeline exports `NEXT_PUBLIC_BUILD_ENV=production`, `renderAnalyticsLoader(false)` returns an empty string and the live home page will still load neither Plausible nor GA4 — the exact symptom this change was opened to fix. The pinned `dist/index.html` shows that state. Confirm the production build invocation and re-grep after it; the required check `npm run build` must be run with the flag set.
- **D2 — the loader is an inline classic `<script>`.** `contentSecurityPolicy()` appends hosts but never adds `'unsafe-inline'` (nor a nonce) to an existing `script-src`. If any upstream CSP already defines `script-src` without `'unsafe-inline'`, the loader is blocked and no tag runs. Verify the served header on the live page includes `'unsafe-inline'`, or move the loader to a nonce/hash.
- **D3 — widening beyond `script-src`.** By design the builder also appends the vendor hosts to `connect-src` and to an already-present `img-src`. Check (e) reads 'no other directive changed', so this is recorded as a deliberate, vendor-required widening rather than an unrelated change; review it if the literal wording is to be enforced.
- **D4 — observation, not a defect.** `build.mjs` parses `lib/site-config.json` into its own `analyticsTags` but only uses it for the log line; the loader re-reads the same file inside `lib/analytics-tags.mjs`. The two can never disagree, but the duplicate read is dead weight.
- **D5 — coverage gap.** `dist/site-analytics.js` and the other generated pages were outside this task's readable set, so 'no vendor bootstrap inline elsewhere' was checked on `dist/index.html` only, and 'no other directive changed' was reviewed from the `contentSecurityPolicy()` source rather than from a served header.

## 5. What the owner will see

Source-level wiring for Plausible and GA4 is in place: it reads only `lib/site-config.json` (a), is off in previews (c), creates only the five allow-listed vendor URLs (d) and allows their hosts in the production CSP (e). The live home page will load Plausible and GA4 once the production build runs with `NEXT_PUBLIC_BUILD_ENV=production` (b / D1) and the served CSP permits the inline loader (D2); Shipsite's read of the production page is the final evidence.
