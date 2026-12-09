# Review: analytics tag loader, build injection and worker CSP

Change: `chg-analytics-95b53425-v3` — install the site's measurement (Microsoft Clarity) on the live site.
Task: `task_cc033bcef4c040cf9ea1` (review artifact only).
Pinned base: `a5f734cd539fd5fdac6747985a028fef3fea44d`.
Scope of this review: read-only. No implementation file and no `dist/` file was edited by this task.

## Verdict

**PASS for the reviewed code paths.** The production build wires one loader module into every
page's `<head>`, that module reads every measurement id from
`lib/site-config.json → analyticsTags`, and the Clarity tag is appended from
`analyticsTags.clarity` on production builds only. The Clarity script host (`*.clarity.ms`)
and the other vendor hosts are allowed by the production CSP in `worker/index.js`.

Acceptance item checked by this review: *home-page generation includes the loader, code reads
analyticsTags, and Clarity is production-gated.* All three hold in source. See "Caveats" for
two non-blocking observations.

## Evidence 1 — home-page generation includes the loader

`build.mjs` declares one shared tag and appends it to the head of every generated document:

```js
const analyticsLoader='<script type="module" src="/site-analytics.js"></script>';
```

The single page writer emits it immediately before `</head>`:

```js
...+schema+siteVerification+analyticsLoader+'</head><body data-tool="'+tool+'">'
```

The home page is emitted through that same writer:

```js
page("/","Size charts and on-body previews","See how a bag, necklace or garment measures up on you. ...",
  studio(...),"bag");
```

so `dist/index.html` is generated with the loader in its head. The only page not produced by
`page()` — the AI try-on landing page, copied from `ai-try-on/index.html` — is patched the
same way:

```js
writeFileSync('dist/ai-try-on/index.html',tryOnLanding.replace("</head>",()=>analyticsLoader+"</head>"));
```

The module the tag points at is bundled from `site-analytics.mjs` and the bundle step runs
*before* the worker asset map is generated, so `/site-analytics.js` exists in `dist/` when
asset lookup is built:

```js
await bundle({ entryPoints:["site-analytics.mjs"], outfile:"dist/site-analytics.js", bundle:true,
  format:"esm", platform:"browser", minify:true, legalComments:"inline",
  define:{"process.env.NEXT_PUBLIC_BUILD_ENV":JSON.stringify(productionBuild?"production":"")} });
await import("./scripts/build-worker.mjs");
```

`build.mjs` also logs the configured keys on a production build
(`Analytics tags from lib/site-config.json: …`), which is useful as build-log evidence.

## Evidence 2 — the loader reads analyticsTags

`site-analytics.mjs` imports the site config directly; no id appears in the module:

```js
import siteConfig from "./lib/site-config.json" with { type: "json" };
```

and every vendor branch takes its value from the config object:

```js
const tags = (config && config.analyticsTags) || {};
for (const load of [loadGa4, loadClarity, loadGtm, loadCloudflare, loadPlausible]) { ... }
```

Clarity specifically:

```js
function loadClarity(head, tags) {
  const clarity = tags.clarity;
  if (typeof clarity !== "string" || !clarity) return;
  window.clarity = window.clarity || function clarityQueue() {
    (window.clarity.q = window.clarity.q || []).push(arguments);
  };
  appendScript(head, "https://www.clarity.ms/tag/" + clarity);
}
```

Current config value: `analyticsTags.clarity = "zmos6iw7d7"`, so the resolved production
script is `https://www.clarity.ms/tag/zmos6iw7d7`. `ga4` (`G-JWLLWGH41L`) resolves to
`https://www.googletagmanager.com/gtag/js?id=G-JWLLWGH41L` after the ordinary-code
`dataLayer`/`gtag` bootstrap. `gtm` and `cloudflare` are absent from the config today, so
those branches are no-ops (each guarded by a type/empty check) — as intended: *each only when
its key is there*.

Address discipline in the script-creating file: the only non-vendor URL is
`tags.plausible.src`, read from config and never written into the module; every other URL is
one of the five fixed vendor addresses. No id is hardcoded and none is read from the
environment. The config is inlined at bundle time, so an owner-side id change needs a rebuild
but no code edit — which is the requirement.

## Evidence 3 — Clarity is production-gated

Two layers, both required:

1. Runtime gate in the loader — `installAnalyticsTags()` returns early unless the build env is
   exactly `production`:

   ```js
   function isProductionBuild() { return readBuildEnv() === "production"; }
   ...
   if (typeof window === "undefined" || typeof document === "undefined") return false;
   if (!isProductionBuild()) return false;
   if (window[INSTALLED_FLAG]) return false;
   ```

2. Build-time gate — `build.mjs` only sets the value to `"production"` when
   `NEXT_PUBLIC_BUILD_ENV=production`; otherwise esbuild replaces the env read with `""`, so
   `isProductionBuild()` is false and the effect appends nothing. Preview and development
   builds therefore register no analytics. `readBuildEnv()` also falls back to
   `import.meta.env` when `process` is unavailable, leaving the same single source of truth.

A `window.__siteAnalyticsTagsInstalled` flag prevents double registration, and each vendor
load is wrapped in `try/catch` so one failure cannot block the others.

## Evidence 4 — production CSP allows the vendor hosts

`worker/index.js` builds `script-src` additions from a fixed host list plus the Plausible
origin derived from config:

```js
const analyticsScriptHosts = [
  "https://www.googletagmanager.com",
  "https://*.google-analytics.com",
  "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://cloudflareinsights.com",
];
```

with the Plausible host added via `new URL(tags.plausible.src).origin`
(`https://plausible.shipsolo.io`). `contentSecurityPolicy()` merges those sources into an
existing `script-src` / `script-src-elem`, or synthesises one from `default-src`, and the
header is only set for HTML responses on a production request
(`isProductionRequest` → hostname `sizechart2.com` / `www.sizechart2.com`, or a production
build env). No `default-src`/`connect-src` restriction is emitted, so Clarity's own beacon
calls are not blocked by this policy.

## Acceptance mapping

| Requirement | Where | Result |
| --- | --- | --- |
| Home-page generation includes the loader | `build.mjs` `page("/", …)` → `+analyticsLoader+'</head>'` | present |
| Code reads `analyticsTags` | `site-analytics.mjs` import + `config.analyticsTags`, `tags.clarity` | present |
| Clarity production-gated | `isProductionBuild()` + esbuild `define` of `NEXT_PUBLIC_BUILD_ENV` | present |
| Clarity host allowed in production CSP | `worker/index.js` `https://*.clarity.ms` | present |
| Id change needs no code | ids only from `lib/site-config.json` | present |

## Caveats (non-blocking, recorded for the record)

1. **The committed `dist/index.html` in the pinned snapshot predates the injection.** It was
   generated by an earlier build and contains no `/site-analytics.js` tag; the tag exists only
   in source (`build.mjs`) and appears after `node build.mjs` regenerates `dist/`. That is
   expected for generated output — the release build produces it — but it means the home page
   must be checked *after* a build, not against the committed `dist/`.
2. **`worker/index.js` keeps its own copy of the Plausible script src**
   (`https://plausible.shipsolo.io/js/script.js`) to derive the CSP origin instead of importing
   `lib/site-config.json`. If the owner ever changes the Plausible `src`, the CSP host would
   need a matching edit; GA4/Clarity/GTM/Cloudflare are unaffected because their hosts are
   fixed. No impact on the Clarity acceptance item.
3. `scripts/build-worker.mjs` (asset-map generation) was not in this review's readable scope;
   `/site-analytics.js` being served is inferred from build ordering (bundle before asset map)
   and should be confirmed by the deterministic post-build check.

## How this was verified

Source reading only — no build, preview or deployment was run by this task. The runtime runs
`run_qa_checks`, whose data lines check the home route and that the code reads
`analyticsTags`; that is the authority for the post-build/route evidence.
