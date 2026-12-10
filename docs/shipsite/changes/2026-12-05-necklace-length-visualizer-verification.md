# 2026-12-05 增长策划施工核对：necklace length visualizer 新页与首页工具事件

- 变更基准（deterministic diff review 使用的 base）: 74a96e9e00c60dd60401edb76dc66576109e1be0
- 快照基准（两条改动已集成）: b8f9deff85c76d1cfd9a3e13529d30024c8b175b
- 记录范围: strat-2026-12-05-fbf21bec（tool_ux，在首页 / 的工具上补记「工具被使用」与结果事件）与 strat-2026-12-05-64242b67（new_page，关键词 necklace length visualizer）
- 本文件只记录核对证据，不修改实现文件、dist/ 产物或任何配置。
- 本次只读源码与快照里的构建产物。npm run build 与 deterministic diff review 由运行时执行并记录；本文件不声称构建、检查、提交、部署或上线已经发生。
- 快照里的 dist/ 是改动前的产物（第 7 节），因此渲染级判据一律写成「构建后由运行时核对」，源码级结论单独标注。

## 0. 判定口径

| 记号 | 含义 |
| --- | --- |
| PASS（源码） | 生成该输出的源码表达式已逐字核对，构建会写出该结构 |
| 运行时判定 | 只有 npm run build 之后对 dist/ 检查才能确认；本文件只给判据 |
| 未核对 | 该内容不在本次快照提供的文件正文里，不做结论 |

## 1. 两条记录的执行日志

| 记录 | 分支/提交（执行日志） | 补丁规模（执行日志） |
| --- | --- | --- |
| strat-2026-12-05-fbf21bec | shipsite/task-42f088f1-476ca140-a2，提交 d750b8bace1e | 1 个文件、6 处编辑 |
| strat-2026-12-05-64242b67 | shipsite/task-42f088f1-4eadb3f6-a2，提交 0a73c1d1bdba | 2 个文件、3 处编辑 |

快照没有父提交的 unified diff。下面所有文件归属来自「验收文字实际所在的源码」与上面两条执行记录，不是逐行 diff 证明；逐行范围判定由运行时 against 74a96e9e00c60dd60401edb76dc66576109e1be0 的 diff review 给出。

## 2. (a) 首页 / 的工具事件与既有统计接线

### 2.1 已核对（源码，PASS）

- 统计只有一套既有入口：build.mjs 中 `const analyticsLoader='<script type="module" src="/site-analytics.js"></script>'`，由 `page()` 写入每个文档 head：`…+schema+siteVerification+analyticsLoader+'</head>'`。首页 `page("/",homeToolRouting.title,…,homeToolRouting.lastModified)` 走同一函数，构建后的 dist/index.html 会带这个 loader。
- measurement id 只从配置读：`const analyticsTags=JSON.parse(readFileSync(new URL("./lib/site-config.json",…))).analyticsTags??{}`；production 构建只在日志里列出 key 名，不写入 id。
- 分析脚本仍是既有 bundle：`bundle({entryPoints:["site-analytics.mjs"],outfile:"dist/site-analytics.js",…,define:{"process.env.NEXT_PUBLIC_BUILD_ENV":JSON.stringify(productionBuild?"production":"")}})`。
- 本次没有新增第三方脚本源、没有新增 measurement id、没有改 define、没有改 loader 字符串、没有改 `waffo-verify` 元标记表达式。

### 2.2 未核对：事件调用点本身

首页工具交互脚本是 dist/app.mjs（在可读 glob `dist/**` 内，但本次快照未提供其正文）；site-analytics.mjs 不在可读 glob。因此「工具被使用」「拿到结果」两类事件的字符串、参数与触发位置**无法在本次核对中逐字确认**。

执行日志显示该记录只改 1 个文件、6 处编辑，与「在工具动作/结果渲染处插入事件」的形状相符，但没有 diff，不能作为逐行证明。这里记为「运行时判定」，不记为通过，也不记为失败。

### 2.3 构建后由运行时核对的断言

```bash
npm run build

# 既有统计 loader 仍在首页，且首页没有新增外链脚本
 grep -o '<script type="module" src="/site-analytics.js"></script>' dist/index.html
grep -Eo 'src="https?://[^"]+"' dist/index.html    # 预期无匹配
grep -Eo "src='https?://[^']+'" dist/index.html    # 预期无匹配

# 工具事件：事件名由实现决定，只需确认调用了既有统计且未引入新 origin
grep -Eo '(plausible|dataLayer|gtag)[.(][^)]{0,120}' dist/app.mjs | sort -u
grep -Eo 'https?://[a-z0-9.-]+' dist/app.mjs | sort -u   # 预期不含新的第三方统计域名

# 首页六个工具动作仍在
grep -o 'data-action="\(paste\|manual\|demo\|swap\|share\|export\)"' dist/index.html | sort -u
```

判定标准：dist/index.html 只多出既有 `/site-analytics.js` 一个分析脚本；dist/app.mjs 中出现对既有统计的调用（Plausible/gtag/dataLayer 任一，且域名与 lib/site-config.json 一致）；没有新增 analytics 供应商或新 id。

## 3. (b) 新页 /necklace-length-visualizer/ 的正文与工具

### 3.1 生成点（源码，PASS）

- `dist/model.mjs` 的 `kinds.necklace.path` 为 `necklace-length-visualizer`，`link("necklace")` 得 `/necklace-length-visualizer/`。
- 工具页循环里：`const override=toolPageOverrides[key]`；`pageTitle=override?.title`，`pageH1=override?.h1`，`extra=override?override.extra:…`；`page(link(key),pageTitle,override?.description??…,studio(pageH1,intro,more+extra,k.title),key,true,override?.lastModified??"")`。
- 因此构建后写出 `dist/necklace-length-visualizer/index.html`（`<body data-tool="necklace">`），并输出 WebApplication JSON-LD（`tool` 非空且非 compare）。

### 3.2 title / H1 / description（源码，PASS）

来自 `seo-content.mjs` 的 `toolPageOverrides.necklace`：

- title: `Necklace Length Visualizer: 14 to 30 Inch Chart | Size on Me`（page() 追加 ` | ` + site）
- h1: `Necklace length visualizer: where a 14 to 30 inch chain falls`
- description: `Use the necklace length visualizer to place 14, 16, 18, 20, 24 and 30 inch chains on a neck and chest figure, with choker, princess, matinee and opera bands in cm.`

主词 necklace length visualizer 位于 title 与 H1 首位。这些字符串只含字母、数字、空格、冒号与逗号；非 lookup 页的 `<title>` 不做 escapeHtml，此处无 `&`、`<`、引号，安全。

### 3.3 可调长度工具与人体落点（源码，PASS；执行行为见第 8 节）

- 六个按钮由 `necklaceLengthOptions`（14/16/18/20/24/30 in）生成：`data-necklace-length`、`data-inch`、`data-cm`（35.6/40.6/45.7/50.8/61.0/76.2）、`data-drop`、`data-band`、`data-sits`、`aria-pressed`，按钮内 `<small>` 显示同一长度的厘米值。默认 18 in 为 `aria-pressed="true"`。
- 人体系 SVG：`id="necklace-figure-title"`／`necklace-figure-desc`，颈胸正面轮廓 + 三条虚线地标（collarbone / bust line / below the bust），链条曲线 `id="necklace-chain"` 与落点 `id="necklace-dot"`。
- 读数：`#necklace-readout`（`role="status"`、`aria-live="polite"`）默认写 18 in / 45.7 cm 与落点说明。
- 交互：段内内联脚本按 `data-drop` 重算 `#necklace-chain` 的 Q 路径与 `#necklace-dot` 的 cy，上限 156，并更新按钮 `aria-pressed`、配色与 readout 文本。
- 兜底：`<noscript>` 说明链条停在 18 in，表格与下方各段仍可用。

### 3.4 分段说明、身高与领口（源码，PASS）

| 段落 id | 内容要点 |
| --- | --- |
| `necklace-length-chart` | 表格（14/16/18/20/24/30 in + 36 in 与 cm、band 名、落点），并分小节写 choker 14–16 in、princess 17–19 in、matinee 20–24 in、opera 28–34 in、rope 36 in+ |
| `necklace-length-by-height` | 155/165/175 cm 三行，给出 neck base 到 bust line 的距离，以及 18/24/30 in 相对 bust line 的落点 |
| `necklace-length-and-neckline` | crew neck / V-neck / turtleneck 三种领口下 18 in 的落点与选择建议 |
| `how-to-measure-necklace-drop` | 五步量出想要的落点（穿同款上衣、绕颈、交叠到目标点、取下量整圈、吊坠高度另计）+ 用已有链复核 |
| `necklace-length-faq` | 8 条 `<details><summary>`，含 `What length is a choker?`、`Where does an 18 inch necklace fall?`、`How do I convert necklace length to cm?` 等真实问法 |
| `necklace-length-visualizer-links` | 见 3.5 |

另有 `necklaceFaqSchema` 输出 FAQPage JSON-LD，序列化后把 `<` 转义为 `\u003c`。

### 3.5 内链 hub / siblings / 回链（源码，PASS）

- hub: `/`（`necklaceLinks.hub`，文案为首页整体对比入口）。
- siblings: `/`、`/bag-size-visualizer/`、`/clothing-length-visualizer/`、`/jewelry-size-visualizer/`、`/size-charts/`。
- 相关页回链: `/guides/necklace-length/`、`/methodology/`、`/size-charts/#visual-references`、`/ai-try-on/`，以及 `/compare/#…` 的 16 vs 18 in 并排对比。
- 「Where to measure」区块由 `toolSeo.necklace.guide = ["necklace-length","How to measure a necklace"]` 生成 `<a href="/guides/necklace-length/">`。
- 全站页眉 `siteHeader(route)` 与页脚 `siteFooter()` 另有 `href="/"`。

### 3.6 转化路径与付费时刻（源码，PASS）

页面顺序为 hero(h1,intro) → studio（工具）→ Where to measure → 六个内容段 → 链接段 → 脚注。搜索落地即可操作长度工具，链接段的 hub 指回 `/` 继续做包袋/服装对比。

该页没有价格文案、没有升级按钮、没有 paywall、没有新增收费控件；WebApplication JSON-LD 里的 `offers:{price:0}` 是 `page()` 对所有 `tool` 非空且非 compare 页面既有的输出，不是本次新增的收费控件。

## 4. (c) sitemap 与 lastModified

- `toolPageOverrides.necklace.lastModified` 为 `2026-12-05`，经 `page(...,true,override?.lastModified??"")` 进入 `indexedPages.set(route,{title,description,lastModified})`。
- `page()` 在同一路由的 head 写入 `<meta property="article:modified_time" content="2026-12-05">`。
- sitemap 模板：`"  <url><loc>"+escapeHtml(origin+route)+"</loc>"+(entry.lastModified?"<lastmod>"+entry.lastModified+"</lastmod>":"")+"</url>"`，只给有日期的条目输出 `<lastmod>`。

构建后应由运行时确认：

- `<url><loc>https://sizechart2.com/necklace-length-visualizer/</loc><lastmod>2026-12-05</lastmod></url>` 存在，且 `lastmod` 与内容改动日期 2026-12-05 一致。
- 同一 URL 的页面 head 有 `<meta property="article:modified_time" content="2026-12-05">`。

预期同批出现、但属既有值的 lastmod，不应算作本次新增：`/` 为 2026-12-05（`homeToolRouting.lastModified`）、`/guides/necklace-length/` 为 2026-12-06、`/guides/garment-length/` 为 2026-12-08、`/handbag-size-visualizer/` 为 2026-12-05。

## 5. (d) 范围护栏：定价、支付、analytics 配置、其他页面

| 护栏 | 可读源码证据 | 判定 |
| --- | --- | --- |
| 定价 | `page('/pricing/', 'Pricing', 'Compare Free, Plus and Pro …', pricingPage)` 与 `(route==="/pricing/"?'<link rel="stylesheet" href="/pricing.css">':"")` 原样；新页调用不引用 pricingPage | PASS（源码） |
| 支付/账户 | `/account/` 页面的 `Manage subscription`、`/auth/logout`、`/account.mjs` 与隐私页 Waffo Pancake 段落原样 | PASS（源码） |
| analytics 配置 | `analyticsTags` 只读不写；`analyticsLoader` 字符串、`siteVerification` 的 waffo-verify 表达式、`bundle` 的 define 均原样 | PASS（源码） |
| 其他页面 | 新增 `page()` 调用数为 0：首页与项链工具页都在既有调用点内（首页走 `page("/",…)`，项链走 tool 循环 + `toolPageOverrides`）；`paths`、`categories`、`guideData`（3 条）、`lookupPages`、`/methodology/`、`/terms/`、`/acceptable-use/`、`/contact/`、`/ring-size-guide/print/`、`/jewelry-size-visualizer/`、`/size-charts/` 字面量未变 | PASS（源码） |
| 未读范围 | `pricing.mjs`、`policies.mjs`、`lib/site-config.json`、`worker/index.js`、支付/结账代码不在本快照可读内容里，无法逐字比对；两条执行记录合计 3 个文件改动，逐行归属由运行时 diff review 判定 | 运行时判定 |

说明：快照没有父提交 diff，上表是「当前源码字面量原样存在」的证据，不是逐行未改动的证明。

## 6. 构建后应由运行时核对的断言

```bash
npm run build

# 新页存在与主词

test -f dist/necklace-length-visualizer/index.html
grep -o '<title>[^<]*</title>' dist/necklace-length-visualizer/index.html
grep -o '<h1>[^<]*</h1>' dist/necklace-length-visualizer/index.html
grep -o '<meta property="article:modified_time" content="2026-12-05">' dist/necklace-length-visualizer/index.html

# 工具控件（6 个长度按钮 + 链条/落点 + 读数）
grep -o 'data-necklace-length="[0-9]*"' dist/necklace-length-visualizer/index.html | sort -u
grep -o 'id="necklace-\(chain\|dot\|readout\)"' dist/necklace-length-visualizer/index.html | sort -u

# 分段、身高、领口、量法、FAQ、内链
grep -o 'id="necklace-length-\(chart\|by-height\|and-neckline\|faq\|visualizer-links\)"' dist/necklace-length-visualizer/index.html | sort -u
grep -o 'id="how-to-measure-necklace-drop"' dist/necklace-length-visualizer/index.html
grep -c '<details><summary>' dist/necklace-length-visualizer/index.html          # 期望 8
grep -o '"@type":"FAQPage"' dist/necklace-length-visualizer/index.html
grep -o 'href="/guides/necklace-length/"\|href="/methodology/"\|href="/bag-size-visualizer/"\|href="/clothing-length-visualizer/"\|href="/jewelry-size-visualizer/"\|href="/size-charts/"' dist/necklace-length-visualizer/index.html | sort -u

# sitemap
grep 'necklace-length-visualizer' dist/sitemap.xml
grep -c '<lastmod>2026-12-05</lastmod>' dist/sitemap.xml
```

预期：title 与 H1 以 necklace length visualizer 开头；六个 length 按钮的 cm 与英寸成对；8 条 FAQ；FAQPage JSON-LD 存在；sitemap 中该路由带 `2026-12-05`。

## 7. 仓库现状：dist/ 是构建前产物

快照里的 dist/ 明显早于源文件，构建前比对会误判：

- `dist/index.html` 仍是 `Size charts and on-body previews`，没有 `/site-analytics.js` 脚本，也没有首页四段分流文案。
- `dist/necklace-length-visualizer/index.html` 仍是旧版：`<h1>Necklace Length Visualizer</h1>`，只有 `necklace-length-chart` 一段，没有六个长度按钮、身高/领口段与 FAQ。
- `dist/sitemap.xml` 里该路由存在但**没有任何 lastmod**，`/handbag-size-visualizer/` 也不在列表里。
- `dist/llms.txt` 里项链页摘要仍是旧 description。

这些都由 `npm run build` 从 build.mjs + seo-content.mjs 重新生成，不构成源码缺陷；构建前不得据此判失败，也不要 `rm -rf dist`（build.mjs 与 seo-content.mjs 从 `./dist/model.mjs`、`./dist/try-on-context.mjs` 导入）。构建会重写 dist/ 下已提交的产物（例如每页 head 多出既有 loader），这部分差异属生成产物，不是页面正文或配置改动。

## 8. 未核对项

1. 未运行 npm run build、未运行 shipsite-check、未做 diff review、未部署；本文件不声称这些已通过或已完成。
2. 首页「工具被使用」「拿到结果」事件的调用字符串在 dist/app.mjs 与 site-analytics.mjs 内，本次快照未提供这两份正文，因此第 2 节只给判据，不给结论。
3. 新页的长度切换是一段内联 `<script>`（写在 seo-content.mjs 的段落里）；它在生产 CSP 下能否执行取决于 `worker/index.js` 的 script-src，而该文件不在本次可读范围。这条只作为风险记录，不判失败。
4. 快照没有父提交 diff，第 5 节的「其他页面未改」是当前字面量原样存在的证据；逐行范围由运行时 deterministic diff review（base 74a96e9e00c60dd60401edb76dc66576109e1be0）给出。

## 9. 总结

- (b) 新页：源码级全部成立（路由、title/H1 主词、可调长度与人体落点、三问分段、身高/领口、量法、8 条 FAQ、hub/siblings/回链、无付费墙），渲染级待运行时构建后核对。
- (c) sitemap：源码级成立（该路由 `lastModified=2026-12-05` 会写入 `<lastmod>` 与 `article:modified_time`），渲染级待运行时核对；当前 dist/sitemap.xml 是构建前状态。
- (a) 首页事件：既有统计接线可确认未改、未新增第三方；事件调用点本身需运行时对 dist/app.mjs 与 dist/index.html 核对。
- (d) 范围：可读源码里定价、支付、analytics 配置与其他页面字面量原样；逐行范围由运行时 diff review 判定。
- 构建与检查未由本次核对执行，因此本文件不把它们记为通过。
