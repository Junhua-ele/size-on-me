# 2026-12-05 增长策划验收：handbag size visualizer 新页与首页分流

- 核对基准: 536b90999e3ee148a6d9af62e1414d7f16bd25a0
- 记录范围: strat-2026-12-05-9dcbbbaf（新页 /handbag-size-visualizer/）与 strat-2026-12-05-a726c485（首页 / 分流重写）
- 本文件只记录核验证据，未修改实现文件、dist/ 产物或任何配置。
- 本次核对只读源码。npm run build 与 changed-path scope 检查由运行时执行并记录；本文件不声称构建、检查、提交或部署已经发生。
- 快照中的 dist/ 是改动前的旧产物：没有 dist/handbag-size-visualizer/index.html，dist/sitemap.xml 既没有该路由也没有任何 lastmod 子元素。因此渲染级判据一律按「构建后由运行时核对」列出期望字面量，本文件只在源码级判 PASS。

## 1. 判定口径

| 记号 | 含义 |
| --- | --- |
| PASS（源码） | 生成该页面的源码表达式已逐字核对，构建会输出该结构 |
| 运行时判定 | 只有 npm run build 之后对 dist/ 检查才能确认；本文件只给判据，不给结果 |
| FAIL | 源码级已确定不满足；本次没有这类项 |

## 2. 变更文件清单（推断，无逐行 diff）

快照没有父提交的 unified diff。按可读源码中验收文字所在位置，本次改动集中在三个文件：

| 文件 | 与本变更相关的内容 |
| --- | --- |
| seo-content.mjs | 新增 handbagSizeBands、handbagStrapDropTable、handbagMeasurementConversions、handbagVisualizerLinks、handbagVisualizerFaq、handbagSizeVisualizer、homeToolRouting |
| build.mjs | 新增 handbag 页的渲染片段与 page() 调用；首页改为按 homeToolRouting 与 size-lookup/home.json 的四段顺序渲染 |
| size-lookup/home.json | sectionOrder 四段顺序与 routingContent 四段文案 |

未涉及 pricing.mjs、支付/账户代码、analytics 注入与 lib/site-config.json。证据是第 6 节的原样保留表达式；逐行 diff 由运行时 changed-path scope 检查判定。

## 3. 使用的命令

| 命令 | 作用 | 执行方 |
| --- | --- | --- |
| npm run build（= node build.mjs） | 生成 dist/ 全部页面、sitemap、llms 文本 | 运行时 |
| changed-path scope 检查 | 判定改动只落在允许路径 | 运行时 |
| 第 7 节的 grep / test 断言 | 对构建产物核对第 4、5 节的渲染级判据 | 运行时或评审 |

构建前不要 rm -rf dist：build.mjs 与 seo-content.mjs 从 ./dist/model.mjs、./dist/try-on-context.mjs 导入，清空后构建会失败。

## 4. strat-2026-12-05-9dcbbbaf：新页 /handbag-size-visualizer/

| 验收点 | 判定 |
| --- | --- |
| 4.1 路由、title 与 H1 以 handbag size visualizer 为主词 | PASS（源码） |
| 4.2 首屏即工具，可输入包宽高与肩带长度并在可调人体参照上显示比例，A/B 并排 | PASS（源码）／绘制行为运行时判定 |
| 4.3 包型尺寸段（迷你/小/中/大/托特）说明落在身上哪里 | PASS（源码） |
| 4.4 crossbody strap drop 在不同身高与躯干上的落点 | PASS（源码） |
| 4.5 自量与他量（读商品页）方法与 cm/in 换算 | PASS（源码） |
| 4.6 FAQ 回答真实问法 | PASS（源码） |
| 4.7 内链 hub、siblings 指向 /，并回链站内相关页 | PASS（源码） |
| 4.8 sitemap 收录该路由，lastModified 为 2026-12-05 | PASS（源码）／渲染级运行时判定 |
| 4.9 转化路径与付费时刻（无付费墙、不新增收费控件） | PASS（源码） |

### 4.1 路由、title 与 H1 — PASS（源码）

- 生成点: page(handbagSizeVisualizer.path,handbagSizeVisualizer.title,handbagSizeVisualizer.description,handbagPageContent,"",true,handbagSizeVisualizer.lastModified);
- path 为 /handbag-size-visualizer/，写入 dist/handbag-size-visualizer/index.html。
- 构建后会输出 title 与 H1:
  - title: Handbag Size Visualizer: See a Bag on Your Body | Size on Me（page() 追加站点名）
  - h1: Handbag size visualizer: see a bag on your body（hero() 输出）
- description 也带主词: Use this handbag size visualizer to put bag width, height and crossbody strap drop on an adjustable body reference, and compare two bags side by side.
- 该页调用时 tool 为空字符串，因此输出 <body data-tool="">、不输出 WebApplication/Offer JSON-LD、不注入 try-on 入口。

### 4.2 首屏即工具、A/B 并排 — PASS（源码），绘制行为见第 8 节

- 正文顺序为 hero(h1,intro) + handbagTool + handbagSteps + handbagSizeSections + handbagFaqSection + handbagLinks + 脚注；除一行 H1 与引导句外，第一块内容就是 handbagTool。
- 输入字段（默认可直接看到结果）:
  - Bag A: bag-a-width 28、bag-a-height 20、bag-a-depth 10、bag-a-drop 53
  - Bag B: bag-b-width 22、bag-b-height 15、bag-b-depth 7、bag-b-drop 49
  - 人体参照: bag-body-height 165、bag-body-torso（Shoulder to hip）58、bag-carry（crossbody / shoulder）、bag-units（cm / in）
- 两个绘制容器 id="bag-visualizer-figure-a"、id="bag-visualizer-figure-b"，各自 figcaption 与 #bag-visualizer-summary（aria-live="polite"）。
- page() 在 route 等于 /handbag-size-visualizer/ 时追加 <script type="module" src="/bag-visualizer.mjs"></script>，构建同时 copyFileSync('bag-visualizer.mjs','dist/bag-visualizer.mjs')。
- 有 <noscript> 兜底：图形需要 JavaScript，下方表格、测量步骤与问答不需要。
- 限制: 绘制逻辑在 bag-visualizer.mjs，不在本次可读范围，本文件只核对输入、容器与脚本接线。

### 4.3 包型尺寸段 — PASS（源码）

- 段落 id 为 handbag-size-bands，标题 Mini, small, medium, large and tote: where each size band sits。
- 表格 caption 为 Handbag size bands and where each one sits on a 165 cm reference figure，五行为 Mini / Small / Medium / Large / Tote，列含典型宽×高（cm 与 in）、能装什么、在 165 cm 参照上落在哪里（腰、胯、前躯干宽度、手提或肩背位置）。

### 4.4 crossbody strap drop 落点 — PASS（源码）

- 段落 id 为 crossbody-strap-drop，正文给出同一个 50 cm drop 在 155 / 165 / 175 cm 上的差异，并说明躯干长度会再次移动这条线。
- 表格 caption 为 Crossbody strap drop that brings the top of the bag to the waist, hip or seat，三行身高 × 三列（腰 / 胯 / 臀）落点。
- FAQ 第 3、4 条把「drop 多长合适」与「同一 drop 为何在两人身上不同」答成可执行文字（含 37 cm 到腰、53 cm 到胯的 165 cm 例子）。

### 4.5 自量与他量与换算 — PASS（源码）

- 段落 id 为 handbag-measuring-how-to，标题 How to measure your own bag and strap drop, and how to read a listing。
- 有序六步: width / height / depth / strap drop / 可调肩带量两端 / total strap length 沿整条带量。
- listing 段落讲反向读商品页：顺序不固定、drop 与 total strap length 常不标注、90 cm 总长与 45 cm drop 可能是同一条带、cm 与 in 要先换算。
- 换算表 caption 为 Bag width and height in centimetres and inches（18–35 cm 对应 7.1–13.8 in）。

### 4.6 FAQ — PASS（源码）

- 段落 id 为 handbag-size-visualizer-faq，标题 Questions about handbag size and crossbody strap drop，共 8 条 <details>，问题经 escapeHtml 输出。
- 覆盖的真实问法: visualizer 能看出照片看不出什么、怎么用本页工具、crossbody strap drop 多长合适、同一 drop 的身高与躯干差异、包宽高 cm 与 in 换算、28 cm 的包在 165 cm 身上多大、drop 与 total strap length 的区别、能否并排比较两款。

### 4.7 内链 hub / siblings / 回链 — PASS（源码）

- 段落 id 为 handbag-size-visualizer-links，标题 Related visualizers and measuring guides。
- hub: /（handbagVisualizerLinks.hub）。
- siblings: /、/bag-size-visualizer/、/necklace-length-visualizer/、/jewelry-size-visualizer/、/clothing-length-visualizer/。
- 回链指南与方法页: /guides/strap-drop/、/guides/necklace-length/、/guides/garment-length/、/methodology/。
- 结尾 footnote 再链一次 / 与三个 sibling 工具页；全站页眉/页脚另有 href="/"。

### 4.8 sitemap 收录与 lastModified 2026-12-05 — PASS（源码），渲染级运行时判定

- 该页以 index=true、lastModified="2026-12-05" 调用 page()，indexedPages 记录 {title,description,lastModified}。
- sitemap 行模板为 "  <url><loc>"+escapeHtml(origin+route)+"</loc>"+(entry.lastModified?"<lastmod>"+entry.lastModified+"</lastmod>":"")+"</url>"，构建后该 URL 应为 <url><loc>https://sizechart2.com/handbag-size-visualizer/</loc><lastmod>2026-12-05</lastmod></url>。
- 该页 head 同时输出 <meta property="article:modified_time" content="2026-12-05">。
- 现状: 快照 dist/sitemap.xml 无该 URL、无 lastmod，属构建前产物，不能据此判失败。

### 4.9 转化路径与付费时刻 — PASS（源码）

- 路径: 搜索落地 → 首屏输入包宽高与肩带 → 图上比例与 A/B 对比 → 段落 footnote 与 links 段回链 /（首页整体对比入口）。
- 本页无价格、无升级按钮、无 paywall、无新增收费控件；tool 为空，因此不输出带 offers 的 JSON-LD。页面上唯一与价格相关的链接是全站页眉既有的 Pricing 导航，不是本页新增。

## 5. strat-2026-12-05-a726c485：首页 / 四段分流

| 验收点 | 判定 |
| --- | --- |
| 5.1 标题与正文自然带 bag size comparison on body 与三条工具页关键词 | PASS（源码） |
| 5.2 四段顺序 Tool first / Pick your question / Each question hands over / One measuring line | PASS（源码） |
| 5.3 每类问题只留一句测量说明，细节留在各自页面 | PASS（源码） |
| 5.4 现有工具与交互保留可用 | PASS（源码） |

### 5.1 关键词 — PASS（源码）

- title: Bag Size Comparison on Body: Bags, Necklaces and Clothing | Size on Me（homeToolRouting.title）。
- h1: Bag size comparison on body（homeToolRouting.h1）。
- description: Start a bag size comparison on body, then hand off to the handbag size visualizer, necklace length visualizer, clothing length visualizer or the size chart.
- 正文关键词来自 size-lookup/home.json 的 routingContent: bag size comparison on body、handbag size visualizer、necklace length visualizer、clothing length visualizer、international clothing size 均出现在 pick-your-question 与 handover 段的句子里。

### 5.2 四段顺序 — PASS（源码）

- homeContent.sectionOrder 为 ["tool-first","pick-your-question","handover","one-measuring-line"]。
- build.mjs 用该数组给 homeToolRouting.sections 排序（按 indexOf 排名，未列出的排末尾），再用 homeContent.routingContent 按 id 覆盖文案，输出四段 <section class="guides" id="…"><h2>…</h2>：
  1. tool-first → Tool first: paste specs or enter dimensions
  2. pick-your-question → Pick your question: bags / necklaces / garments
  3. handover → Each question hands over to its own tool page
  4. one-measuring-line → One measuring line per item, details stay on its own page
- 四段整体排在 studio()（hero、分类导航、工具工作区）之后，即工具仍在页面顶部，四段作为分流入口展开。

### 5.3 每类只留一句测量说明 — PASS（源码）

- one-measuring-line 只有三段测量句（Bag: 包体不含手柄 + strap drop 直下量；Necklace: 量实际佩戴的链长，含实际用到的延长链；Garment: 从卖家标注的起点 shoulder-to-hem 或 waist-to-hem 量到下摆）加一句收束说明细节在各自页面。
- tool-first、pick-your-question、handover 不再重复测量步骤，原先塞进首页的三段测量说明已下沉到 /guides/* 与各工具页。

### 5.4 现有工具与交互保留 — PASS（源码）

- 首页仍由 studio(homeToolRouting.h1, homeToolRouting.intro, …) 生成，工作区仍是同一个 workspace()：paste / manual / demo / swap / share / export 六个 data-action、#editor-body、#visuals、#three-stage、#body-adjustment、#profile-dialog、#share-dialog、<script type="module" src="/app.mjs"> 均在。
- 分类导航 categories 仍为 Bags /bag-size-visualizer/、Jewelry /jewelry-size-visualizer/、Clothing /clothing-length-visualizer/；paths 未改，因此 Bags 导航仍指向既有 A/B 工作区，新页由四段正文内的 handbag size visualizer 链接承接——这是保留现有工具的直接结果，不是遗漏。
- 首页 size-lookup-link（Convert clothing, shoe and ring sizes → /size-charts/）与 guides() 三张指南卡仍在。

## 6. 范围护栏：定价、支付、analytics、其他页面

| 护栏 | 当前源码证据 | 判定 |
| --- | --- | --- |
| 定价 | page('/pricing/', 'Pricing', 'Compare Free, Plus and Pro for size comparisons and AI photo try-on for bags, clothing and jewelry.', pricingPage); 与 page() 内 (route==="/pricing/"?'<link rel="stylesheet" href="/pricing.css">':"") 原样；新增的 handbag 分支不引用 pricingPage，也不传 /pricing/ 路由 | PASS（源码） |
| 支付 | 账户页 page('/account/',…) 的 Manage subscription、/auth/logout、/account.mjs，以及隐私页 Waffo Pancake 托管结账与卡信息由 Waffo 处理的段落均原样；本次未新增支付或计费控件，新页不调用任何支付模块 | PASS（源码） |
| analytics 配置 | const analyticsLoader='<script type="module" src="/site-analytics.js"></script>';、page() 中的 …+schema+siteVerification+analyticsLoader+'</head>'、siteVerification 的 waffo-verify 表达式、以及 bundle({entryPoints:["site-analytics.mjs"],…,define:{…NEXT_PUBLIC_BUILD_ENV…}}) 全部原样；lib/site-config.json 不在变更清单内，也没有被新代码读取 | PASS（源码） |
| 其他页面 | 新增 page() 调用只有 handbag 一个；paths（bags/jewelry/clothing 三项）、categories、guideData（3 条）、lookupPages 未改；tool 循环、guide 循环与 /pricing/、/account/、/compare/、/jewelry-size-visualizer/、/size-charts/、/size-charts/about/、/profile/、/methodology/、/privacy/、/terms/、/acceptable-use/、/contact/、/ring-size-guide/print/、/ai-try-on/ 的调用与字面量未改；首页是本次目标页，改动限于第 5 节 | PASS（源码） |
| 新增收费控件 | 新页无价格、无升级按钮、无 paywall、无 offers JSON-LD；页面内唯一价格链接是全站页眉既有的 Pricing 导航 | PASS（源码） |

说明: 快照没有父提交 diff，上表是「当前源码字面量原样存在」的证据，不是逐行未改动的证明；改动范围最终由运行时 changed-path scope 检查判定。

## 7. 构建后应由运行时核对的断言

```bash
npm run build

# 新页存在，title / H1 以 handbag size visualizer 为主词
test -f dist/handbag-size-visualizer/index.html
grep -o '<title>[^<]*</title>' dist/handbag-size-visualizer/index.html
grep -o '<h1>[^<]*</h1>' dist/handbag-size-visualizer/index.html
grep -o '<meta property="article:modified_time" content="2026-12-05">' dist/handbag-size-visualizer/index.html

# 首屏工具、A/B 输入与绘制容器
grep -o 'id="bag-[ab]-\(width\|height\|depth\|drop\)"' dist/handbag-size-visualizer/index.html | wc -l   # 期望 8
grep -o 'id="bag-body-\(height\|torso\)"' dist/handbag-size-visualizer/index.html | wc -l            # 期望 2
grep -o 'id="bag-visualizer-figure-[ab]"' dist/handbag-size-visualizer/index.html
grep -o '<script type="module" src="/bag-visualizer.mjs"></script>' dist/handbag-size-visualizer/index.html

# 尺寸段、肩带落点、换算、FAQ 与内链
grep -o 'Handbag size bands and where each one sits on a 165 cm reference figure' dist/handbag-size-visualizer/index.html
grep -o 'Crossbody strap drop that brings the top of the bag to the waist, hip or seat' dist/handbag-size-visualizer/index.html
grep -o 'Bag width and height in centimetres and inches' dist/handbag-size-visualizer/index.html
grep -c '<details><summary>' dist/handbag-size-visualizer/index.html                                          # 期望 8
grep -o 'href="/bag-size-visualizer/"\|href="/necklace-length-visualizer/"\|href="/jewelry-size-visualizer/"\|href="/clothing-length-visualizer/"\|href="/guides/strap-drop/"\|href="/guides/garment-length/"\|href="/methodology/"' dist/handbag-size-visualizer/index.html | sort -u

# 首页四段顺序与关键词
grep -o '<section class="guides" id="[a-z-]*"><h2>[^<]*</h2>' dist/index.html
grep -o '<h1>[^<]*</h1>' dist/index.html
grep -o 'bag size comparison on body' dist/index.html
grep -o 'handbag size visualizer\|necklace length visualizer\|clothing length visualizer\|international clothing size' dist/index.html | sort -u

# sitemap
grep 'handbag-size-visualizer' dist/sitemap.xml
grep -c '<url>' dist/sitemap.xml                              # 期望 20（19 + 新页）
grep -o '<lastmod>[0-9-]*</lastmod>' dist/sitemap.xml         # 期望 2026-12-05 两条（/ 与新页）、2026-12-06、2026-12-08
```

## 8. 未核对项与风险

1. bag-visualizer.mjs 不在本次可读范围，也不在快照匹配清单里。输入框、绘制容器、figcaption、aria-live 摘要与脚本标签已核对，但「输入即按比例绘制、改身高或单位后重绘」的行为本文件无法核对；需要在构建后做浏览器层确认，或作为后续任务的核对项。
2. 快照没有父提交 diff：第 6 节是当前源码字面量原样存在的证据，不是逐行未改动的证明；改动范围由运行时 changed-path scope 检查判定。
3. 快照 dist/ 是构建前产物：在构建前比对 dist/ 会把新页、首页四段与 sitemap lastmod 全部误判为失败，必须先 npm run build。
4. 构建前置：build.mjs 与 seo-content.mjs 从 ./dist/model.mjs、./dist/try-on-context.mjs 导入，copyFileSync('bag-visualizer.mjs','dist/bag-visualizer.mjs') 需要仓库根存在该文件；清空 dist/ 后再构建会失败。
5. 预期随动但非新页面：构建后首页 URL 也会带 <lastmod>2026-12-05</lastmod>（首页本身就是本次目标页），/guides/necklace-length/ 与 /guides/garment-length/ 保留 2026-12-06 与 2026-12-08；dist/llms.txt 与 dist/llms-full.txt 中这两条指南的 title/description 会随 indexedPages 更新。/clothing-length-visualizer/ 等工具页仍不带 lastmod（tool 循环不传该参数），与本次验收无关。
6. size-lookup/home.json 若缺某个 routingContent id，会回落到 homeToolRouting.sections 的内置文案，四段顺序仍由 sectionOrder 决定，因此默认值也有兜底。

## 9. 总结

- strat-2026-12-05-9dcbbbaf: 第 4 节 9 项源码级全部 PASS（路由与 title/H1、首屏工具与 A/B、尺寸段、肩带落点、自量与换算、FAQ、内链、sitemap lastModified、转化路径与无付费墙）；唯一不能只看源码的是 bag-visualizer.mjs 的绘制行为。
- strat-2026-12-05-a726c485: 第 5 节 4 项源码级全部 PASS（关键词、四段顺序、每类一句测量说明、现有工具保留）。
- 范围护栏: 定价、支付、analytics 注入与 waffo-verify、其他页面在可读源码中均原样保留；逐行 diff 由运行时 scope 检查判定。
- 构建: 由运行时执行 npm run build 并记录；本文件不声称构建已通过，也不声称已部署上线。源码级未发现需要退回实现任务的问题。
