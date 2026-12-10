import { readFileSync } from 'node:fs';

// Vendor script addresses. Every URL this loader creates is one of these; the
// Plausible script is the exception, and its src is read from the owner's
// settings and never written here.
const sources = {
  ga4: 'https://www.googletagmanager.com/gtag/js?id=',
  gtm: 'https://www.googletagmanager.com/gtm.js?id=',
  clarity: 'https://www.clarity.ms/tag/',
  cloudflare: 'https://static.cloudflareinsights.com/beacon.min.js',
};

// Ids and domains come from lib/site-config.json, the one place this site keeps
// its own settings, so a later id change needs no code change. Anything that
// does not look like an id is dropped rather than written into a script.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const DOMAIN_PATTERN = /^[A-Za-z0-9.-]{1,80}$/;
const SCRIPT_SRC_PATTERN = /^https:\/\/[^\s"'<>]+$/;

function tagId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value) ? value : '';
}

export function readAnalyticsTags(source = new URL('./site-config.json', import.meta.url)) {
  const { analyticsTags = {} } = JSON.parse(readFileSync(source, 'utf8'));
  const plausible = analyticsTags.plausible ?? {};
  return {
    ga4: tagId(analyticsTags.ga4),
    clarity: tagId(analyticsTags.clarity),
    gtm: tagId(analyticsTags.gtm),
    cloudflare: tagId(analyticsTags.cloudflare),
    plausible: {
      src: typeof plausible.src === 'string' && SCRIPT_SRC_PATTERN.test(plausible.src) ? plausible.src : '',
      domain: typeof plausible.domain === 'string' && DOMAIN_PATTERN.test(plausible.domain) ? plausible.domain : '',
    },
  };
}

const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');

// Vendor bootstrap is ordinary code: it queues with the vendor's own function
// shape and appends one script element per configured vendor to document.head.
function scriptBody(tags, urls) {
  return '(function(){'
    + 'var analyticsTags=' + json(tags) + ';'
    + 'var urls=' + json(urls) + ';'
    + 'function loadScript(src,attributes){var script=document.createElement("script");script.async=true;script.src=src;if(attributes){Object.keys(attributes).forEach(function(name){var value=attributes[name];if(typeof value==="string"&&value){script.setAttribute(name,value);}});}document.head.appendChild(script);}'
    + 'if(urls.ga4){window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};window.gtag("js",new Date());window.gtag("config",analyticsTags.ga4);loadScript(urls.ga4);}'
    + 'if(urls.clarity){window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};loadScript(urls.clarity);}'
    + 'if(urls.gtm){window.dataLayer=window.dataLayer||[];window.dataLayer.push({"gtm.start":Date.now(),event:"gtm.js"});loadScript(urls.gtm);}'
    + 'if(urls.cloudflare){loadScript(urls.cloudflare,{"data-cf-beacon":JSON.stringify({token:analyticsTags.cloudflare})});}'
    + 'if(urls.plausible){loadScript(urls.plausible,{"data-domain":analyticsTags.plausible.domain});}'
    + '})();';
}

// Rendered into the shared page shell (build.mjs) for production builds only;
// preview and development builds get an empty string and no analytics tag.
export function analyticsLoader(productionBuild = false) {
  if (!productionBuild) return '';
  const tags = readAnalyticsTags();
  const urls = {
    ga4: tags.ga4 ? sources.ga4 + tags.ga4 : '',
    clarity: tags.clarity ? sources.clarity + tags.clarity : '',
    gtm: tags.gtm ? sources.gtm + tags.gtm : '',
    cloudflare: tags.cloudflare ? sources.cloudflare : '',
    plausible: tags.plausible.src,
  };
  if (!urls.ga4 && !urls.clarity && !urls.gtm && !urls.cloudflare && !urls.plausible) return '';
  return '<script>' + scriptBody(tags, urls) + '</script>';
}
