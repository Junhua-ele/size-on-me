import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { SizeLookupTool, type EventParams, type Track } from "./Tool";
import { strings } from "./strings";

type Sink = (event: string, params: EventParams) => void;

/**
 * The analytics this page already loads, read back from the globals its own
 * snippet leaves behind: a first-party helper, the tag layer's queue, or the
 * function a page-view script defines. Nothing is downloaded or injected here.
 */
function existingSink(): Sink | null {
  const view = window as unknown as {
    somTrack?: (event: string, params: EventParams) => void;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    umami?: { track?: (event: string, params: EventParams) => void };
    plausible?: (event: string, options: { props: EventParams }) => void;
  };
  if (typeof view.somTrack === "function") {
    return (event, params) => {
      view.somTrack?.(event, params);
    };
  }
  if (Array.isArray(view.dataLayer)) {
    return (event, params) => {
      view.dataLayer?.push({ event, ...params });
    };
  }
  if (typeof view.gtag === "function") {
    return (event, params) => {
      view.gtag?.("event", event, params);
    };
  }
  if (typeof view.umami?.track === "function") {
    return (event, params) => {
      view.umami?.track?.(event, params);
    };
  }
  if (typeof view.plausible === "function") {
    return (event, params) => {
      view.plausible?.(event, { props: params });
    };
  }
  return null;
}

/**
 * The funnel steps a page view cannot show: the tool being used, and the
 * answer it returned. Each one is handed to the sink the page already has and
 * announced on the document for a first-party listener. A repeated identical
 * interaction is only sent once, so pressing twice does not double-count it.
 */
function createTrack(): Track {
  const sink = existingSink();
  const sent = new Set<string>();
  return (event, params = {}) => {
    const signature = event + "|" + JSON.stringify(params);
    if (sent.has(signature)) return;
    sent.add(signature);
    sink?.(event, params);
    document.dispatchEvent(new CustomEvent("som:analytics", { detail: { event, ...params } }));
  };
}

const root = document.getElementById("size-lookup");
if (root) createRoot(root).render(createElement(SizeLookupTool, { t: strings, track: createTrack() }));
