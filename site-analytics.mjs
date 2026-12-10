/**
 * Production-only analytics loader.
 *
 * This module renders nothing. On a production build
 * (NEXT_PUBLIC_BUILD_ENV=production) it reads the measurement ids from
 * lib/site-config.json under "analyticsTags" and appends one script element
 * per configured vendor to document.head. Vendor bootstrap is ordinary code
 * (window.dataLayer / window.gtag / window.clarity queues); no script text is
 * injected. Ids are never hardcoded and never taken from the environment, so a
 * later id change in the owner's settings needs no code change.
 *
 * Every script address below is a fixed vendor address built from the
 * configured value, except the Plausible script src which is read from the
 * config as-is. Preview and development builds load nothing.
 *
 * The same module mirrors the site's own recorded events into Clarity
 * (reportEventToClarity / installClarityEventBridge), so the owner can open a
 * Clarity recording from the step the visitor reached.
 */
import siteConfig from "./lib/site-config.json" with { type: "json" };

const INSTALLED_FLAG = "__siteAnalyticsTagsInstalled";

function readBuildEnv() {
  try {
    const fromProcess = process.env.NEXT_PUBLIC_BUILD_ENV;
    if (typeof fromProcess === "string" && fromProcess) return fromProcess;
  } catch {
    // No process object (plain browser module); try the bundler env instead.
  }
  try {
    const metaEnv = import.meta.env;
    if (metaEnv && typeof metaEnv.NEXT_PUBLIC_BUILD_ENV === "string") {
      return metaEnv.NEXT_PUBLIC_BUILD_ENV;
    }
  } catch {
    // import.meta.env only exists in some bundlers.
  }
  return "";
}

function isProductionBuild() {
  return readBuildEnv() === "production";
}

function appendScript(head, src, attributes) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  if (attributes) {
    for (const [name, value] of Object.entries(attributes)) {
      if (typeof value === "string" && value) script.setAttribute(name, value);
    }
  }
  head.appendChild(script);
  return script;
}

function loadGa4(head, tags) {
  const ga4 = tags.ga4;
  if (typeof ga4 !== "string" || !ga4) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", ga4);
  appendScript(head, "https://www.googletagmanager.com/gtag/js?id=" + ga4);
}

function loadClarity(head, tags) {
  const clarity = tags.clarity;
  if (typeof clarity !== "string" || !clarity) return;
  window.clarity =
    window.clarity ||
    function clarityQueue() {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
  appendScript(head, "https://www.clarity.ms/tag/" + clarity);
}

function loadGtm(head, tags) {
  const gtm = tags.gtm;
  if (typeof gtm !== "string" || !gtm) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  appendScript(head, "https://www.googletagmanager.com/gtm.js?id=" + gtm);
}

function loadCloudflare(head, tags) {
  const token = tags.cloudflare;
  if (typeof token !== "string" || !token) return;
  appendScript(head, "https://static.cloudflareinsights.com/beacon.min.js", {
    "data-cf-beacon": JSON.stringify({ token }),
  });
}

function loadPlausible(head, tags) {
  const plausible = tags.plausible;
  if (!plausible || typeof plausible.src !== "string" || !plausible.src) return;
  const attributes = {};
  if (typeof plausible.domain === "string" && plausible.domain) {
    attributes["data-domain"] = plausible.domain;
  }
  appendScript(head, plausible.src, attributes);
}

const CLARITY_BRIDGE_FLAG = "__siteClarityEventBridge";

/**
 * Report one recorded site event to Clarity: an "event" so recordings can be
 * filtered by what the visitor did, and the same name as the recording's
 * funnel step. The calls stay literal in the shipped script so they can be
 * found in the live page; nothing is sent when Clarity is absent (preview, or
 * no analyticsTags.clarity).
 */
export function reportEventToClarity(name) {
  if (typeof window === "undefined") return;
  if (typeof name !== "string" || !name) return;
  try {
    window.clarity?.("event", name);
    window.clarity?.("set", "funnel_step", name);
  } catch {
    // Measurement must never break the page's own event reporting.
  }
}

function bridgedEventQueue(queue) {
  return new Proxy(queue, {
    get(target, property, receiver) {
      if (property === "push") {
        return function push(...items) {
          for (const item of items) {
            if (item && typeof item === "object") reportEventToClarity(item.name);
          }
          return Array.prototype.push.apply(target, items);
        };
      }
      const value = Reflect.get(target, property, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/**
 * The site's one event helper records every event by pushing
 * {name, path, at} to window.__shipsiteEvents before it POSTs it to
 * /api/_site/events. Mirroring that queue into Clarity therefore reports
 * exactly the events the helper records, once each, and leaves the POST and
 * its payload untouched. The queue object is kept as-is for the rest of the
 * page: it is still the same array, only its push reports first.
 */
export function installClarityEventBridge() {
  if (typeof window === "undefined") return false;
  if (!isProductionBuild()) return false;
  if (window[CLARITY_BRIDGE_FLAG]) return false;

  let queue = bridgedEventQueue(
    Array.isArray(window.__shipsiteEvents) ? window.__shipsiteEvents : [],
  );
  try {
    Object.defineProperty(window, "__shipsiteEvents", {
      configurable: true,
      enumerable: true,
      get() {
        return queue;
      },
      set(value) {
        const next = Array.isArray(value) ? value : [];
        if (next === queue) return;
        queue = bridgedEventQueue(next);
      },
    });
  } catch {
    return false;
  }
  window[CLARITY_BRIDGE_FLAG] = true;
  return true;
}

export function installAnalyticsTags(config = siteConfig) {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (!isProductionBuild()) return false;
  if (window[INSTALLED_FLAG]) return false;
  const head = document.head || document.getElementsByTagName("head")[0];
  if (!head) return false;
  window[INSTALLED_FLAG] = true;

  const tags = (config && config.analyticsTags) || {};
  for (const load of [loadGa4, loadClarity, loadGtm, loadCloudflare, loadPlausible]) {
    try {
      load(head, tags);
    } catch {
      // One vendor failing must not block the others.
    }
  }
  return true;
}

installAnalyticsTags();
installClarityEventBridge();

export default installAnalyticsTags;
