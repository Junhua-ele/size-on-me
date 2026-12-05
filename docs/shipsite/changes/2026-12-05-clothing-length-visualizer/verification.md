# 复核记录：/clothing-length-visualizer 补上 “garment sizer”（2026-12-05）

- 任务：task_3fa9a11ec6db4b2695db
- 变更：chg-f7e68158400f4dfea2ea-v1
- 复核基准提交：ea815a2f52a597b8efeb5c22d0e0060dba7bbae6（已集成 shipsite/task-4dfea2ea-42be8dff-a1 → 18cbdc731fe7 与 shipsite/task-4dfea2ea-40808d85-a1 → ea815a2f52a5 两条任务分支）
- 复核性质：对已提交源文件与已生成 dist 产物做确定性文本比对，逐条引用证据位置。本次复核未执行构建、未在浏览器中操作页面，构建/检查由 runtime 的 deterministic review 记录。

复核用到的文件：

| 角色 | 路径 |
| --- | --- |
| 源（页面文案/结构化内容） | `seo-content.mjs` |
| 源（站点内容常量） | `size-lookup/content.mjs` |
| 源（依赖与脚本清单） | `package.json` |
| 产物（目标页面） | `dist/clothing-length-visualizer/index.html` |
| 产物（首页） | `dist/index.html` |
| 产物（量衣指南） | `dist/guides/garment-length/index.html` |
| 产物（站点地图） | `dist/sitemap.xml` |

---

## 1. 标题与 H1 含 “garment sizer”，H1 仍以 clothing length visualizer 为主词

证据（`dist/clothing-length-visualizer/index.html`）：

- `<head>` 中：`<title>Clothing Length Visualizer and Garment Sizer | Size on Me</title>`
- 正文首屏：`<h1>Clothing length visualizer and garment sizer</h1>`

判定要点：

- title 与 H1 均出现 “garment sizer”；H1 的主词 “Clothing length visualizer” 仍在句首，“garment sizer” 以同义主词出现一次，未被堆成关键词串。
- 同一文件的 meta description 为 “Use this clothing length visualizer and garment sizer to see where a hem, waist or cuff lands at your height. Compare dress, top, skirt and trouser lengths in cm or inches.”，与源 `seo-content.mjs` 的 `toolSeo.clothing.description` 逐字一致，说明标题/描述来自源常量而非产物手改。
- 页面 JSON-LD `"name":"Clothing Length Visualizer and Garment Sizer"` 与 title 同源，无第三套命名。

状态：满足。

---

## 2. 四个查询词各有自然、实用的说明（不是关键词列表）

四个词分别由独立的 H2 承载，正文给的是可操作的答案。源在 `seo-content.mjs` 的 `toolSeo.clothing.extra`（`id="dress-length-by-height"` 之后的四个 `<section class="guides">`），并逐字出现在 `dist/clothing-length-visualizer/index.html`。

| 查询词 | 承载位置（源 `seo-content.mjs` / 产物 dist） | 正文给出的实用答案 |
| --- | --- | --- |
| garment sizer | `<section class="guides" id="garment-sizer">`，H2 “What a garment sizer answers” | 说明 garment sizer 回答的是“这个长度落到我身上哪里”，并给出同一件 110 cm 连衣裙在 160 cm 与 175 cm 身高下的落点差异，指出身高与数字同等重要。 |
| garment length | `<section class="guides" id="garment-length">`，H2 “Garment length: shoulder-to-hem or waist-to-hem” | 区分肩到摆（HPS，high point shoulder）与腰到摆两种起点，说明混用会让结果整体偏移一个躯干长度，并内链到量衣指南。 |
| clothes length | `<section class="guides" id="clothes-length">`，H2 “Clothes length: inseam vs. outseam” | 说明裤装的 clothes length 有两种：内长从裆缝沿内侧量到裤脚，外长从腰头沿外侧量到裤脚；把外长当内长填会让裤脚明显偏低。 |
| clothing meter | `<section class="guides" id="clothing-meter">`，H2 “Centimetres or inches from a clothing meter” | 说明 clothing meter（软尺或卷尺的公制边）以厘米读数、商品页多用英寸，两个字段都可直接输入任一种单位并在绘制前换算；平铺衣物量宽度后乘二。 |

判定要点：

- 每处都是完整句子构成的段落说明，配合示例数字（110 cm、160 cm、175 cm）与操作建议（选与商家一致的起点、可输入 cm 或 in），不是罗列词表。
- H2 承载变体词，正文不再重复堆砌同一词，符合“不堆砌”的要求。

状态：满足。

---

## 3. 现有尺长可视化工具与交互保留（输入身高/衣长、A/B 对比、示例、分享、下载图）

证据（`dist/clothing-length-visualizer/index.html`）：

- 输入/入口：`<button ... data-action="paste" ...>Paste product specs</button>`、`data-action="manual" ...>Enter dimensions`、`data-action="demo">Try example`，测量输入区仍在 `<section class="editor" id="editor">` 下的 `<div class="body-panel" id="editor-body"></div>`。
- A/B 对比：`<button type="button" data-action="swap">Swap A/B</button>`。
- 分享：`<button type="button" data-action="share">Share comparison</button>`，并保留 `#share-dialog`、`#share-link`、`#share-status`。
- 下载图：`<button type="button" data-action="export">Download diagram</button>`。
- 预览与结果：`<div id="visuals" class="visuals">`、`<div class="summary" id="results" aria-live="polite">` 均未改动。
- 身体测量校准仍只有一个折叠项：`<details class="body-adjustment" id="body-adjustment">…</details>`，与首页工具同构，未新增控件或折叠项。
- 脚本引用仍为 `<script type="module" src="/app.mjs"></script>`，未新增第三方脚本。

与首页工具的结构对照：`dist/index.html` 中同类控件（paste/manual/demo、swap/share/export、`body-adjustment` 折叠项）文字与顺序一致，说明本次只改文案区块，没有改动工具骨架。

状态：满足（结构与控件在产物层保留）。

---

## 4. 该路由 lastModified 为 2026-12-05

证据（`dist/sitemap.xml`）：

`<url><loc>https://sizechart2.com/clothing-length-visualizer/</loc><lastmod>2026-12-05</lastmod></url>`

判定要点：

- 整个站点地图中只有这一条 `<url>` 带 `<lastmod>`，值为内容真正改变的日期 2026-12-05。
- 其余条目（含 `<loc>https://sizechart2.com/pricing/</loc>`）仍为无 `<lastmod>` 的裸 `<url>`，与“只改这一个路由的 lastModified”一致。

状态：满足。

---

## 5. 首页与 /guides/garment-length/ 各有一条指向该页的内链；该页回链首页与指南

外部指向 /clothing-length-visualizer/：

- 首页 `dist/index.html`：`<p class="sizing-lookup-link"><a href="/clothing-length-visualizer/">Clothing length visualizer and garment sizer</a></p>` — 锚文本同时含 “clothing length visualizer” 与 “garment sizer”。
- 指南 `dist/guides/garment-length/index.html` 文末：`<p><a href="/clothing-length-visualizer/#garment-sizer">Open the clothing length visualizer and garment sizer to see where the same garment length falls at two heights</a>.</p>`，对应源 `seo-content.mjs` 中 `garmentMeasuringGuide` 的最后一行，锚文本含 “clothing length visualizer” 与 “garment sizer”，并带 `#garment-sizer` 小节定位。

该页回链：

- 回指南（两处）：`<p><a href="/guides/garment-length/">How to measure garment length</a>.</p>`（“Where to measure” 段）；`… <a href="/guides/garment-length/">How to measure garment length</a> walks through both.</p>`（`#garment-length` 段）。
- 回首页（两处）：`<p>To see lengths beside the rest of the wardrobe, <a href="/">the tools on the home page</a> place bags and jewellery on the same reference body.</p>`（`#clothing-meter` 段）；页头品牌链接 `<a class="brand" href="/">Size on Me</a>`。

状态：满足（双向内链均存在，锚文本自然且含目标词）。

---

## 6. 未改动定价、支付、analytics 或其他页面

复核到的证据：

- `package.json`：`scripts` 仍为 `build`、`preview:try-on`、`accounts:db`、`accounts:dev`；`dependencies` / `devDependencies` 中没有 analytics、支付或广告 SDK，也没有新增包（仍为 `@waffo/pancake-ts`、`jose`、`jspdf`、`react`、`react-dom` + `ali-oss`、`esbuild`、`sharp`、`wrangler`）。
- `dist/sitemap.xml`：`/pricing/` 仍是 `<url><loc>https://sizechart2.com/pricing/</loc></url>`，没有新增/改写定价相关条目；全站地图仅 `/clothing-length-visualizer/` 带 `<lastmod>2026-12-05</lastmod>`，其余条目保持原样。
- `dist/clothing-length-visualizer/index.html`：页面内不存在支付、价格、结账或统计脚本标记；唯一脚本仍为 `<script type="module" src="/app.mjs"></script>`，无第三方埋点。
- 新增内容全部是该页自身的 `class="guides"` 文案区块与两处内链，没有触碰 `dist/index.html` 的工具区块（首页只多了一条 `sizing-lookup-link` 内链）、也没有触碰指南页原有测量段落（只补了文末一条内链）。

状态：在本次复核的文件范围内，未发现定价、支付、analytics 或其他页面的改动。

### 复核范围说明（如实记录）

- 本次可读范围不含 `build.mjs`、`app.mjs`、`style.css`、`/pricing/` 产物与 analytics 配置，因此上述“未改动”结论依据的是 `package.json`、`dist/sitemap.xml` 与页面产物中不存在相关引用，以及首页/指南产物仅新增内链这一事实；完整 diff 层面的确认由 runtime 的 deterministic review 完成。
- 第 3 条的工具交互保留，证据粒度是产物中的控件与脚本引用；交互运行行为由线上/浏览器侧核验，本记录不代为声明。
- `size-lookup/Tool.tsx` 为尺寸查表工具（`data-capability="size-lookup"`），与本次改动的 clothing length visualizer 不是同一组件，仅作对照阅读，未列入本次变更范围。

---

## 汇总

| # | 验收条目 | 结论 | 主要证据 |
| --- | --- | --- | --- |
| 1 | title 与 H1 含 “garment sizer”，H1 主词为 clothing length visualizer | 满足 | `dist/clothing-length-visualizer/index.html` 的 `<title>` 与 `<h1>` |
| 2 | 四个查询词各有自然实用说明 | 满足 | `seo-content.mjs` `toolSeo.clothing.extra` 的 `#garment-sizer` / `#garment-length` / `#clothes-length` / `#clothing-meter` 四节，产物同文 |
| 3 | 尺长可视化工具与交互保留 | 满足 | dist 中 `data-action="paste|manual|demo|swap|share|export"` 控件、`#editor-body`、`#results`、单一 `#body-adjustment` 折叠项、`/app.mjs` 脚本引用 |
| 4 | 该路由 lastModified 为 2026-12-05 | 满足 | `dist/sitemap.xml` 中该 `<url>` 的 `<lastmod>2026-12-05</lastmod>` |
| 5 | 首页与指南各一条内链，该页回链首页与指南 | 满足 | `dist/index.html` `sizing-lookup-link`；`dist/guides/garment-length/index.html` 文末链接；目标页 `#clothing-meter` 与 `#garment-length` 段回链 |
| 6 | 未改动定价、支付、analytics 与其他页面 | 满足（所见范围内） | `package.json` 脚本与依赖未变、`dist/sitemap.xml` 仅目标路由带 lastmod、目标页无支付/埋点脚本 |

构建与检查结果以 runtime 的 deterministic review 记录为准，本文件不复述、不替代其结果。
