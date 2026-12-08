# /guides/garment-length 源码验收核对（2026-12-08）

- 核对基准: 01bd4461530ef7f6ccc611a6bc833cfb97a27211
- 执行记录: 补丁 2 个文件、3 处编辑，提交 57a0948063b2，已集成到该基准。
- 本次只读源码。未抓取线上 https://sizechart2.com/guides/garment-length/ ，未运行构建，未运行 shipsite-check，未部署。线上、构建和发布都不得记为已完成。
- 快照没有父提交的 unified diff。下面的文件名来自「2 个文件、3 处编辑」的执行记录，以及验收文字实际所在的源码，不是逐行 diff。3 处编辑的具体行没有在快照里列出，这里不编造。

## 实际改动文件

- seo-content.mjs — `garmentMeasuringGuide` 的正文、指向 `/clothing-length-visualizer/` 的内链，以及 FAQ
- build.mjs — `guideData` 里 garment-length 的标题（`page()` 用作 title，`read()` 用作 h1），以及 `key==="clothing"` 时 `lastModified` 为 2026-12-08

已读、且没有本页验收改动的文件:

- size-lookup/content.mjs
- .github/workflows/shipsite-check.yml
- package.json
- docs/shipsite/changes/garment-length-link-review.md（更早一次核对，仍写 lastModified 2026-12-07 和旧提交，不能当作本次结论）

定价（pricing.mjs）、支付和统计配置不在本次可读范围内，也不在上述 2 文件补丁记录里。可读源码里的 garment-length 字符串没有改定价、支付或统计。

## 验收项

### 1. 线上 /guides/garment-length 正文里至少有一条指向 /clothing-length-visualizer 的链接 — PASS（仅源码）

这不是对已发布 URL 的检查。`build.mjs` 在 `key==="clothing"` 时用 `garmentMeasuringGuide` 作为 `/guides/garment-length/` 的 article 正文，不用通用 guide 段落。该正文里有指向该路径的链接，其中肩到摆/腰到摆段这一条就满足验收:

- 肩到摆与腰到摆段: `href="/clothing-length-visualizer/"`，锚文本 clothing length visualizer，放在量完起点后预览下摆落点的句子里。
- 内长/外长段: 同一路径，说明必须选与零售商相同的起点。
- 文末: `href="/clothing-length-visualizer/#dress-length-by-height"`，以及 `href="/"` 回到首页。

这些是正文内链，不是页眉分类导航。页眉里 Clothing 也会链到该工具，但不作为本项依据。验收只要求至少一条，源码满足。

### 2. 线上该页正文或 FAQ 有 clothes length 的实用说明，不是关键词列表 — PASS（仅源码）

同样只按会生成的正文判定，未核对线上。

FAQ 问题: How do I measure clothes length, and how is it different from garment length?

答案说明: 把已有衣服平铺，从零售商 garment length 使用的同一起点（肩、腰头或内长）量到下摆，不要拉扯面料。clothes length 是一件合身衣物上的实测；garment length 是商品页上的数字；两者只有起点相同时才能比较。

这是测量方法和术语区别，不是关键词列表。正文标题 Clothes length in centimetres and inches 另有厘米/英寸换算（1 inch = 2.54 cm，110 cm 约 43.3 in），是实用换算，不作为本项的唯一依据。

### 3. 标题与 H1 仍以 garment length 为主词 — PASS

`guideData` 中 garment-length 的标题是 How to measure garment length: shoulder-to-hem and waist-to-hem。`page()` 把该字符串写入 title；`read()` 把同一字符串写入 h1。`lookupPages` 不覆盖 `/guides/garment-length/`。主词是 garment length，不是 clothes length。

### 4. 该路由 lastModified 为 2026-12-08 — PASS

`build.mjs` 在 `guideData.forEach` 里，`key==="clothing"` 时 `lastModified` 为 2026-12-08。garment-length 的 key 是 clothing，路由是 `/guides/garment-length/`。`page()` 会写入 `article:modified_time`，并把该日期交给 sitemap 的该 URL lastmod。

限制: 没有父提交 diff，不能单独证明该值相对旧值的 diff 行，只能确认当前源码是 2026-12-08。同一表达式里 necklace 为 2026-12-06；更早的核对记录里该值已是 2026-12-06，没有证据表明项链指南日期在本次被改掉。这不构成本项失败。

### 5. 不改定价、支付、统计配置和其他页面，构建与检查通过 — FAIL

失败原因只有后半句: 构建与 shipsite-check 未在本次核对中运行，不能记为通过，也不能把部署或线上更新当成已完成。

前半句没有发现失败证据，也不是本项失败的原因: 执行记录的补丁是 2 个文件；验收文字在 seo-content.mjs 的 `garmentMeasuringGuide` 和 build.mjs 的 clothing 指南分支。`garmentMeasuringGuide` 只在 `key==="clothing"` 时写入指南正文。定价页仍通过 `pricingPage` 生成；账户页的 Manage subscription 和隐私页里的支付描述不在 garment-length 字符串里；已读的 size-lookup、workflow、package.json 没有本页验收改动。pricing.mjs、支付配置和统计配置不在可读范围内，不能做逐行证明，但它们不在这 2 个文件的补丁记录中。

clothing 指南的 lastModified 会进入全站 sitemap 里该 URL 的 lastmod。这是第 4 项要求的路由日期，不是其他页面正文改动。

FAQ 条数: 源码有 5 条 details，覆盖怎么量衣长、厘米与英寸、同一衣长在不同身高上的落点，以及 clothes length 与 garment length 的区别。变更要求补 2 到 3 条，多出的问答不构成失败。

## 总结

源码边界第 1 至 4 项通过。第 5 项未通过，因为构建与检查尚未执行，且本次不得把它们记为已通过。线上页面未核对。
