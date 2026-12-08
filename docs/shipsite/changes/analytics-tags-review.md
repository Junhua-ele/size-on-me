# Production analytics tag injection review

Source review of the injector and build wiring. This artifact does not claim the live site was deployed, that production HTML was built or fetched, or that shipsite-check or any other check already passed.

## Verdict

Production home HTML would load Plausible and GA4 from analyticsTags.

Non-production injection is absent.

A build with NEXT_PUBLIC_BUILD_ENV exactly equal to production writes route `/` through `page()` in build.mjs. That document head includes the string from `analyticsHeadTags()`, which reads `lib/site-config.json`. For the current config that string contains the GA4 gtag.js tag for analyticsTags.ga4 (`G-JWLLWGH41L`) and the Plausible tag whose src and data-domain are analyticsTags.plausible.src (`https://plausible.shipsolo.io/js/script.js`) and analyticsTags.plausible.domain (`sizechart2.com`). If NEXT_PUBLIC_BUILD_ENV is not exactly production, build.mjs sets the head snippet to an empty string and does not call the injector, and `analyticsHeadTags()` itself returns an empty string. No analytics tag is written into home HTML on a non-production build.

## What was reviewed

- scripts/analytics-tags.mjs — tag HTML injector
- build.mjs — production gate and head wiring, including route `/`
- lib/site-config.json — current analyticsTags
- worker/index.js — production CSP script-src allowlist
- .github/workflows/shipsite-check.yml — does not inject tags and does not set NEXT_PUBLIC_BUILD_ENV

## Tags only on the production build

build.mjs binds the shared head snippet once:

const analyticsHead = process.env.NEXT_PUBLIC_BUILD_ENV === "production" ? analyticsHeadTags() : "";

analyticsHeadTags() repeats that gate and returns "" unless process.env.NEXT_PUBLIC_BUILD_ENV === "production". Preview and other non-production builds therefore get no analytics tags. The worker does not inject tags into HTML. It only adds Content-Security-Policy on production HTML responses. Tag presence is decided at build time, not by stripping a production artifact on a preview host.

## Values come from analyticsTags

The injector reads lib/site-config.json and uses analyticsTags. Measurement ids are not read from the environment. Each vendor is emitted only when its key is present and non-empty:

- GA4: inline gtag bootstrap, then https://www.googletagmanager.com/gtag/js?id= plus analyticsTags.ga4, only if that value is a non-empty string.
- Clarity: bootstrap, then https://www.clarity.ms/tag/ plus analyticsTags.clarity, only if that value is a non-empty string.
- GTM: dataLayer gtm.start event, then https://www.googletagmanager.com/gtm.js?id= plus analyticsTags.gtm, only if that value is a non-empty string.
- Cloudflare: https://static.cloudflareinsights.com/beacon.min.js with data-cf-beacon token from analyticsTags.cloudflare, only if that value is a non-empty string.
- Plausible: src and data-domain taken from analyticsTags.plausible. The script URL is not hardcoded in the injector. Emitted only if both src and domain are non-empty strings.

Current config has ga4, clarity, and plausible. It has no gtm and no cloudflare. A production build would therefore include GA4, Clarity, and Plausible, and would not include GTM or Cloudflare.

## Plausible and GA4 for the current config

Current analyticsTags:

- ga4: G-JWLLWGH41L
- clarity: zmos6iw7d7
- plausible.src: https://plausible.shipsolo.io/js/script.js
- plausible.domain: sizechart2.com

Home HTML is page("/", ...), which writes dist/index.html for route `/` and places analyticsHead in head before the head end. On a production build that head would include a GA4 config call for G-JWLLWGH41L and a deferred Plausible script with that src and data-domain sizechart2.com. The same production snippet is also inserted into the AI try-on head. This is a reading of the build wiring, not an observation of a served or deployed page. The worker asset map was not in this review snapshot; the worker fetch handler does not add script tags to the body.

## No extra script origins in the injector

Every URL named in scripts/analytics-tags.mjs is one of the allowed vendor addresses: https://www.googletagmanager.com/gtag/js, https://www.clarity.ms/tag/, https://www.googletagmanager.com/gtm.js, and https://static.cloudflareinsights.com/beacon.min.js. The Plausible URL is read from config and is not written in that file. No other script address is named there.

## CSP host allowlist

worker/index.js adds script-src hosts only when isProductionRequest is true and the asset content type includes text/html. Production means hostname sizechart2.com or www.sizechart2.com, or NEXT_PUBLIC_BUILD_ENV or BUILD_ENV equal to production.

The allowlist is:

- https://www.googletagmanager.com
- https://*.google-analytics.com
- https://*.clarity.ms
- https://static.cloudflareinsights.com
- https://cloudflareinsights.com
- the Plausible script host, currently https://plausible.shipsolo.io

That matches the required hosts for the current config: www.googletagmanager.com, *.google-analytics.com, *.clarity.ms, static.cloudflareinsights.com, cloudflareinsights.com, and the Plausible script host. No extra analytics origins are added.

Caveat: the worker does not read lib/site-config.json. It keeps a separate analyticsTags.plausible.src literal that is currently the same URL as the config, and derives the CSP host from that literal. The allowlist matches today. A later change to the Plausible script host in lib/site-config.json would not update this CSP entry by itself.

## Implementation note

Injection is build-time HTML from one shared function, not a client useEffect that appends script elements. For this static build, that still puts the production-only tags in the home document head, with ids and the Plausible URL taken from analyticsTags. shipsite-check.yml does not perform this injection.

## Not claimed

No live fetch, no production deploy, and no check result is claimed here.
