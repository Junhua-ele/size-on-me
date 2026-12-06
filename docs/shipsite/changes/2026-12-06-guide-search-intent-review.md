# 2026-12-06 指南页搜索意图补足：构建与核验记录

## 0. 范围与判定口径

- 基准提交：`5a9f32f220c3`（变更分支 `change-chg-831cd6a1cd094889bb57-v1`，内容改动由 `c905c91f8bd5` 引入）。
- 本文件只记录核验结果与核验口径，不修改实现文件、`dist/` 产物或配置。
- 核验对象：`/guides/garment-length/`、`/guides/necklace-length/`、`/clothing-length-visualizer/`、`/necklace-length-visualizer/`、`/`、`/sitemap.xml`。
- 判定口径分两层：**源码级**证据（生成这些页面的源文件与表达式）在本文件内逐条列出并已核对；**渲染级**断言由运行时执行 `npm run build` 后对生成产物的确定性检查确认。本文件不宣称构建、部署或提交已经发生。

| 验收项 | 源码级 | 渲染级 |
| --- | --- | --- |
| `npm run build` 成功 | 依赖项与调用点已核对（见第 2 节） | 由运行时执行并记录 |
| 两页 title/H1 主词与正文/FAQ 意图覆盖 | 已确认（第 3、4 节） | 待构建后检查 |
| 两指南页 ↔ 两工具页互链、首页内链、无新增页面 | 已确认（第 5 节） | 待构建后检查 |
| sitemap 两条 `lastModified=2026-12-06` | 已确认（第 6 节） | 待构建后检查 |
| 未改定价/支付/analytics/其他页面 | 变更文件清单已确认（第 7 节） | 由运行时 changed-path scope 检查 |

---

## 1. 变更文件清单

| 文件 | 改动性质 |
| --- | --- |
| `build.mjs` | `page()` 增加可选 `lastModified` 形参并在 `<head>` 输出 `article:modified_time`；`indexedPages` 值可选带 `lastModified`；sitemap 行按存在性输出 `<lastmod>`；`guideData` 两条 title/content 更新；necklace 指南正文改用 `necklaceMeasuringGuide`；两篇指南传入 `lastModified="2026-12-06"`。 |
| `seo-content.mjs` | `garmentMeasuringGuide` 扩写（H2 + FAQ + 内链）；新增导出 `necklaceMeasuringGuide`。 |
| `docs/shipsite/changes/2026-12-06-guide-search-intent-review.md` | 本文件。 |

`dist/` 下所有文件均由 `npm run build` 重写，不属于手写变更。快照中的 `dist/guides/garment-length/index.html`、`dist/guides/necklace-length/index.html`、`dist/index.html`、`dist/sitemap.xml` 仍是改动前的旧产物（见第 8 节）。

---

## 2. 构建前置与命令

- 命令：`npm run build` → `node build.mjs`（`package.json` 中无 lint/test/check 脚本）。
- 无参数运行时 `origin` 默认为 `https://sizechart2.com`，因此 canonical 与 sitemap 的 `<loc>` 与线上一致；`/` 上的 `<meta name="waffo-verify" content="2829a14ec36a60a33685b57537a6a2e3">` 仍由 `route === "/" && origin === "https://sizechart2.com"` 同一常量分支产生，未被改动。
- 前置依赖：`build.mjs` 从 `./dist/model.mjs`、`./dist/try-on-context.mjs` 导入 `kinds`/`ringSizes`/`tryOnTypes`，`seo-content.mjs` 同样从这两个模块导入。**清空 `dist/` 后再构建会失败**，核验时不得 `rm -rf dist`。
- 构建尾部还会 `await import("./scripts/build-worker.mjs")` 并 esbuild 打包 `size-lookup/client.ts`；这两段不在本次读取范围内，命令退出码为 0 即视为通过。
- 退出码与产物由运行时记录；本文件不对构建结果做自我声明。

---

## 3. `/guides/garment-length/`

生成路径：`guideData[2]` = `["garment-length", title, content, "clothing"]`。

### 3.1 title / H1 / description（源码字面量）

| 输出 | 源 | 期望值 |
| --- | --- | --- |
| `<title>` | `guideData[2][1] + " | " + site` | `How to measure garment length: shoulder-to-hem and waist-to-hem | Size on Me` |
| `<h1>` | 同一 title，经 `read()` 注入 | `How to measure garment length: shoulder-to-hem and waist-to-hem` |
| `<meta name="description">` | `content.split(". ")[0] + "."` | `Garment length runs from the starting point the retailer names to the hem, and the same number lands differently on different heights.` |

主词 `garment length` 位于 title 与 H1 的首个词组内，未被改写为其他词。新 title 只含字母、空格、连字符与冒号，不含 `&`、`<`、`>`、引号——`page()` 对非 lookup 页的 `<title>` 不做 `escapeHtml`，此处安全。

### 3.2 正文与 FAQ（`seo-content.mjs` → `garmentMeasuringGuide`）

| 目标查询 | 页面上的实用答案 |
| --- | --- |
| `how to measure garment length` | H2 `How to measure garment length: shoulder-to-hem vs. waist-to-hem`；答案段给出“平铺、沿卖家指定的缝线量、不拉伸面料”“肩点起量到摆；若写 HPS 则从肩与领口交点起量”“腰头起量到摆”“不均匀下摆要确认卖家量的是前/后/侧” |
| `clothes length` | H2 `Clothes length in centimetres and inches`；答案段给出 `1 in = 2.54 cm`、`110 cm ≈ 43.3 in`、`45 in ≈ 114.3 cm`、`100/120/130 cm → 39.4/47.2/51.2 in` |
| `garment length` | 引言定义段“Garment length is the distance from the point where a retailer starts measuring down to the hem…”；FAQ `What does garment length mean?` 给出按品类区分的起量点 |

其余验收要点：

- 同一衣长不同身高：H2 `Where the same garment length lands on different heights`，正文写 `110 cm (43.3 in)` 在 160 cm 上约膝下 30 cm、175 cm 上约膝下 23 cm——与工具页表格由 `clothingPosition()` 算出的同组数值一致。
- 内长/外长：H2 `Inseam and outseam: inner length and outer length`，明确 inseam 自裆缝沿内侧到摆、outseam 自腰头沿外侧到摆，且“30 in inseam ≠ 30 in outseam”。
- 尺码表读法：H2 `How to read garment length on a size chart`，说明 top/裙/裤各自的起量点，并给出“4 cm 差异可能被不同起量点吃掉”的判断依据。
- FAQ 三条 `<details>`：`What does garment length mean?`、`Is clothes length measured from the shoulder or the waist?`、`How do I convert a garment length between cm and inches?`。均给出可执行答案，不是关键词列表。

### 3.3 内链

- 指回首页：正文末尾 `<a href="/">body reference on the home page</a>`；另有 header/footer 的 `<a class="brand" href="/">`。
- 指向对应工具页：正文末尾 `<a href="/clothing-length-visualizer/#dress-length-by-height">`，锚点 `dress-length-by-height` 由 `toolSeo.clothing.extra` 的 `<section class="guides" id="dress-length-by-height">` 提供。

---

## 4. `/guides/necklace-length/`

生成路径：`guideData[1]` = `["necklace-length", title, content, "necklace"]`。

### 4.1 title / H1 / description（源码字面量）

| 输出 | 源 | 期望值 |
| --- | --- | --- |
| `<title>` | `guideData[1][1] + " | " + site` | `Necklace length: how to measure a necklace | Size on Me` |
| `<h1>` | 同一 title，经 `read()` 注入 | `Necklace length: how to measure a necklace` |
| `<meta name="description">` | `content.split(". ")[0] + "."` | `Unfasten the chain, lay it flat, and measure the wearable length from clasp to closing ring, counting only the part of an extender you actually use.` |

主词 `necklace length` 位于 title/H1 首位。字符集同样只含字母、空格、冒号与连字符。

### 4.2 正文与 FAQ（`seo-content.mjs` → `necklaceMeasuringGuide`）

`build.mjs` 指南循环现为 `body = key==="clothing" ? garmentMeasuringGuide : key==="necklace" ? necklaceMeasuringGuide : "<p>"+content+"</p>"+next`，necklace 页正文全部来自该导出。

| 目标查询 | 页面上的实用答案 |
| --- | --- |
| `how to measure a necklace` | H2 `How to measure a necklace in three ways`，有序列表三步：①卷尺沿链量（扣合并平铺，自链扣沿链条量到另一端，不拉直）；②绳/纸条 + 直尺（沿链贴绳、两端做记号、再对比直尺）；③链扣与延长链计入规则（链扣计入；延长链只计实际扣合到的那一环，16 in 基础 + 2 in 延长链在首环为 16 in、在末环为 18 in） |
| 16/18/20 英寸落点 | H2 `Where 16, 18 and 20 inch necklaces fall` 表格：`16 in / 40.6 cm / 锁骨处、贴近颈根`；`18 in / 45.7 cm / 胸口、经典吊坠位`；`20 in / 50.8 cm / 胸口下方、上肋区`。表格后段落再复述一遍并说明颈围、体态、是否有吊坠会移动 1–2 cm |
| 读商品页长度 | H2 `Reading necklace length on a listing`：链长与吊坠高度分开列、只在需要坠底位置时相加；`16 in` 与 `40.6 cm` 是同一条链 |
| FAQ（3 条） | `Is a necklace measured with the clasp open or closed?`、`Does an extender count towards necklace length?`、`Where does an 18 inch necklace sit?`——均与主词同主题，答案可执行 |

### 4.3 内链

- 指回首页：正文末尾 `<a href="/">full body and jewelry reference on the home page</a>`。
- 指向对应工具页：正文末尾 `<a href="/necklace-length-visualizer/#necklace-length-chart">`，锚点由 `toolSeo.necklace.extra` 的 `<section class="guides" id="necklace-length-chart">` 提供。

---

## 5. 互链矩阵

| 来源 | 链接目标 | 由谁产生 | 状态 |
| --- | --- | --- | --- |
| `/guides/garment-length/` | `/` | `garmentMeasuringGuide` 末段 | 存在 |
| `/guides/garment-length/` | `/clothing-length-visualizer/#dress-length-by-height` | `garmentMeasuringGuide` 末段 | 存在 |
| `/guides/necklace-length/` | `/` | `necklaceMeasuringGuide` 末段 | 存在 |
| `/guides/necklace-length/` | `/necklace-length-visualizer/#necklace-length-chart` | `necklaceMeasuringGuide` 末段 | 存在 |
| `/clothing-length-visualizer/` | `/guides/garment-length/` | `toolSeo.clothing.guide = ["garment-length", "How to measure garment length"]` → `guideLink` | 存在（锚文本为指南 H1 的前缀，非完整 H1） |
| `/necklace-length-visualizer/` | `/guides/necklace-length/` | `toolSeo.necklace.guide = ["necklace-length", "How to measure a necklace"]` → `guideLink` | 存在 |
| `/` | `/guides/garment-length/`、`/guides/necklace-length/` | `guides()` 遍历 `guideData` 渲染 `article.guide-card` | 存在（卡片标题与摘要随 `guideData` 自动更新） |
| `/` | `/clothing-length-visualizer/` | `categories`（`paths.clothing`） | 存在 |
| `/` | `/necklace-length-visualizer/` | 无直达链接；由 `/jewelry-size-visualizer/` 的 `jewelryLinks` 承担 | 不存在直达，验收未要求 |

结论：验收要求的“两指南页各至少一条指向 `/` 与对应工具页”“对应工具页回链各自指南页”“首页内链存在”均成立。新增 `page()` 调用数为 0，`guideData` 长度仍为 3，`paths`/`categories` 未变，因此页面集合与 sitemap URL 条数（19）不变，无新增页面。

---

## 6. `lastModified` 与 sitemap

- `page()` 新签名：`page(route, title, desc, content, tool="", index=true, lastModified="")`；非空时在 `<head>` 追加 `<meta property="article:modified_time" content="2026-12-06">`。
- 指南循环：`const lastModified = key === "clothing" || key === "necklace" ? "2026-12-06" : ""`，只对这两个 key 生效；strap-drop 走 `key === "bag"` 分支，保持空值。
- `indexedPages` 只在 `lastModified` 非空时存储 `{title, description, lastModified}`，其余页面仍为 `{title, description}`。
- sitemap 生成改为 `"  <url><loc>" + loc + "</loc>" + (entry.lastModified ? "<lastmod>" + entry.lastModified + "</lastmod>" : "") + "</url>"`，未设置日期的页面**不输出空标签或假日期**。

构建后 `dist/sitemap.xml` 应满足：

- 恰好两条 `<lastmod>`，值为 `2026-12-06`：
  - `<url><loc>https://sizechart2.com/guides/necklace-length/</loc><lastmod>2026-12-06</lastmod></url>`
  - `<url><loc>https://sizechart2.com/guides/garment-length/</loc><lastmod>2026-12-06</lastmod></url>`
- 其余 17 条 `<url>` 内无 `<lastmod>` 子元素。
- `<url>` 总数仍为 19，与改动前一致，无新增/删除路由。

顺序说明：`guideData` 顺序为 strap-drop、necklace-length、garment-length，故 necklace 一条先于 garment 一条；两者都排在工具页之后。

---

## 7. 变更边界审计

| 护栏 | 核对结果 |
| --- | --- |
| 定价 | `pricing.mjs` 不在本次变更文件清单内，`build.mjs` 对 `pricingPage` 的调用与 `/pricing/` 的 `pricing.css` 分支未改。`pricing.mjs` 不在读取范围，未逐字比对，由运行时 changed-path scope 检查确认 |
| 支付 | 无支付相关文件（`wrangler*.jsonc`、worker、`@waffo/pancake-ts` 调用点）在变更清单内 |
| analytics / 校验 meta | `const siteVerification = route === "/" && origin === "https://sizechart2.com" ? '<meta name="waffo-verify" content="2829a14ec36a60a33685b57537a6a2e3">' : ""` 原样保留，插入位置与条件未改 |
| `size-lookup/content.mjs`、`size-lookup/home.json` | 无改动 |
| 其他页面 | 无新增 `page()` 调用；`/bag-size-visualizer/`、`/bracelet-size-guide/`、`/earring-size-visualizer/`、`/ring-size-guide/`、`/jewelry-size-visualizer/`、`/methodology/`、`/privacy/`、`/terms/`、`/acceptable-use/`、`/contact/`、`/ai-try-on/` 的标题与正文源均未改 |
| 新增页面 | 无。`guideData` 仍 3 条，`lookupPages` 仍 3 条，sitemap URL 仍 19 条 |

连带产物（非新页面，属预期随动）：

- `dist/index.html`：两张指南卡片标题与摘要随 `guideData` 更新——garment 卡片摘要变为 `Garment length runs from the starting point the retailer names to the hem, and the same number lands differently on different heights.`，necklace 卡片摘要变为 `Unfasten the chain, lay it flat, and measure the wearable length from clasp to closing ring, counting only the part of an extender you actually use.`，均未出现关键词堆砌。
- `dist/llms.txt`、`dist/llms-full.txt`：由 `lookupDiscovery()` 读取 `indexedPages` 生成，两条指南的 title/description 会同步更新。
- `dist/robots.txt`：生成逻辑未改，应逐字节不变。
- 两个工具页 HTML：`toolSeo.clothing` / `toolSeo.necklace` 与 `notes` 均未改，重写后内容应无实质差异。

---

## 8. 仓库现状说明（重要）

核验基准提交下，`dist/` 中的产物仍是本变更之前的版本，与源文件不一致，例如：

- `dist/guides/garment-length/index.html` 仍为 `<h1>How to measure garment length</h1>`，正文只有 Shoulder-to-hem / Waist-to-hem / Inseam vs. outseam 三节，无 FAQ、无 cm/in 换算、无不同身高落点。
- `dist/guides/necklace-length/index.html` 仍为 `<h1>How to measure a necklace</h1>` + 单段正文，无三步实测、无 16/18/20 落点、无 FAQ。
- `dist/index.html` 的指南卡片摘要仍是旧的首句。
- `dist/sitemap.xml` 仍是纯 `<loc>`，无任何 `<lastmod>`。

这是**构建尚未执行**的状态，不是源文件缺陷：上述产物的全部内容都由 `npm run build` 从 `build.mjs` + `seo-content.mjs` 重新生成。因此第 3–6 节的断言必须在运行时执行 `npm run build` 之后对生成产物复查，而不是对当前快照中的 `dist/` 复查。若运行时未执行构建就比对 `dist/`，上述四项都会误判为失败。

---

## 9. 复核清单（供运行时/评审逐条打勾）

1. `npm run build` 退出码为 0（不预清空 `dist/`）。
2. `dist/guides/garment-length/index.html`：`<title>` 与 `<h1>` 含 `How to measure garment length: shoulder-to-hem and waist-to-hem`；正文含 `How to measure garment length: shoulder-to-hem vs. waist-to-hem`、`Clothes length in centimetres and inches`、`Inseam and outseam`、`Where the same garment length lands on different heights`、三条 `<details>`，以及 `/` 与 `/clothing-length-visualizer/#dress-length-by-height` 两个 href。
3. `dist/guides/necklace-length/index.html`：`<title>` 与 `<h1>` 含 `Necklace length: how to measure a necklace`；正文含 `How to measure a necklace in three ways`（三步）、`Where 16, 18 and 20 inch necklaces fall` 表格（collarbone / across the chest / below the chest）、三条 `<details>`，以及 `/` 与 `/necklace-length-visualizer/#necklace-length-chart` 两个 href。
4. `dist/clothing-length-visualizer/index.html` 含 `href="/guides/garment-length/"`；`dist/necklace-length-visualizer/index.html` 含 `href="/guides/necklace-length/"`。
5. `dist/index.html` 含两张指南卡片与 `/clothing-length-visualizer/` 入口。
6. `dist/sitemap.xml` 中两个指南 URL 各带 `<lastmod>2026-12-06</lastmod>`，其余 17 条无 `<lastmod>`，`<url>` 总数 19。
7. changed-path scope 仅 `build.mjs`、`seo-content.mjs`、本文件；未触及 `pricing.mjs`、`policies.mjs`、`size-lookup/content.mjs`、`size-lookup/home.json`、`wrangler*.jsonc` 与 analytics 注入。
8. `dist/robots.txt` 未变化。
