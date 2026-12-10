import { readFileSync } from 'node:fs';

const sources = {
  ga4: 'https://www.googletagmanager.com/gtag/js?id=',
  gtm: 'https://www.googletagmanager.com/gtm.js?id=',
  clarity: 'https://www.clarity.ms/tag/',
  cloudflare: 'https://static.cloudflareinsights.com/beacon.min.js',
};

export function analyticsLoader(productionBuild = false) {
  if (!productionBuild) return '';
  const config = JSON.parse(readFileSync(new URL('../lib/site-config.json', import.meta.url), 'utf8'));
  const analyticsTags = config.analyticsTags ?? {};
  const tagJson = JSON.stringify(analyticsTags).replaceAll('<', '\\u003c');
  const sourceJson = JSON.stringify(sources).replaceAll('<', '\\u003c');
  return `<script>(function(){var analyticsTags=${tagJson};var sourceUrls=${sourceJson};function loadScript(src,attributes){var script=document.createElement('script');script.async=true;script.src=src;if(attributes){Object.keys(attributes).forEach(function(name){script.setAttribute(name,attributes[name]);});}document.head.appendChild(script);}if(analyticsTags.ga4){window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};window.gtag('js',new Date());window.gtag('config',analyticsTags.ga4);loadScript(sourceUrls.ga4+encodeURIComponent(analyticsTags.ga4));}if(analyticsTags.clarity){window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};loadScript(sourceUrls.clarity+encodeURIComponent(analyticsTags.clarity));}if(analyticsTags.gtm){window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});loadScript(sourceUrls.gtm+encodeURIComponent(analyticsTags.gtm));}if(analyticsTags.cloudflare){loadScript(sourceUrls.cloudflare,{'data-cf-beacon':JSON.stringify({token:analyticsTags.cloudflare})});}if(analyticsTags.plausible&&analyticsTags.plausible.src){loadScript(analyticsTags.plausible.src,{'data-domain':analyticsTags.plausible.domain});}})();</script>`;
}
