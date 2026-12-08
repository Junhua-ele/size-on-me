import { readFileSync } from "node:fs";

function htmlAttr(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("\"", "&quot;").replaceAll("<", "&lt;");
}

export function analyticsHeadTags() {
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return "";
  const { analyticsTags = {} } = JSON.parse(readFileSync(new URL("../lib/site-config.json", import.meta.url), "utf8"));
  const parts = [];
  if (typeof analyticsTags.ga4 === "string" && analyticsTags.ga4) {
    parts.push(`<script>window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); }; gtag("js", new Date()); gtag("config", ${JSON.stringify(analyticsTags.ga4)});</script>`);
    parts.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${htmlAttr(encodeURIComponent(analyticsTags.ga4))}"></script>`);
  }
  if (typeof analyticsTags.clarity === "string" && analyticsTags.clarity) {
    parts.push(`<script>window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };</script>`);
    parts.push(`<script async src="https://www.clarity.ms/tag/${htmlAttr(encodeURIComponent(analyticsTags.clarity))}"></script>`);
  }
  if (typeof analyticsTags.gtm === "string" && analyticsTags.gtm) {
    parts.push(`<script>window.dataLayer = window.dataLayer || []; window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });</script>`);
    parts.push(`<script async src="https://www.googletagmanager.com/gtm.js?id=${htmlAttr(encodeURIComponent(analyticsTags.gtm))}"></script>`);
  }
  if (typeof analyticsTags.cloudflare === "string" && analyticsTags.cloudflare) {
    parts.push(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": ${JSON.stringify(analyticsTags.cloudflare)}}'></script>`);
  }
  const plausible = analyticsTags.plausible;
  if (plausible && typeof plausible.src === "string" && plausible.src && typeof plausible.domain === "string" && plausible.domain) {
    parts.push(`<script defer src="${htmlAttr(plausible.src)}" data-domain="${htmlAttr(plausible.domain)}"></script>`);
  }
  return parts.join("");
}
