import { readFileSync } from "node:fs";
import { supportLink } from "../policies.mjs";
import { BRANDS, CATEGORIES } from "./engine.ts";

const home = JSON.parse(readFileSync(new URL("./home.json", import.meta.url), "utf8"));
const about = JSON.parse(readFileSync(new URL("./about.json", import.meta.url), "utf8"));
const contact = JSON.parse(readFileSync(new URL("./contact.json", import.meta.url), "utf8"));

const routes = { "/about/": "/size-charts/about/", "/contact/": "/contact/" };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (mark) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[mark]);
}

function rich(value = "") {
  return escapeHtml(value).replace(/\[([^\]]+)\]\((\/about\/|\/contact\/|\/clothing-length-visualizer\/|\/guides\/garment-length\/|\/ring-size-guide\/print\/)\)/g, (_, text, url) =>
    '<a href="' + (routes[url] || url) + '">' + text + "</a>");
}

function remapLinks(value, origin) {
  return value.replace(/\[([^\]]+)\]\((\/about\/|\/contact\/)\)/g, (_, text, url) =>
    "[" + text + "](" + origin + routes[url] + ")");
}

function withoutLinks(value) {
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

const corrections = {
  "What the tool needs": "Choose a category, one starting point, and a destination country or brand. The lookup runs locally in your browser.",
  "Sizes it covers": "US, UK and EU labels are the common path. The same lookup also shows IT, FR, AU, JP and CN labels.",
  "Clothing, women and men": "The charts cover women’s tops and dresses by bust, waist and hip, and men’s tops by chest and waist.",
  "Jeans and trousers": "Compare jeans waist labels across regions. A US waist 30 corresponds to UK 12, EU 40 and JP 76 in this chart.",
  "Rings": "Inside diameter and circumference in mm for a ring size you can check with a strip of paper. To check a size at home, print the [printable ring size template](/ring-size-guide/print/) at 100% and lay the ring over the circle that matches its inside diameter.",
  "Run small or run large": "Each listed brand has a sizing note from its published guide. The lookup uses one offset per brand across categories, so check the retailer’s guide for the specific item.",
  "Sources and check dates": "The guidance comes from the brand’s own size chart. The tool shows the date it was checked and links to the published guide. See the [sources and check dates](/about/).",
  "Independence": "Size on Me is an independent reference. Brand names identify the size charts being discussed.",
  "The direction only moves one size": "A runs-small or runs-large note adjusts the recommendation by one chart row, within the available range.",
};

const faqCorrections = {
  "Is Size Chart free?": "Every lookup is free. It includes the recommended size, the rule for between two sizes and any applicable brand note. You can also copy, print or download the result.",
  "Where does my measurement go when I type it in?": "The lookup runs inside your browser against a static table. The measurements you enter in the lookup are not uploaded. If you choose to share details through the feedback form, that message is stored so it can be reviewed.",
  "Does the tool know the fit of a specific item?": "It reads published charts and shows whether a listed brand tends to run small or large. Check the retailer’s measurements for the particular item you intend to buy.",
  "Where do the brand notes come from?": "Each brand note cites its published size guide and the date it was checked.",
  "How current are the brand notes?": "Each note carries the date its chart was checked. Consult the retailer’s own chart for the latest information.",
  "Can I print or copy my result?": "Yes. Copy the result as text, download a PDF or print it. The result includes the size, the reason it was chosen and the date its chart was checked.",
  "How do conversions between US, UK and EU work?": "In the women’s clothing table, standard UK labels are four above US labels and EU labels are 32 above US labels. Other categories use their own lookup rows.",
  "Why do some brands run small or large?": "Brands use different patterns and sizing ranges. The tool applies one adjustment per brand. Check the retailer’s chart for the fit of a particular line or item.",
  "What happens when a brand changes its chart?": "The notes show the date each published chart was checked. Consult the retailer’s chart for its current measurements and use the [feedback form](/contact/) to flag a change.",
  "What does the browser-based match mean for privacy?": "The page calculates the size in your browser. Measurements typed into the lookup stay on your device. Details you choose to send through feedback are stored so the report can be reviewed.",
};

const adjust = (entries) => entries.map((entry) => ({
  ...entry,
  items: entry.items?.map((item) => {
    const update = corrections[item.title];
    return { ...item, body: typeof update === "function" ? update(item) : update ?? item.body };
  }),
}));

const homeSections = adjust(home.sections.map((entry) => {
  if (entry.id === "result-explained") return {
    ...entry, items: entry.items.filter(({ title }) => title !== "All three in a row"),
  };
  if (entry.id !== "tool") return entry;
  return {
    ...entry,
    title: "How to use the size chart",
    body: "Pick a category and destination market or brand, then choose the input that matches what you know.",
    items: entry.items.flatMap((item) => item.title === "What a starting point can be" ? [
      { title: "Convert a size you already wear", body: "For a US to UK clothing size conversion, start with your known size and choose the UK as the destination. In the women’s dress reference, US 8 matches UK 12 and EU 40." },
      { title: "Find a clothing size from body measurements", body: "Enter bust, waist and hip in cm or inches when you do not have a known size. For a women’s dress, 95 cm bust, 74 cm waist and 101 cm hip match UK 12 (M) in this reference." },
      { title: "Start with a garment that fits", body: "Enter flat garment widths if that is what you have. The lookup doubles these widths before comparing them with the body chart." },
    ] : [item]),
  };
}));

const aboutUpdates = {
  "where-the-data-comes-from": {
    body: "The lookup uses published standard reference charts and size guides from the listed brands. Each source is shown with the recorded check date.",
    items: [{ title: "Ring size and kids", body: "Ring sizing uses circumference in millimetres. Enter the inside diameter or circumference of a ring that fits. Kids’ clothing sizes use height or a height estimate based on age." }],
  },
  "how-a-result-is-made": {
    body: "Enter a worn size, body measurements in cm or in, or flat garment measurements. Choose the country or brand you are shopping from. The page matches that input to a chart row in your browser and recommends one size.",
  },
  "what-it-does-not-do": {
    title: "What the size chart covers",
    body: "The chart converts sizing systems and estimates fit from measurements. Retailers publish their own product dimensions and fit information.",
    items: [
      {title:"Manual measurement", body:"Enter measurements or a worn size directly in the calculator."},
      {title:"Retailer information", body:"Consult the seller for availability, pricing, delivery and the fit of a particular garment."},
      {title:"Regional labels", body:"The calculator shows the chart’s answer for your chosen region or brand alongside the equivalent labels for other regions."},
    ],
  },
  "who-runs-size-chart": {
    title: "Who runs Size on Me",
    body: "Size on Me is an independent sizing reference.",
    items: about.sections.find((entry) => entry.id === "who-runs-size-chart").items.map((item) => item.title === "Reaching the owner"
      ? { ...item, body: "Use the [contact page](/contact/) to report a wrong answer, suggest a brand or request deletion of details you sent through the form." }
      : item),
  },
};
const aboutSections = about.sections.map((entry) => ({ ...entry, ...aboutUpdates[entry.id] }));
const contactSections = contact.sections.map((entry) => {
  if (entry.id === "what-to-write-about") return {
    ...entry, title:"What to include",
    body:"For questions about how a size is calculated, see the [size chart sources](/about/).",
    items: entry.items.filter((item) => !item.title.includes("billing")).map((item) => item.title.includes("deletion")
      ? { ...item, body:"Identify the message and email address you used to send it." }
      : item),
  };
  if (entry.id === "what-we-cannot-help-with") return { ...entry, title:"Orders and item sizing" };
  return {
    ...entry, body:"The form stores your message so it can be reviewed.",
    items: entry.items.filter((item) => item.title === "What is kept"),
  };
});

const standardSources = [...new Map(CATEGORIES.map(({ chart }) => [chart.label, chart])).values()];
const brandSources = BRANDS.map(({ sourceLabel, sourceUrl, checkedAt }) => ({ label: sourceLabel, url: sourceUrl, checkedAt }));
const sourceSection = {
  id: "published-size-guides",
  title: "Published size guides",
  items: [...standardSources, ...brandSources].map(({ label, url, checkedAt }) =>
    ({ title: label, body: "Last checked " + checkedAt + ".", url })),
};
aboutSections.splice(2, 0, sourceSection);

function normalizedFaq(entries = []) {
  return entries.map((entry) => ({ ...entry, answer: faqCorrections[entry.question] ?? entry.answer }));
}

export const lookupPages = {
  "/size-charts/": {
    title: home.title, h1: home.h1, description: home.description,
    intro: "Use this international clothing size converter to match a size across US, UK, EU and other sizing systems. You can also start with body measurements or a garment that fits to get one reference size. The free lookup runs in your browser.",
    sections: homeSections, faq: normalizedFaq(home.faq), type: "SoftwareApplication",
  },
  "/size-charts/about/": {
    title: about.title, h1: "Size chart data sources",
    description: "See where Size on Me gets its sizing tables and brand guidance, how a size recommendation is made, and who runs the site.",
    intro: about.heroText, sections: aboutSections, faq: normalizedFaq(about.faq), type: "AboutPage",
  },
  "/contact/": {
    title: "Contact Size on Me: Send a Message About a Size", h1: "Contact Size on Me",
    description: "Report a size result, suggest a missing brand or region, ask about your data, or flag an issue with a visual size comparison.",
    intro: "Write to Size on Me about a size that looks wrong, a brand or region we do not cover, or a visual preview. For a visual preview, include the comparison link and the product’s published dimensions.",
    sections: contactSections, faq: [], type: "ContactPage",
  },
};

function table({ caption, columns, rows, lastCheckedAt }) {
  const hasSources = rows.some((row) => row.sourceUrl);
  const headers = columns.map((label) => '<th scope="col">' + escapeHtml(label) + "</th>").join("");
  const data = rows.map(({ cells, sourceUrl }) => "<tr>" + cells.map((cell, index) =>
    index === 0 ? '<th scope="row">' + escapeHtml(cell) + "</th>" : "<td>" + escapeHtml(cell) + "</td>"
  ).join("") + (hasSources ? "<td>" + (sourceUrl ? '<a href="' + escapeHtml(sourceUrl) + '">Source</a>' : "—") + "</td>" : "") + "</tr>").join("");
  return '<div class="lookup-scroll" tabindex="0" role="region" aria-label="' + escapeHtml(caption) + '"><table><caption>' + escapeHtml(caption)
    + "</caption><thead><tr>" + headers + (hasSources ? '<th scope="col">Source</th>' : "") + "</tr></thead><tbody>"
    + data + '</tbody></table></div><p class="lookup-source">Last checked <time datetime="' + escapeHtml(lastCheckedAt) + '">' + escapeHtml(lastCheckedAt) + "</time></p>";
}

function section({ id, title, body, items, table: chart }) {
  return '<section class="lookup-section" id="' + escapeHtml(id) + '"><h2>' + escapeHtml(title) + "</h2>"
    + (body ? "<p>" + rich(body) + "</p>" : "")
    + (items?.length ? '<dl class="lookup-notes">' + items.map(({ title, body, url }) =>
      "<div><dt>" + (url ? '<a href="' + escapeHtml(url) + '">' + escapeHtml(title) + "</a>" : escapeHtml(title))
      + "</dt><dd>" + rich(body) + "</dd></div>").join("") + "</dl>" : "")
    + (chart ? table(chart) : "") + "</section>";
}

function faq(items) {
  if (!items.length) return "";
  return '<section class="lookup-section"><h2>Questions about the lookup</h2>' + items.map(({ question, answer }) =>
    "<details><summary>" + escapeHtml(question) + "</summary><p>" + rich(answer) + "</p></details>").join("") + "</section>";
}

const intro = ({ h1, intro }) => '<div class="hero"><div><h1>' + escapeHtml(h1) + '</h1><p>' + rich(intro) + '</p></div></div>';
const details = ({ sections, faq: items }) => sections.map(section).join("") + faq(items);
const lookupHome = lookupPages["/size-charts/"];
const lookupSources = lookupPages["/size-charts/about/"];
const lookupContact = lookupPages["/contact/"];

export const lookupPage = '<div class="lookup-content">' + intro(lookupHome)
  + '<div id="size-lookup"><p>Loading the size lookup…</p><noscript><p>Enable JavaScript to calculate a size. Reference tables are below.</p></noscript></div>'
  + '<nav class="lookup-jumps" aria-label="Size chart references"><a href="#category-tables">Reference tables</a><a href="/size-charts/about/">Sources and method</a><a href="#visual-references">Visual references</a><a href="/ring-size-guide/print/">Printable ring size template</a></nav>'
  + details(lookupHome) + "</div>";

export const lookupAbout = '<article class="lookup-content lookup-about">' + intro(lookupSources)
  + '<p><a href="/size-charts/#size-lookup">Open the size lookup</a></p>' + details(lookupSources)
  + '<p><a href="/contact/">Report a size or source issue</a>.</p></article>';

const feedbackForm = '<form id="site-feedback" class="lookup-feedback" action="/api/contact" method="post">'
  + '<div class="fields"><label>Your name <input name="name" autocomplete="name" maxlength="120"></label>'
  + '<label>Your email <input type="email" name="email" autocomplete="email" maxlength="200" required></label>'
  + '<label class="wide">Your message <textarea name="message" required minlength="4" maxlength="4000"></textarea></label></div>'
  + '<button class="solid" type="submit">Send message</button><p id="feedback-status" role="status"></p></form>';

export const lookupFeedback = '<article class="lookup-content lookup-about">' + intro(lookupContact)
  + '<p>For support, billing or content reports, email ' + supportLink + ' or use the form below.</p>'
  + feedbackForm + details(lookupContact) + '</article>';

export function lookupMetadata(route, origin, brand) {
  const page = lookupPages[route];
  if (!page) return "";
  const url = origin + route;
  const image = origin + "/assets/size-lookup-share.jpg";
  const organization = origin + "/#organization";
  const website = origin + "/#website";
  const trail = [
    { "@type": "ListItem", position: 1, name: brand, item: origin + "/" },
  ];
  if (route === "/size-charts/about/") trail.push({
    "@type": "ListItem", position: 2, name: "Size charts", item: origin + "/size-charts/",
  });
  trail.push({ "@type": "ListItem", position: trail.length + 1, name: page.h1, item: url });
  const graph = [
    { "@type": "Organization", "@id": organization, name: brand, url: origin + "/" },
    { "@type": "WebSite", "@id": website, name: brand, url: origin + "/", inLanguage: "en", publisher: { "@id": organization } },
    { "@type": "BreadcrumbList", "@id": url + "#breadcrumb", itemListElement: trail },
    {
      "@type": page.type, "@id": url + "#main-entity", name: page.h1, url,
      description: page.description, publisher: { "@id": organization },
      ...(page.type === "SoftwareApplication" ? {
        applicationCategory: "UtilitiesApplication", operatingSystem: "Any modern browser",
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
      } : { isPartOf: { "@id": website }, breadcrumb: { "@id": url + "#breadcrumb" }, inLanguage: "en" }),
    },
  ];
  if (page.faq.length) graph.push({
    "@type": "FAQPage", "@id": url + "#faq", url, isPartOf: { "@id": website }, inLanguage: "en",
    mainEntity: page.faq.map(({ question, answer }) => ({
      "@type": "Question", name: question,
      acceptedAnswer: { "@type": "Answer", text: withoutLinks(answer) },
    })),
  });
  const tags = {
    "og:type": "website", "og:site_name": brand, "og:locale": "en_US",
    "og:title": page.title, "og:description": page.description, "og:url": url,
    "og:image": image, "og:image:width": "1200", "og:image:height": "630",
    "og:image:alt": "Measuring the waist with a tape measure",
    "twitter:card": "summary_large_image", "twitter:title": page.title,
    "twitter:description": page.description, "twitter:image": image,
    "twitter:image:alt": "Measuring the waist with a tape measure",
  };
  return (route === "/size-charts/" ? '<meta property="article:modified_time" content="2026-12-10">' : "")
    + Object.entries(tags).map(([key, value]) => '<meta ' + (key.startsWith("og:") ? "property" : "name")
    + '="' + key + '" content="' + escapeHtml(value) + '">').join("")
    + '<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c") + '</script>';
}

const markdownTable = ({ caption, columns, rows, lastCheckedAt }) => [
  caption, "", "| " + [...columns, "Source"].join(" | ") + " |",
  "| " + [...columns, "Source"].map(() => "---").join(" | ") + " |",
  ...rows.map(({ cells, sourceUrl }) => "| " + [...cells, sourceUrl ? "[Source](" + sourceUrl + ")" : "—"].map((s) => s.replaceAll("|", "\\|")).join(" | ") + " |"),
  "", "Last checked " + lastCheckedAt + ".", "",
];

export function lookupDiscovery(origin, brand, indexedPages) {
  const summary = "> Compare bag, jewelry and garment dimensions on a body reference, or use the free international size chart to find one size from a worn size or measurements.";
  const entries = [...indexedPages];
  const section = (heading, matches) => [
    "## " + heading, "",
    ...entries.filter(([route]) => matches(route)).map(([route, page]) =>
      "- [" + page.title + "](" + origin + route + "): " + page.description),
    "",
  ];
  const isLookup = (route) => Object.hasOwn(lookupPages, route);
  const isGuide = (route) => route.startsWith("/guides/") || route === "/methodology/";
  const isSiteInfo = (route) => ["/pricing/", "/terms/", "/acceptable-use/"].includes(route);
  const related = [
    ...section("Visual sizing tools and try-on examples", (route) =>
      !isLookup(route) && !isGuide(route) && !isSiteInfo(route)),
    ...section("Measurement guides and methodology", isGuide),
    ...section("Pricing and policies", isSiteInfo),
  ];
  const map = [
    "# " + brand, "", summary, "",
    ...section("Size chart, sources and feedback", isLookup),
    ...related,
    "## Extended reference", "",
    "- [Size chart, data sources and feedback page text with related resources](" + origin + "/llms-full.txt)", "",
  ].join("\n");
  const full = ["# " + brand, "", summary, "", ...Object.entries(lookupPages).flatMap(([route, page]) => [
    "# " + page.h1, "", "Source: " + origin + route, "", remapLinks(page.intro, origin), "",
    ...page.sections.flatMap((entry) => [
      "## " + entry.title, "", ...(entry.body ? [remapLinks(entry.body, origin), ""] : []),
      ...(entry.items ?? []).map(({ title, body, url }) => "- " + (url ? "[" + title + "](" + url + ")" : title) + ": " + remapLinks(body, origin)),
      "", ...(entry.table ? markdownTable(entry.table) : []),
    ]),
    ...(page.faq.length ? ["## Questions about the lookup", "", ...page.faq.flatMap(({ question, answer }) =>
      ["### " + question, "", remapLinks(answer, origin), ""])] : []),
  ]), "# Related site resources", "", ...related].join("\n");
  return { map, full };
}
