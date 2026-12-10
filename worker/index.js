import { assets } from "./assets.js";
import { accountRoute } from "./accounts.js";
import { billingRoute } from "./billing.js";
import { tryOnRoute } from "./try-on.js";
import siteConfig from "../lib/site-config.json";

const contactPath = "/api/contact";

// Analytics tags live in lib/site-config.json; nothing here hardcodes an id or
// a Plausible URL, so an owner-side change needs no code.
const analyticsTags = (siteConfig && siteConfig.analyticsTags) || {};

// Fixed analytics hosts; the Plausible script host is derived from
// analyticsTags (lib/site-config.json) so an owner-side change needs no code.
const analyticsScriptHosts = [
  "https://www.googletagmanager.com",
  "https://*.google-analytics.com",
  "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://cloudflareinsights.com",
];

function plausibleScriptSource(tags) {
  const src = tags && tags.plausible && tags.plausible.src;
  if (typeof src !== "string") return "";
  try {
    const origin = new URL(src).origin;
    return origin && origin !== "null" ? origin : "";
  } catch {
    return "";
  }
}

function analyticsScriptSources() {
  const sources = new Set(analyticsScriptHosts);
  const plausible = plausibleScriptSource(analyticsTags);
  if (plausible) sources.add(plausible);
  return Array.from(sources);
}

function isProductionRequest(url, env) {
  if (url.hostname === "sizechart2.com" || url.hostname === "www.sizechart2.com") return true;
  const buildEnv = env && (env.NEXT_PUBLIC_BUILD_ENV || env.BUILD_ENV);
  return buildEnv === "production";
}

function appendSources(directive, sources) {
  const parts = directive.split(/\s+/);
  for (const source of sources) {
    if (!parts.includes(source)) parts.push(source);
  }
  return parts.join(" ");
}

function contentSecurityPolicy(existing) {
  const sources = analyticsScriptSources();
  if (!existing) {
    return (
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: " + sources.join(" ") + "; " +
      "connect-src 'self' " + sources.join(" ")
    );
  }
  const directives = existing.split(";").map((part) => part.trim()).filter(Boolean);
  let sawScript = false;
  let sawConnect = false;
  const next = directives.map((directive) => {
    const name = directive.split(/\s+/)[0];
    if (name === "script-src" || name === "script-src-elem") {
      sawScript = true;
      return appendSources(directive, sources);
    }
    if (name === "connect-src") {
      sawConnect = true;
      return appendSources(directive, sources);
    }
    // Only widen an img-src that already exists; the vendors' image beacons
    // need it, but creating one from scratch would break the site's own images.
    if (name === "img-src") return appendSources(directive, sources);
    return directive;
  });
  if (!sawScript) {
    const fallback = directives.find((directive) => directive.startsWith("default-src "));
    const base = fallback ? fallback.slice("default-src ".length) : "'self' 'unsafe-inline' 'unsafe-eval' blob:";
    next.push("script-src " + base + " " + sources.join(" "));
  }
  if (!sawConnect) next.push("connect-src 'self' " + sources.join(" "));
  return next.join("; ");
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function contact(request, env) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });

  const origin = request.headers.get("Origin");
  const expected = new URL(request.url).origin;
  const siteOrigins = new Set([expected, "https://sizechart2.com", "https://size-on-me.kuanl.chatgpt.site"]);
  if ((origin && !siteOrigins.has(origin)) || request.headers.get("Sec-Fetch-Site") === "cross-site") {
    return json({ error: "invalid_origin" }, 403);
  }

  const declaredLength = Number(request.headers.get("Content-Length"));
  if (declaredLength > 24576) return json({ error: "message_too_large" }, 413);

  const mime = request.headers.get("Content-Type")?.split(";")[0];
  if (mime !== "application/json" && mime !== "application/x-www-form-urlencoded") {
    return json({ error: "unsupported_content_type" }, 415);
  }

  const reader = request.body?.getReader();
  if (!reader) return json({ error: "invalid_message" }, 400);

  let size = 0;
  let raw = "";
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 24576) {
      await reader.cancel();
      return json({ error: "message_too_large" }, 413);
    }
    raw += decoder.decode(value, { stream: true });
  }
  raw += decoder.decode();

  let data;
  try {
    data = mime === "application/json" ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw));
  } catch {
    return json({ error: "invalid_message" }, 400);
  }
  const name = typeof data?.name === "string" ? data.name.trim().slice(0, 120) : "";
  const email = typeof data?.email === "string" ? data.email.trim() : "";
  const message = typeof data?.message === "string" ? data.message.trim() : "";
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "email_invalid" }, 400);
  }
  if (message.length < 4 || message.length > 4000) return json({ error: "message_length" }, 400);
  if (!env.DB) return json({ error: "storage_unavailable" }, 503);

  try {
    await env.DB.prepare(
      "INSERT INTO contact_messages (id, name, email, message, page, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(crypto.randomUUID(), name, email, message, "/contact/", new Date().toISOString()).run();
  } catch {
    console.error("Feedback storage failed");
    return json({ error: "storage_unavailable" }, 503);
  }

  if (mime === "application/x-www-form-urlencoded") {
    return new Response(null, { status: 303, headers: { Location: "/contact/received/", "Cache-Control": "no-store" } });
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === contactPath) return contact(request, env);
    const tryOn = await tryOnRoute(request, env);
    if (tryOn) return tryOn;
    if (request.method === 'GET' && ['/account', '/account/', '/pricing', '/pricing/', '/ai-try-on', '/ai-try-on/'].includes(url.pathname)
      && url.hostname === 'size-on-me.kuanl.chatgpt.site' && env.AUTH_ORIGIN === 'https://sizechart2.com') {
      const page = url.pathname.replace(/\/?$/, '/');
      return new Response(null, { status: 302, headers: { Location: env.AUTH_ORIGIN + page + url.search, 'Cache-Control': 'no-store' } });
    }
    const account = await accountRoute(request, env);
    if (account) return account;
    const billing = await billingRoute(request, env);
    if (billing) return billing;
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const pathname = url.pathname;
    if (!Object.hasOwn(assets, pathname) && Object.hasOwn(assets, pathname + "/")) {
      return new Response(null, { status: 308, headers: { Location: pathname + "/" + url.search } });
    }

    const asset = Object.hasOwn(assets, pathname) ? assets[pathname] : null;
    if (!asset) return new Response("Page not found", { status: 404 });
    const [encoded, type, zipped, etag] = asset;
    const headers = new Headers({
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": pathname.startsWith("/lookup-assets/") && pathname.includes("/chunks/")
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate",
      "ETag": etag,
    });
    if (["/account/", "/pricing/"].includes(pathname)) headers.set("Referrer-Policy", "no-referrer");
    if (isProductionRequest(url, env) && String(type).includes("text/html")) {
      headers.set("Content-Security-Policy", contentSecurityPolicy(headers.get("Content-Security-Policy")));
    }
    if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });
    if (request.method === "HEAD") return new Response(null, { headers });

    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const body = zipped
      ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))
      : bytes;
    return new Response(body, { headers });
  },
};
