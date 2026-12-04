import { readFileSync } from "node:fs";

const siteConfig = JSON.parse(readFileSync(new URL("./site-config.json", import.meta.url), "utf8"));
const buildEnv = process.env.NEXT_PUBLIC_BUILD_ENV;
const isProductionBuild = !buildEnv || buildEnv === "production";
const loaderAttribute = "data-analytics-loader";

export function analyticsTagsScript() {
  if (!isProductionBuild) return "";
  const analyticsTags = siteConfig.analyticsTags ?? {};
  const tags = JSON.stringify(analyticsTags).replace(/</g, "\\u003c");
  return `<script ${loaderAttribute}>(function () {
  if (window.__analyticsTagsLoaded) return;
  window.__analyticsTagsLoaded = true;
  var analyticsTags = ${tags};
  var head = document.head || document.getElementsByTagName("head")[0];
  function load(src, attributes) {
    var script = document.createElement("script");
    script.async = true;
    script.src = src;
    if (attributes) {
      for (var name in attributes) {
        if (Object.prototype.hasOwnProperty.call(attributes, name)) script.setAttribute(name, attributes[name]);
      }
    }
    head.appendChild(script);
  }
  if (analyticsTags.ga4) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", analyticsTags.ga4);
    load("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(analyticsTags.ga4));
  }
  if (analyticsTags.clarity) {
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    load("https://www.clarity.ms/tag/" + encodeURIComponent(analyticsTags.clarity));
  }
  if (analyticsTags.gtm) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    load("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(analyticsTags.gtm));
  }
  if (analyticsTags.cloudflare) {
    load("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: analyticsTags.cloudflare }) });
  }
  if (analyticsTags.plausible && analyticsTags.plausible.src) {
    load(analyticsTags.plausible.src, analyticsTags.plausible.domain ? { "data-domain": analyticsTags.plausible.domain } : null);
  }
})();</script>`;
}
