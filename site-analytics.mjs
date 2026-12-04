/**
 * site-analytics.mjs - the site's browser-only analytics loader.
 *
 * This is the only module that creates analytics <script> elements. It renders
 * nothing: initAnalytics() returns undefined and touches nothing except
 * document.head. Every vendor id, token and the Plausible script URL are read
 * from lib/site-config.json (key `analyticsTags`) at runtime, so when the owner
 * changes a tag in Shipsite this file keeps working without a code change.
 *
 * Wire it from the site layout, on the production build only:
 *
 *   import siteConfig from "./lib/site-config.json" with { type: "json" };
 *   import { initAnalytics, isProductionBuild } from "./site-analytics.mjs";
 *   if (isProductionBuild()) initAnalytics(siteConfig);
 */

const GA4_SRC = "https://www.googletagmanager.com/gtag/js?id=";
const CLARITY_SRC = "https://www.clarity.ms/tag/";
const GTM_SRC = "https://www.googletagmanager.com/gtm.js?id=";
const CLOUDFLARE_SRC = "https://static.cloudflareinsights.com/beacon.min.js";

let started = false;
const appended = new Set();

/**
 * Read the build environment without assuming Node globals exist.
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
 * Pull the analytics tags out of the site config object.
 * @param {object} siteConfig parsed lib/site-config.json
 * @returns {object|null}
 */
function readAnalyticsTags(siteConfig) {
  const config = siteConfig || (typeof globalThis !== "undefined" ? globalThis.__SITE_CONFIG__ : undefined);
  if (!config || typeof config !== "object") return null;
  const tags = config.analyticsTags;
  if (!tags || typeof tags !== "object") return null;
  return tags;
}

/**
 * Append one vendor script to document.head (never elsewhere).
 * @param {string} src absolute vendor URL (literal or read from config)
 * @param {{ async?: boolean, defer?: boolean, attributes?: Record<string, string> }} [options]
 * @returns {HTMLScriptElement|null}
 */
function appendScript(src, { async = false, defer = false, attributes = {} } = {}) {
  if (!src || typeof document === "undefined") return null;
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
 */
function loadGa4(id) {
  if (!id) return;
  const view = window;
  view.dataLayer = view.dataLayer || [];
  if (typeof view.gtag !== "function") {
    view.gtag = function gtag() {
      view.dataLayer.push(arguments);
    };
  }
  view.gtag("js", new Date());
  view.gtag("config", id);
  appendScript(GA4_SRC + id, { async: true });
}

/**
 * Microsoft Clarity: queue bootstrap, then the per-project tag script.
 * @param {string} [id]
 */
function loadClarity(id) {
  if (!id) return;
  const view = window;
  if (typeof view.clarity !== "function") {
    view.clarity = function clarity() {
      (view.clarity.q = view.clarity.q || []).push(arguments);
    };
  }
  appendScript(CLARITY_SRC + id, { async: true });
}

/**
 * Google Tag Manager: dataLayer gtm.start event, then gtm.js.
 * @param {string} [id]
 */
function loadGtm(id) {
  if (!id) return;
  const view = window;
  view.dataLayer = view.dataLayer || [];
  view.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  appendScript(GTM_SRC + id, { async: true });
}

/**
 * Cloudflare Web Analytics: beacon script with the config token.
 * @param {string} [token]
 */
function loadCloudflare(token) {
  if (!token) return;
  appendScript(CLOUDFLARE_SRC, {
    defer: true,
    attributes: { "data-cf-beacon": JSON.stringify({ token }) },
  });
}

/**
 * Plausible: script URL and domain both come from analyticsTags.plausible.
 * @param {{ src?: string, domain?: string }} [plausible]
 */
function loadPlausible(plausible) {
  if (!plausible || typeof plausible !== "object" || !plausible.src) return;
  const attributes = {};
  if (plausible.domain) attributes["data-domain"] = plausible.domain;
  appendScript(plausible.src, { defer: true, attributes });
}

/**
 * Load every analytics tag the site config holds, on the production build only.
 * Renders nothing; only mutates document.head. Safe to call more than once.
 *
 * @param {{ analyticsTags?: { ga4?: string, clarity?: string, gtm?: string, cloudflare?: string, plausible?: { src?: string, domain?: string } } }} [siteConfig]
 * @returns {void}
 */
export function initAnalytics(siteConfig) {
  if (started) return;
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!isProductionBuild()) return;
  const tags = readAnalyticsTags(siteConfig);
  if (!tags) return;

  started = true;

  loadGa4(tags.ga4);
  loadClarity(tags.clarity);
  loadGtm(tags.gtm);
  loadCloudflare(tags.cloudflare);
  loadPlausible(tags.plausible);
}

export default initAnalytics;

// If a page has already injected the parsed config, start without being called.
if (typeof window !== "undefined" && typeof document !== "undefined" && globalThis.__SITE_CONFIG__) {
  initAnalytics(globalThis.__SITE_CONFIG__);
}
