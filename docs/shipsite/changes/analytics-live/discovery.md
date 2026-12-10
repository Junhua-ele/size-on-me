# Analytics on the live site: discovery notes

These notes pin the exact touch points the two implementation tasks change. Nothing here modifies
`build.mjs` or `worker/index.js`; they only record where to make the edits.

## 1. Where the shared document head is emitted (`build.mjs`)

`build.mjs` has no single head template; every generated `dist/**/index.html` is written by the
`page(route,title,desc,content,tool="",index=true,lastModified="")` function. Its final
`writeFileSync(dir+"index.html", ...)` call builds one string beginning
`'<!doctype html><html lang="en"><head>...'` and closes with
`... + schema + siteVerification + analyticsLoader + '</head><body data-tool="'+tool+'">...'`.

The tag currently injected into that head comes from the top-level constant (build.mjs, near the
top):

```js
const analyticsLoader='<script type="module" src="/site-analytics.js"></script>';
```

`page()` is the head emitter for every generated route: `/`, the three visualizer routes, the
guides, `/pricing/`, `/account/`, `/compare/`, `/size-charts/`, `/methodology/`, `/privacy/`,
`/terms/`, `/acceptable-use/`, `/contact/`, `/contact/received/`, `/ring-size-guide/print/`, etc.

One route bypasses `page()`: the AI Try-On landing page. It is read from `ai-try-on/index.html`,
rewritten, and its head tag is added by

```js
writeFileSync('dist/ai-try-on/index.html',tryOnLanding.replace("</head>",()=>analyticsLoader+"</head>"));
```

So there are exactly two head touch points for analytics: the `analyticsLoader` constant consumed
by `page()`, and the `.replace("</head>", ...)` for `dist/ai-try-on/index.html`. Editing the
`analyticsLoader` constant (or the head string in `page()` / the try-on replace) is what puts a tag
on every page.

### Config the head writer already reads

`build.mjs` already loads the config at build time (top of file):

```js
const analyticsTags=JSON.parse(readFileSync(new URL("./lib/site-config.json",import.meta.url),"utf8")).analyticsTags??{};
```

`lib/site-config.json` (path `lib/site-config.json`) is the canonical, single place the ids live.
No analytics id should be written into `build.mjs`, `worker/index.js`, or any component; the
implementation reads `analyticsTags` from this file so an owner-side id change needs no code.

## 2. How the production build flag is surfaced at build time (`build.mjs`)

The production-vs-preview switch is the environment variable `NEXT_PUBLIC_BUILD_ENV`, read once at
the top of `build.mjs` as:

```js
const productionBuild=process.env.NEXT_PUBLIC_BUILD_ENV==="production";
```

That boolean is the single source of truth for production output. It is also forwarded into the
bundled browser script (`site-analytics.mjs`) through esbuild's `define`, in the bundle call for
`dist/site-analytics.js`:

```js
define:{"process.env.NEXT_PUBLIC_BUILD_ENV":JSON.stringify(productionBuild?"production":"")}
```

So any page/script that needs to gate analytics on the production build should read
`process.env.NEXT_PUBLIC_BUILD_ENV === "production"` (which esbuild inlines to `"production"` or
`""`), or use the `productionBuild` constant directly inside `build.mjs`. A preview build leaves it
empty, so tags must not render there.

## 3. Where the production CSP is set (`worker/index.js`)

The Content-Security-Policy is assembled by the function `contentSecurityPolicy(existing)` in
`worker/index.js`. It sources its script hosts from the `analyticsScriptHosts` array
(`www.googletagmanager.com`, `*.google-analytics.com`, `*.clarity.ms`,
`static.cloudflareinsights.com`, `cloudflareinsights.com`) plus the Plausible origin derived by
`plausibleScriptSource(tags)` / `analyticsScriptSources()`, and it seeds or merges the `script-src` /
`script-src-elem` directives.

The directive is attached to HTML responses in the default export's `fetch(request, env)` handler,
at this exact spot:

```js
if (isProductionRequest(url, env) && String(type).includes("text/html")) {
  headers.set("Content-Security-Policy", contentSecurityPolicy(headers.get("Content-Security-Policy")));
}
```

`isProductionRequest(url, env)` decides production by host (`sizechart2.com` / `www.sizechart2.com`)
or by `env.NEXT_PUBLIC_BUILD_ENV || env.BUILD_ENV === "production"`. Any new analytics host must be
added to `analyticsScriptHosts` (or derived from the config, as Plausible already is) so
`contentSecurityPolicy` allows it on production only.
