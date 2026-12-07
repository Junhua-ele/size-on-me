# /guides/garment-length 单页验收边界核对

- 核对基准: 3f9a6e754398
- 范围: 仅源码。未运行构建，未运行 shipsite-check，未部署。不得把构建或发布当成已完成。
- 线上页面未抓取。下列「线上」条款按源码会生成的正文、title、H1 与 lastModified 判定，不是对已发布 URL 的检查。

## 实际改动文件

执行记录: 补丁 2 个文件、3 处编辑，提交 ff8aa0874c65，已集成到本基准。快照中没有 unified diff，因此路径是根据验收改动所在文件，以及实现时在原读取范围内扩展的 1 个写入路径推断的，不是逐行 diff 证明。

- seo-content.mjs — `garmentMeasuringGuide` 正文与 FAQ
- build.mjs — `/guides/garment-length/` 的 lastModified

已读且未见本页验收改动:

- size-lookup/content.mjs
- .github/workflows/shipsite-check.yml
- package.json（不在上述 2 文件补丁记录中）

pricing.mjs、支付配置和统计配置不在本次可读范围内。garment-length 相关字符串没有定价、支付或统计改动。

## 验收项

### 1. 线上 /guides/garment-length 正文内至少一条链接指向 /clothing-length-visualizer — PASS

`build.mjs` 在 `key==="clothing"` 时用 `garmentMeasuringGuide` 作为该路由 article 正文，不用通用 guide 段落。正文内有两处指向该路径的链接:

- 内长/外长段: `href="/clothing-length-visualizer/"`，文案为 clothing length visualizer，放在说明零售商起点必须与可视化工具起点一致的句子里。
- 文末: `href="/clothing-length-visualizer/#dress-length-by-height"`。

这是正文内链，不是导航或页脚。验收只要求至少一条，本项通过。

### 2. 线上 /guides/garment-length 的正文或 FAQ 中有 clothes length 的实用说明（不是关键词列表） — PASS

FAQ 问题: How do I measure clothes length, and how is it different from garment length?

答案说明: 把已有衣服平铺，从零售商 garment length 使用的同一起点（肩、腰头或内长）量到下摆，不要拉扯面料。clothes length 是一件合身衣物上的实测；garment length 是商品页上的数字；两者只有起点相同时才能比较。

这是测量步骤和术语区别，不是关键词列表。正文里的 Clothes length in centimetres and inches 是单位换算说明，不作为本项的唯一依据。

### 3. title 与 H1 仍以 garment length 为主词 — PASS

`guideData` 中 garment-length 的标题是 How to measure garment length: shoulder-to-hem and waist-to-hem。`page()` 用该字符串作 title，`read()` 用同一字符串作 h1。`lookupPages` 不覆盖 `/guides/garment-length/`。主词是 garment length，不是 clothes length。

### 4. 该路由 lastModified 更新为本次改动日期 — PASS

`build.mjs` 在 `key==="clothing"` 时把 lastModified 设为 2026-12-07。`page()` 会写入 `article:modified_time`，并让 sitemap 中该 URL 带上 lastmod。该日期与变更说明中的 2026-12-07 一致，且只赋给 clothing 指南路由。

限制: 没有父提交 diff，不能单独证明该值相对旧值发生了变化，只能确认当前源码如此设置。同一表达式里 necklace 为 2026-12-06；无 diff，不能判断该分支是否在本次被改动。这不构成本项失败。

### 5. 构建与检查通过，且未改动其他页面、定价、支付或统计配置 — FAIL

失败原因只有前半句: 构建与 shipsite-check 未在本次核对中运行，不能记为通过，也不能把部署当成已完成。

后半句没有发现失败证据，也不是本项失败的原因: 报告的补丁只有上面 2 个文件；定价页仍通过 `pricingPage` 生成；账户账单按钮和隐私页中的支付描述不在 garment-length 字符串里；已读的 size-lookup 与 workflow 没有本页验收改动。这不是「其他页面一定未改」的逐行 diff 证明。

预期的路由元数据: clothing 指南的 lastModified 会进入全站 sitemap 的该 URL lastmod。这是第 4 项要求的路由日期，不是其他页面正文改动。

## 总结

内容边界第 1 至 4 项通过。整项验收未通过，因为第 5 项的构建与检查尚未执行。
