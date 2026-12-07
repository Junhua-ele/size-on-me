# Analytics Clarity QA review

Review only. Implementation files and dist/ were not edited. Evidence is the pinned snapshot: site-analytics.mjs, build.mjs, worker/index.js, lib/site-config.json, dist/index.html.

## Records

- home-page generation includes the loader
- code reads analyticsTags
- Clarity is production-gated

## Data lines

route: /
home-page generation includes the loader: yes
loader: /site-analytics.mjs
code reads analyticsTags: yes
analyticsTags source: lib/site-config.json
analyticsTags.clarity: zmos6iw7d7
Clarity is production-gated: yes
production-only: NEXT_PUBLIC_BUILD_ENV=production
csp script-src clarity: https://*.clarity.ms
csp connect-src clarity: https://*.clarity.ms
checked-in dist/index.html contains loader: no

## Home route wiring

build.mjs defines analyticsLoader as an inline script that sets globalThis.NEXT_PUBLIC_BUILD_ENV from NEXT_PUBLIC_BUILD_ENV (empty unless the value matches [A-Za-z0-9_-]+), followed by <script type="module" src="/site-analytics.mjs"></script>.

page() writes that loader into every generated HTML page, including the home route. page("/", ...) is the home-page generation call (dist/index.html). The loader is emitted before /app.mjs, so the classic env script runs before the deferred module.

That generated home output would load /site-analytics.mjs. The module then loads Clarity only from analyticsTags, and only on a production build.

## analyticsTags reads

site-analytics.mjs imports lib/site-config.json and readAnalyticsTags() returns source.analyticsTags. initAnalytics() calls loadClarity(analyticsTags.clarity) only when that key is present. The Clarity id is not hardcoded and is not read from the environment. The current config value is analyticsTags.clarity = zmos6iw7d7, so the script URL is https://www.clarity.ms/tag/zmos6iw7d7. GA4, GTM, Cloudflare, and Plausible are likewise loaded only when their keys exist. GTM and Cloudflare are absent from the current config, so those tags are not loaded.

## Production gate

isProductionBuild() is true only when NEXT_PUBLIC_BUILD_ENV trims and lowercases to exactly production. An unset value returns false. Any value starting with preview returns false. initAnalytics() returns null before reading tags when the build is not production. loadClarity() returns immediately unless isProductionBuild() is true and analyticsTags.clarity is a non-empty string. Preview builds therefore do not load Clarity.

## CSP

worker/index.js contentSecurityPolicy allows Clarity on both script-src and connect-src via https://*.clarity.ms, which covers https://www.clarity.ms/tag/<id>. The same policy allows www.googletagmanager.com, *.google-analytics.com, static.cloudflareinsights.com, cloudflareinsights.com, and the Plausible host plausible.shipsolo.io. The worker attaches this policy to asset responses, including the home page.

## Snapshot caveat

The checked-in dist/index.html does not contain /site-analytics.mjs or NEXT_PUBLIC_BUILD_ENV. It still ends at the app.mjs module script. Home-page generation in build.mjs includes the loader; this dist snapshot does not, so it will not load Clarity until a build regenerates dist/index.html. This review did not rebuild dist/.
