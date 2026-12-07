/**
 * site-analytics.mjs - the site's browser-only analytics loader.
 *
 * Single client loader. Renders nothing: initAnalytics() returns null and
 * touches nothing except document.head. Every vendor id, token, and the
 * Plausible script URL are read from lib/site-config.json (key analyticsTags),
 * never hardcoded and never taken from the environment.
 *
 * Loads tags only when NEXT_PUBLIC_BUILD_ENV=production. Preview builds do not.
 */

import siteConfig from "./lib/site-config.json" with { type: "json" };

const GA4_SRC = "https://www.googletagmanager.com/gtag/js?id=";
const CLARITY_SRC = "https://www.clarity.ms/tag/";
const GTM_SRC = "https://www.googletagmanager.com/gtm.js?id=";
const CLOUDFLARE_SRC = "https://static.cloudflareinsights.com/beacon.min.js";

let started = false;
const appended = new Set();

/**
 * Read the build environment without assuming Node globals exist.
 * Measurement ids are not read from the environment.
 * @returns {string}
 */
function readBuildEnv() {
  try {
    if (typeof process !== "undefined" && process.env && process.env.NEXT_PUBLIC_BUILD_ENV) {
      return String(process.env.NEXT_PUBLIC_BUILD_ENV);
    }
  } catch {
    /* process is not available in the browser */
  }
  try {
    const injected = globalThis.NEXT_PUBLIC_BUILD_ENV;
    if (typeof injected === "string") return injected;
  } catch {
    /* no global build env injected */
  }
  return "";
}

/**
 * True only for the production build. Preview builds (and any other value,
 * including an unset environment) never load analytics.
 * @returns {boolean}
 */
export function isProductionBuild() {
  const env = readBuildEnv().trim().toLowerCase();
  if (!env) return false;
  if (env.startsWith("preview")) return false;
  return env === "production";
}

/**
 * Pull analyticsTags from the given site config, or from lib/site-config.json.
 * @param {object} [config]
 * @returns {object|null}
 */
function readAnalyticsTags(config) {
  const source = config && typeof config === "object" ? config : siteConfig;
  if (!source || typeof source !== "object") return null;
  const analyticsTags = source.analyticsTags;
  if (!analyticsTags || typeof analyticsTags !== "object") return null;
  return analyticsTags;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function tagValue(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

/**
 * Script URLs may only be the vendor endpoints or the Plausible src from config.
 * @param {string} src
 * @param {object|null} analyticsTags
 * @returns {boolean}
 */
function isAllowedScriptUrl(src, analyticsTags) {
  if (typeof src !== "string" || src === "") return false;
  if (src === CLOUDFLARE_SRC) return true;
  if (src.startsWith(GA4_SRC) && src.length > GA4_SRC.length) return true;
  if (src.startsWith(CLARITY_SRC) && src.length > CLARITY_SRC.length) return true;
  if (src.startsWith(GTM_SRC) && src.length > GTM_SRC.length) return true;
  const plausibleSrc = analyticsTags ? tagValue(analyticsTags.plausible && analyticsTags.plausible.src) : "";
  return Boolean(plausibleSrc) && src === plausibleSrc;
}

/**
 * Append one vendor script to document.head (never elsewhere).
 * @param {string} src absolute vendor URL (literal prefix plus config id, or Plausible src from config)
 * @param {object|null} analyticsTags
 * @param {{ async?: boolean, defer?: boolean, attributes?: Record<string, string> }} [options]
 * @returns {HTMLScriptElement|null}
 */
function appendScript(src, analyticsTags, { async = false, defer = false, attributes = {} } = {}) {
  if (!isAllowedScriptUrl(src, analyticsTags) || typeof document === "undefined" || !document.head) return null;
  if (appended.has(src)) return null;
  const existing = Array.from(document.head.querySelectorAll("script[data-site-analytics]"))
    .some((script) => script.src === src || script.getAttribute("src") === src);
  if (existing) {
    appended.add(src);
    return null;
  }
  const script = document.createElement("script");
  script.src = src;
  script.async = Boolean(async);
  script.defer = Boolean(defer);
  script.setAttribute("data-site-analytics", "");
  Object.entries(attributes).forEach(([name, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      script.setAttribute(name, value);
    }
  });
  document.head.appendChild(script);
  appended.add(src);
  return script;
}

/**
 * GA4: bootstrap window.dataLayer/window.gtag as ordinary code, then load gtag.js.
 * @param {string} [id]
 * @param {object|null} analyticsTags
 */
function loadGa4(id, analyticsTags) {
  if (!isProductionBuild()) return;
  const ga4 = tagValue(id);
  if (!ga4) return;
  const view = window;
  view.dataLayer = view.dataLayer || [];
  view.gtag = function gtag() {
    view.dataLayer.push(arguments);
  };
  view.gtag("js", new Date());
  view.gtag("config", ga4);
  appendScript(GA4_SRC + ga4, analyticsTags, { async: true });
}

/**
 * Microsoft Clarity: queue bootstrap, then the per-project tag script.
 * Loads only when analyticsTags.clarity is set and the build env is production.
 * @param {string} [id]
 * @param {object|null} analyticsTags
 */
function loadClarity(id, analyticsTags) {
  if (!isProductionBuild()) return;
  const clarity = tagValue(id);
  if (!clarity) return;
  const view = window;
  view.clarity = view.clarity || function () {
    (view.clarity.q = view.clarity.q || []).push(arguments);
  };
  appendScript(CLARITY_SRC + clarity, analyticsTags, { async: true });
}

/**
 * Google Tag Manager: dataLayer gtm.start event, then gtm.js.
 * @param {string} [id]
 * @param {object|null} analyticsTags
 */
function loadGtm(id, analyticsTags) {
  if (!isProductionBuild()) return;
  const gtm = tagValue(id);
  if (!gtm) return;
  const view = window;
  view.dataLayer = view.dataLayer || [];
  view.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  appendScript(GTM_SRC + gtm, analyticsTags, { async: true });
}

/**
 * Cloudflare Web Analytics: beacon script with the config token.
 * @param {string} [token]
 * @param {object|null} analyticsTags
 */
function loadCloudflare(token, analyticsTags) {
  if (!isProductionBuild()) return;
  const cloudflare = tagValue(token);
  if (!cloudflare) return;
  appendScript(CLOUDFLARE_SRC, analyticsTags, {
    defer: true,
    attributes: { "data-cf-beacon": JSON.stringify({ token: cloudflare }) },
  });
}

/**
 * Plausible: script URL and domain both come from analyticsTags.plausible.
 * @param {{ src?: string, domain?: string }} [plausible]
 * @param {object|null} analyticsTags
 */
function loadPlausible(plausible, analyticsTags) {
  if (!isProductionBuild()) return;
  if (!plausible || typeof plausible !== "object") return;
  const src = tagValue(plausible.src);
  if (!src) return;
  const attributes = {};
  const domain = tagValue(plausible.domain);
  if (domain) attributes["data-domain"] = domain;
  appendScript(src, analyticsTags, { defer: true, attributes });
}

/**
 * Load every analytics tag from lib/site-config.json, on the production build only.
 * Renders nothing; only mutates document.head. Safe to call more than once.
 *
 * @param {object} [config] site config; defaults to lib/site-config.json
 * @returns {null}
 */
export function initAnalytics(config) {
  if (started) return null;
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (!isProductionBuild()) return null;

  const analyticsTags = readAnalyticsTags(config);
  if (!analyticsTags) return null;

  started = true;

  if (analyticsTags.ga4) loadGa4(analyticsTags.ga4, analyticsTags);
  if (analyticsTags.clarity) loadClarity(analyticsTags.clarity, analyticsTags);
  if (analyticsTags.gtm) loadGtm(analyticsTags.gtm, analyticsTags);
  if (analyticsTags.cloudflare) loadCloudflare(analyticsTags.cloudflare, analyticsTags);
  if (analyticsTags.plausible) loadPlausible(analyticsTags.plausible, analyticsTags);

  return null;
}

export default initAnalytics;

if (typeof window !== "undefined" && typeof document !== "undefined") {
  initAnalytics(siteConfig);
}
