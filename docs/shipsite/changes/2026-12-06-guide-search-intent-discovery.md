# 2026-12-06 指南页搜索意图补足：源文件与注入点盘点

范围：只读分析。基准提交 `74a96e9e00c60dd60401edb76dc66576109e1be0`。
本文件不修改任何实现文件、`dist/` 产物或配置。

目标路由：

- `/guides/garment-length/`（工具 `clothing` → `/clothing-length-visualizer/`）
- `/guides/necklace-length/`（工具 `necklace` → `/necklace-length-visualizer/`）

本次读到的源文件（全部在仓库内）：`build.mjs`、`seo-content.mjs`、`package.json`、`size-lookup/content.mjs`、`size-lookup/home.json`，以及已生成的 `dist/guides/*/index.html`、`dist/clothing-length-visualizer/index.html`、`dist/necklace-length-visualizer/index.html`、`dist/index.html`、`dist/sitemap.xml`。

---

## 1. 生成链路总览

两个指南页都由 `build.mjs` 中的 `guideData` 数组 + 同一个 `forEach` 循环生成，不是独立模板文件：

```js
// build.mjs（顶部）
import { garmentMeasuringGuide, necklaceLengths, strapDropDiagram, toolSeo } from "./seo-content.mjs";

const guideData=[
 ["strap-drop","How to measure strap drop","…","bag"],
 ["necklace-length","How to measure a necklace","Unfasten the chain, lay it flat, and measure the wearable length from clasp to closing ring. If the chain has an extender, record the length you actually use. Measure pendants separately from the point where they hang to their bottom edge.","necklace"],
 ["garment-length","How to measure garment length","For shoulder-to-hem length, lay the garment flat and measure from the shoulder point stated by the retailer. For a skirt, use the top of the waistband when the listing specifies waist-to-hem. Measure a pants inseam from the crotch seam to the hem, and an outseam from the waistband to the hem.","clothing"]
];
```

```js
// build.mjs（指南页生成循环，位于 tool 页循环之后、methodology 页之前）
guideData.forEach(([slug,title,content,key])=>{
 const next=slug==="strap-drop"
  ? `<h2>Strap drop vs. total strap length</h2>…`
  : `<p><a href="${link(key)}#necklace-length-chart">Compare the fit of common necklace lengths</a>.</p>`;
 const body=key==="clothing"?garmentMeasuringGuide:"<p>"+content+"</p>"+next;
 const description=key==="bag"?"Learn how to measure crossbody strap drop, …":content.split(". ")[0]+".";
 page("/guides/"+slug+"/",title,description,read(title,body));
});
```

辅助函数：

- `read=(title,content)=>'<article class="reading"><h1>'+title+'</h1>'+content+'</article>'`
- `page(route,title,desc,content,tool="",index=true)` 写入 `dist<route>index.html`，`<title>${title} | ${site}</title>`，`<meta name="description" content="${desc}">`，`<link rel="canonical" href="${origin}${route}">`，并按 `indexedPages` 收集 sitemap 条目。
- 指南页调用 `page()` 时 **不传 `tool`**，因此：
  - 不会插入 `WebApplication` JSON-LD（`schema` 为空字符串）；
  - 不会插入 try-on 入口（`tryOnTypes` 无匹配）；
  - `sitemap.xml` 只写入 `<loc>`。

---

## 2. 每个字段的源文件与字段

### 2.1 `/guides/necklace-length/`

| 输出 | 源文件 | 字段 / 表达式 | 当前值 |
| --- | --- | --- | --- |
| `<title>` | `build.mjs` | `guideData[1][1]`（`title`）+ `" | " + site` | `How to measure a necklace | Size on Me` |
| `<h1>` | `build.mjs` | 同一 `title`，经 `read()` 注入 | `How to measure a necklace` |
| `<meta name="description">` | `build.mjs` | `content.split(". ")[0]+"."`（`guideData[1][2]` 首句） | `Unfasten the chain, lay it flat, and measure the wearable length from clasp to closing ring.` |
| 正文段 1 | `build.mjs` | `"<p>"+content+"</p>"`（`guideData[1][2]` 全文） | 单段，clasp→closing ring / extender / pendant 说明 |
| 正文段 2（内链） | `build.mjs` | `next` 的 else 分支 | `<a href="/necklace-length-visualizer/#necklace-length-chart">Compare the fit of common necklace lengths</a>.` |
| FAQ | — | **不存在** | 无 `<details>`、无 FAQPage JSON-LD |
| `lastModified` | — | **不存在** | `<head>`、`<time>`、sitemap `<lastmod>` 均无日期 |

注：`/guides/necklace-length/` 与 `/guides/strap-drop/` 共享同一个 `next` 三元分支：`slug==="strap-drop"` 走 strap-drop 专用块，**其余所有 slug 都落到 necklace 的那句内链**。因此改这一句会同时影响其他非 strap-drop 指南页；新增指南 slug 也会错误继承这句话。

### 2.2 `/guides/garment-length/`

| 输出 | 源文件 | 字段 / 表达式 | 当前值 |
| --- | --- | --- | --- |
| `<title>` | `build.mjs` | `guideData[2][1]` + `" | " + site` | `How to measure garment length | Size on Me` |
| `<h1>` | `build.mjs` | 同一 `title`，经 `read()` 注入 | `How to measure garment length` |
| `<meta name="description">` | `build.mjs` | `content.split(". ")[0]+"."`（`guideData[2][2]` 首句） | `For shoulder-to-hem length, lay the garment flat and measure from the shoulder point stated by the retailer.` |
| 正文（全部） | `seo-content.mjs` | `export const garmentMeasuringGuide`（模板字符串，含 H2 与内链） | 引言 + Shoulder-to-hem / Waist-to-hem / Inseam vs. outseam 三节 + visualizer 内链 |
| FAQ | — | **不存在** | 无 `<details>`、无 FAQPage JSON-LD |
| `lastModified` | — | **不存在** | 同上 |

关键差异：clothing 的 `body` 分支**完全丢弃**了 `guideData[2][2]`（`content`），正文只来自 `seo-content.mjs` 的 `garmentMeasuringGuide`；而 `content` 仍用于 description 与首页卡片摘要。因此：

- 给 garment 指南加正文/FAQ → 改 `seo-content.mjs` 的 `garmentMeasuringGuide`；
- 改 title / description → 必须同时改 `build.mjs` 的 `guideData[2]`。

### 2.3 FAQ 的注入点（当前为空，需新建）

仓库现成的 FAQ 渲染模式有两处，可作为实现范式：

1. `size-lookup/content.mjs` 的 `function faq(items)`：`'<details><summary>'+question+'</summary><p>'+rich(answer)+'</p></details>'`，并且 `lookupMetadata()` 会生成 `FAQPage` JSON-LD（仅 lookup 页面走这条路径）。
2. `pricing.mjs`（未在本次读取范围）—— 需实现时确认是否已有 details 样式可复用。

结论：指南页目前没有 FAQ 字段、没有 `FAQPage` 结构化数据。若按变更要求补 FAQ，有两条可选路径：

- **最小改动**：把 `<h2>` + `<details><summary>…</summary><p>…</p></details>` 直接写进 `seo-content.mjs` 的 `garmentMeasuringGuide` 和 `build.mjs` 中 necklace 的 `content` 字符串。只产出可见 FAQ，不产出 FAQPage JSON-LD。
- **结构化改动**：给 `guideData` 增加第 5 个元素（如 `faq` 数组）并扩展 `page()` 以在 `tool===""` 时输出 `FAQPage`。会改动 `page()` 的签名/分支，风险高于上一条。

### 2.4 `lastModified` 的注入点（当前为空，需新建）

现状核实：

- `page()` 的 `<head>` 模板里没有任何日期字段。
- `build.mjs` 末尾的 `dist/sitemap.xml` 生成只写 `<loc>`：

```js
writeFileSync("dist/sitemap.xml",[
 '<?xml version="1.0" encoding="UTF-8"?>',
 '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
 ...Array.from(indexedPages.keys(),route=>"  <url><loc>"+escapeHtml(origin+route)+"</loc></url>"),
 "</urlset>",
 "",
].join("\n"));
```

`dist/sitemap.xml` 快照里也确实没有任何 `<lastmod>`。

因此“把两个路由的 lastModified 设为 2026-12-06”没有现成字段可填，实现时必须在 `build.mjs` 中新建注入点，二选一或并用：

- **页面可见**：`page()` 增加可选 `lastModified` 参数，在 `<article class="reading">` 内或 `<head>` 输出 `<time datetime="2026-12-06">`；
- **站点地图**：`indexedPages` 的 value 增加 `lastModified`，sitemap 行改为 `<url><loc>…</loc><lastmod>2026-12-06</lastmod></url>`。

注意：`indexedPages` 是所有索引页共用的 Map，改成带 `<lastmod>` 会影响全部 19 个 URL 的输出（未设置日期的页面必须省略 `<lastmod>`，不能输出空标签或假日期），这是本次最容易回归的点。

---

## 3. 内链注入点

### 3.1 指南 → 首页 `/`

不来自正文，来自全局模板，两个指南页已自动满足“至少一条指向首页”的最低要求：

- `build.mjs` 的 `siteHeader(route)`：`<a class="brand" href="/">…Size on Me</a>`
- `build.mjs` 的 `siteFooter()`：`<footer>…<a class="brand" href="/">Size on Me</a>`

正文层没有指向 `/` 的链接；若验收要求正文内出现，需在 `garmentMeasuringGuide` 或 necklace `content` 内手写 `<a href="/">`。

### 3.2 指南 → 对应工具页

| 指南 | 链接 | 源文件与位置 | 目标锚点来源 |
| --- | --- | --- | --- |
| garment-length | `/clothing-length-visualizer/#dress-length-by-height` | `seo-content.mjs` → `garmentMeasuringGuide` 末尾 `<p><a href="/clothing-length-visualizer/#dress-length-by-height">…</a>.</p>` | 锚点由 `seo-content.mjs` 的 `toolSeo.clothing.extra` 中 `id="dress-length-by-height"` 提供 |
| necklace-length | `/necklace-length-visualizer/#necklace-length-chart` | `build.mjs` → `guideData.forEach` 的 `next` else 分支 | 锚点由 `toolSeo.necklace.extra` 中 `id="necklace-length-chart"` 提供 |

**硬编码风险**：两个 href 都是写死的绝对路径字符串，不是由 `kinds[key].path` 或 `paths` 推导（对比 tool 页侧用的是 `link(key)`）。若日后工具路由改名，指南页链接不会跟随。

### 3.3 工具页 → 指南（回链已存在）

`seo-content.mjs`：

```js
clothing: { …, guide: ["garment-length", "How to measure garment length"], … },
necklace: { …, guide: ["necklace-length", "How to measure a necklace"], … },
```

`build.mjs` 工具页循环：

```js
const guideLink=seo.guide?`<p><a href="/guides/${seo.guide[0]}/">${seo.guide[1]}</a>.</p>`:"";
const more='<section class="guides"><h2>Where to measure</h2><p class="muted">'+notes[key]+'</p>'+guideLink+…+'</section>';
```

即回链文本与 href 都由 `toolSeo[key].guide` 数组驱动，改指南 title 时这两处 `<a>` 文本不会自动跟随（是独立字面量），需一并更新以保持 H1/锚文本一致。

### 3.4 首页 → 指南 / 工具

- 首页指南卡片：`build.mjs` 的 `guides()`，遍历 `guideData` 生成 `article.guide-card`：`<h3><a href="/guides/`+slug+`/">`+title+`</a></h3><p>`+content.split(". ")[0]+`.</p>`。
  **影响**：改 `guideData` 的 `title` 会改变首页卡片链接文字；改 `content` 首句会改变首页卡片摘要。
- 首页工具入口：`build.mjs` 的 `paths` 常量（`clothing: "/clothing-length-visualizer/"`）→ `categories` → `siteHeader` 主导航与首页 `nav.category`；另有 `<p class="sizing-lookup-link">` 指向 `/size-charts/`（非本次范围）。

### 3.5 其他消费同一数据的产物（改动会有连带影响）

- `size-lookup/content.mjs` 的 `lookupDiscovery(origin, site, indexedPages)` 用 `indexedPages` 的 `{title, description}` 生成 `dist/llms.txt` 与 `dist/llms-full.txt`（`## Measurement guides and methodology` 分组）。改 title/description 会同步改变这两个产物。
- `dist/sitemap.xml` 同上来自 `indexedPages` 的 key。

---

## 4. 构建与核验命令

`package.json` 只有以下脚本，没有任何 lint / test / check 脚本：

```json
"scripts": {
  "build": "node build.mjs",
  "preview:try-on": "node scripts/preview-try-on.mjs",
  "accounts:db": "wrangler d1 migrations apply DB --local --config wrangler.local.jsonc",
  "accounts:dev": "npm run build && wrangler dev --ip 127.0.0.1 --port 8798 --config wrangler.local.jsonc"
}
```

- 构建：`npm run build`（等价 `node build.mjs`；可选第一个参数覆盖 origin，默认 `https://sizechart2.com`）。
- `build.mjs` 末尾还会 `await import("./scripts/build-worker.mjs")` 打包 worker，并 `esbuild` 打包 `size-lookup/client.ts` → `dist/lookup-assets/`。
- **前置依赖**：`build.mjs` 从 `./dist/model.mjs`、`./dist/try-on-context.mjs` 导入 `kinds`、`ringSizes`、`tryOnTypes`、`comparisonHash`，即构建读取的是 `dist/` 里已有的应用模块；`seo-content.mjs` 同样从 `./dist/model.mjs`、`./dist/try-on-context.mjs` 导入。清空 `dist/` 后再构建会失败，核验时不要 `rm -rf dist`。另外 `build.mjs` 还依赖 `pricing.mjs`、`policies.mjs`、`size-lookup/about.json`、`size-lookup/contact.json`、`size-lookup/engine.ts`、`ai-try-on/`、`scripts/build-worker.mjs`，这些不在本次读取范围内。

### 需要核验的生成产物

| 路径 | 核验点 |
| --- | --- |
| `dist/guides/garment-length/index.html` | `<title>` 与 `<h1>` 仍以 garment length 为主词；正文含 shoulder-to-hem vs waist-to-hem、同衣长不同身高落点、cm/in 换算、inseam/outseam；含 `how to measure garment length`、`clothes length`、`garment length` 各至少一处实用答案；含指向 `/` 与 `/clothing-length-visualizer/…` 的链接；`lastModified` = 2026-12-06 |
| `dist/guides/necklace-length/index.html` | `<title>` 与 `<h1>` 以 necklace length 为主词；含 how to measure a necklace 的三步实测（卷尺直接量 / 绳线加直尺 / 链扣与延长链是否计入）与 16/18/20 in 落点（锁骨 / 胸口 / 胸口下方）；2–3 条 FAQ；指向 `/` 与 `/necklace-length-visualizer/…` 的链接；`lastModified` = 2026-12-06 |
| `dist/clothing-length-visualizer/index.html` | `Where to measure` 区块仍回链 `/guides/garment-length/`，锚文本与新 H1 一致 |
| `dist/necklace-length-visualizer/index.html` | `Where to measure` 区块仍回链 `/guides/necklace-length/`，锚文本与新 H1 一致 |
| `dist/index.html` | 指南卡片链接文字/摘要随 `guideData` 更新且不出现关键词堆砌；首页仍链到两个工具页 |
| `dist/sitemap.xml` | 两个指南 URL 存在；若采用 sitemap 方案的 `lastmod`，仅这两条为 `2026-12-06`，其余 URL 不得出现空/假 `<lastmod>` |
| `dist/llms.txt`, `dist/llms-full.txt` | 两个指南的 title/description 同步更新（来自 `indexedPages`） |
| `dist/robots.txt` | 不应发生变化 |

### 不应改动的文件（本次变更的护栏）

`pricing.mjs`（定价）、`policies.mjs`、`size-lookup/content.mjs`、`size-lookup/home.json`、`wrangler*.jsonc`、任何 analytics 注入（`build.mjs` 中的 `waffo-verify` meta 与 `schema` 分支不得改动）、`dist/` 下所有手写改动（`dist/` 一律由构建重写）。

---

## 5. 给实现任务的映射清单（摘要）

| 需求项 | 改哪里 |
| --- | --- |
| garment `<title>` / `<h1>` 主词 | `build.mjs` → `guideData[2][1]` |
| garment `<meta description>` | `build.mjs` → `guideData[2][2]` 首句（`content.split(". ")[0]`） |
| garment 正文 / H2 / FAQ | `seo-content.mjs` → `garmentMeasuringGuide` |
| garment → 工具页 / 首页链接 | `garmentMeasuringGuide` 内手写 `<a>`（工具页链接已存在，可按需调整锚文本） |
| necklace `<title>` / `<h1>` 主词 | `build.mjs` → `guideData[1][1]` |
| necklace `<meta description>` | `build.mjs` → `guideData[1][2]` 首句 |
| necklace 正文步骤 / 长度落点 / FAQ | `build.mjs` → `guideData[1][2]`（渲染为 `<p>…</p>`；可内嵌 `<h2>`/`<details>`） |
| necklace → 工具页链接 | `build.mjs` → `forEach` 的 `next` else 分支（注意影响其他非 strap-drop slug） |
| 工具页回链锚文本 | `seo-content.mjs` → `toolSeo.clothing.guide` / `toolSeo.necklace.guide` |
| `lastModified` = 2026-12-06 | `build.mjs` 的 `page()` 与/或 sitemap 生成（当前无字段，需新增；注意 `indexedPages` 为全站共享） |
| 首页卡片文案同步 | 由 `guideData` 自动派生，无需单独改 `dist/index.html` |

## 6. 风险与待确认

1. `next` 三元分支是按 `slug` 反选，necklace 分支实际是“非 strap-drop 的兜底”，扩容指南时会串词。
2. `indexedPages` 同时喂 sitemap、`llms.txt`、`llms-full.txt`；任何结构改动需三处产物一起核验。
3. clothing 指南的 `guideData.content` 只用于 description 与首页卡片，正文改在 `seo-content.mjs`——容易改错文件。
4. 指南页标题在 `<title>` 中未经 `escapeHtml`（仅 lookup 页走 `escapeHtml`），新标题不要引入 `&`、`<`、引号等字符。
5. `page()` 没有 FAQ/date 形参，新增结构化数据会改变所有页面的 `<head>` 输出，需回归首页、工具页、pricing、lookup 页面。
6. 本次未读取：`pricing.mjs`、`policies.mjs`、`scripts/build-worker.mjs`、`size-lookup/about.json`、`size-lookup/contact.json`、`size-lookup/engine.ts`、`dist/model.mjs`、`dist/try-on-context.mjs`、`ai-try-on/`。实现任务若需确认 FAQ 的既有样式或 `build-worker.mjs` 的产物校验，应单独申请读取。
