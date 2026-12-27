# 命令手册 — 运行 / 构建 / 测试 / 部署 / 工具

> AGENTS.md 的按主题子文件（主文件「任务 → 必读」路由表经相对链接引用）。主文件只留高频命令，本文件是命令全量事实源：环境、端口、dev 缓存自愈、e2e 命令、研究线入口、converter、部署与门禁。e2e 分层归属与用例范围见 [testing.md](testing.md)。

## 环境与安装

```bash
pnpm install   # 版本口径与禁用依赖清单见 tech-stack.md（唯一事实源）
```

## 本地开发

```bash
pnpm dev       # → http://localhost:6188/
```

端口 6188 为冷门固定端口，`strictPort`：被占用时明确报错而非静默换端口；先探测 6188 复用已有实例，无实例才新起。**禁止改回 Vite 默认 5173**（见 ADR 0014）。

## dev 缓存自愈（rolldown-vite 8 Windows 坑位）

- **症状**：改 CSS/TS 后 dev 永远返回旧内容（事件被软失效吸收，transform 缓存无 mtime 兜底），重启才恢复。
- **用法**：仅当「文件已最新但 dev 响应旧」时执行 `node tools/refresh-vite-cache.mjs <文件/目录...>`。
- **纪律**：先诊断（`curl` 对比 dev 响应与磁盘特征串）→ 自愈 → 才允许重启；**禁止引入自动改源文件的失效方案**（已因并发写入破坏源文件废弃）。
- **根因**：rolldown-vite 8 事件软失效吸收；`usePolling` 已配置但不根除。

## 构建与预览

```bash
pnpm build     # 构建守卫 → vue-tsc -b → vite build → AI 端点生成 + 守卫
pnpm preview   # 预览构建产物
```

`pnpm build` 前置 `tools/check-guards.mjs`（分层、样式、资源和多语言守卫，由脚本统一登记）；末步 `tools/gen-ai-endpoints.mjs` + `tools/check-ai-endpoints.mjs`（生成 `dist/prerender/**` 快照与 `dist/sitemap.xml`；逐份断言 title / canonical / 内链 / 中文字符数 / h1 / JSON-LD / 游戏标记 / 未展开参数占位符 `#\d+\[…\]` / **无未解析文本令牌 `$t:…`** / **无原始词典键名**（缺键时 vue-i18n 会把键名本身写进页面）/ **社交卡片**（`og:image` 同源 + `twitter:card` + `og:locale` 与 `<html lang>` 一致）/ **JSON-LD `inLanguage` 与 `<html lang>` 同源** / **数据条目页必须是 `WebPage` + `mainEntity`（不用 `Article`）**，并断言覆盖率。契约见 [ai-discoverability.md](ai-discoverability.md)）。两者可单独运行，但生成器必须在 `vite build` 之后（模板取自 `dist/index.html`）。

图片加载收口守卫生效方式：`node tools/check-image-loading.mjs` 默认 report-only（打印命中不退出），`--strict` 命中即退出 1；`check-guards.mjs` 以 `--strict` 调用，故 `pnpm build` 阶段任何 `<img src>` / 模板串 `data-cdn-src` / 裸 `background-image: url()` / 内联 `@error` 改 src / `new Image()` 都会让构建失败。统一入口 `src/lib/image.ts` + `src/app/components/CdnImage.vue`，豁免清单见守卫脚本内 `EXEMPT`（image 模块自身 / CdnImage / services/cdn 底层回退 / 测试）。

多语言相关三守卫可单独运行（契约见 [ADR 0052](../adr/0052-多语言站点架构-路径前缀与语言包.md)）：

```bash
node tools/check-languages.mjs     # converter languages.json ↔ 前端 locales.ts 逐项比对 + 上游语言交叉校验 + 禁止无参 toLocaleString()（数字格式化须按站点语言）+ 非 RouterLink 内链必须经 activeHref（否则非缺省语言跳回缺省语言）
node tools/check-i18n-packs.mjs    # 语言包覆盖：结构层令牌 ↔ 各语言语言包（含缺包与缺键；非中文包不得残留中文「开拓者」= 占位符漏按语言展开；skill_animations.index 的借值须与 characters 分组一致；非汉字语言包含汉字条目数按 tools/i18n-han-baseline.json 只降不升，`--write-baseline` 重写基线）
node tools/check-i18n-messages.mjs # UI 词典：13 语言键集对齐 / 空值 / 漏译（非中日韩语言不得含汉字）/ 代码 t() 键拼写 / 值里的花括号只能是 {占位符} / 模板拼接键的数据取值域兜底（itemType、prop、skillType、monster.rank、endgame.status、propGroup）
node tools/check-ui-chinese.mjs   # 界面中文：代码里不得写死面向用户的中文（品牌名 / 母语自称 / 诊断日志 / 内部校验文本 / 中文解析表经白名单放行）
```

`check-languages.mjs` 校验两侧语言代码 / culture / 母语名 / URL 前缀一致、`src/` 内无无参 `toLocaleString()`（否则数字按浏览器语言分组）、非 `RouterLink` 内链均经 `activeHref()`，并在 vendor 在场时交叉校验上游 `AllowedTextLanguage.json` 与各语言 TextMap 分片存在性（上游新增语言即失败，强制走一次「要不要支持」的决策）。`check-i18n-packs.mjs` 校验「结构层出现过的令牌 = 必须被语言包覆盖的键」——**与令牌来源无关**，兜住从已令牌化产物派生（`endgame_catalog`）这类透传场景；结构层未令牌化时该守卫恒过。`check-i18n-messages.mjs` 把「漏译」从界面可见缺陷变成构建前失败：源语言是 `cn`，其余语言缺键一律红灯（运行期只会静默回退成中文）。

UI 词典里的**官方术语**（全部 / 命途 / 弱点 / 玩法名…）不要手翻，用 `tools/fill-ui-messages.py` 从官方文本表回填（值 = 官方译文，13 语言一次到位；站点自造标签写在该脚本的 `AUTHORED` 表里）：

```bash
python tools/fill-ui-messages.py           # 回填/更新词典（保留其它键、按键排序）
python tools/fill-ui-messages.py --check   # 只检查：官方译文是否与词典现值一致（漂移即非零退出）
```

同形多义必须人工指定义项（`OVERRIDE_HASH`）：如「命途」既有剧情义 `Fate` 又有界面义 `Path`，自动取键会取错义项。该脚本需要 vendor 文本表，故不进 `pnpm build` 的守卫链（CI 构建不带 vendor）。

## 字体与分享图（生成物 · 手动执行，**不进 `pnpm build`**）

字体与 `public/og.png` 都是**入库的构建产物**：构建只复制它们，不生成它们（生成要联网 / 要浏览器）。

```bash
node tools/fetch-fonts.mjs    # 自托管字体：抓 Google 的 unicode-range 分片 woff2 → public/fonts/ + src/styles/fonts.css（可重复执行，已存在的分片不重下）
node tools/gen-og-image.mjs   # 社交分享图：无头浏览器渲染品牌卡 → public/og.png（1200×630）
python tools/ingest-icons.py --from-refs [--scope site|excel] [--dry-run] [--sheet temp/sheet.jpg]
                              # 【推荐】按引用集补缺（ADR 0070）：只转「数据引用了、但导出目录没有」的文件
                              #   默认 scope=site（public/data/**）；--scope excel 放宽到解包 ExcelOutput 全量
                              #   --verify 只做覆盖度核对，不转码；--dry-run 只打印清单
python tools/ingest-icons.py --category <分类> [--crop-alpha 4:5] [--jobs 10] [--sheet temp/sheet.jpg]
                              # 旧行为：按分类全量转码。口径 = ADR 0057（读解包 PNG → icons/<分类>/*.webp）
                              # --sheet 同批产出深底大字联系表（人眼核对，ADR 0057 决策 5）；--sheet-only 按已入库目录重建
                              # 映射真源 = config/sprite-map.json（新增分类改这里，不要硬编码）；不再需要手动指定 --src
node tools/check-icon-coverage.mjs [--strict] [--scope excel] [--write-baseline]
                              # 图标覆盖度门禁（ADR 0070，已进 check-guards 第 9 个守卫）
                              # 报「当前缺口 / 有源可补 / 上游也无源 / cdnBacked / 基线内已知 / 新增 / 已消失」；--strict 有新增缺口即退出 1
                              # 补完图后跑 --write-baseline 刷新 config/icon-coverage-baseline.json（仅 site 基线；--scope excel 是诊断视图，勿覆盖 site 基线）
```

`fetch-fonts.mjs` 的存在理由：`index.html` 不再引 `fonts.googleapis.com` —— 那条跨域样式表既**渲染阻塞**
（FCP/LCP 要等它回来），又在中国大陆**不可达**（要等连接超时才继续渲染），而本站主受众正在大陆。
改 `src/styles/tokens.css` 的字体栈（`--font-body` / `--font-hud`）后必须同步脚本里的 `FAMILIES` 并重跑，
否则新字重静默回退系统字体——浏览器不报错，只有排版变了。

`gen-og-image.mjs` 的色值与字体全部取自 `tokens.css` + `fonts.css`（脚本自己起本地静态服务喂给浏览器），
**不在脚本里写颜色字面量**；主题改色或换字体后需重跑，否则分享图静默过期。版式依据外部技能
`guizang-social-card-skill` 的 **Editorial Magazine × E-ink**（暗底结构）+ **M01 封面 recipe 的宽幅适配**
（标题占左安全区、右半给系统视觉＝真 ledger）。它同时把可校验的中间产物写进 `temp/og-card/`
（HTML + 复制来的 token/字体），因此可以借该技能自带的量化校验器量一遍：

```bash
node <skill>/validate-social-deck.mjs temp/og-card --style=editorial   # R1 溢出 / R4 最小字号 / R8 边界 / R9 标题间距
```

**联网**：显示字（Noto Serif SC）站点不使用，故不进 `public/fonts`，而是在生成期按 `text=` 抓恰好覆盖本卡
字符的极小子集（几 KB，缓存在 `node_modules/.cache/og-card/`）。断网会**显式失败**，不会静默回退成系统字体。

## 测试

```bash
pnpm test                                            # 全部测试（Vitest）
pnpm vitest run src/services/__tests__/api.test.ts   # 单个测试文件
pnpm test:watch                                      # 监听模式
```

e2e（Playwright，webServer 自动起 dev server 并复用已有 6188 实例）：

```bash
pnpm test:e2e          # 本机层：常规全集（`@visual-detail` / `@i18n-detail` 需 E2E_DETAIL=1 才收集）
pnpm test:e2e:guards   # CI 快层：不变量 + 外壳契约 + a11y（guards + shell + accessibility，不受 UI 迭代影响，永远可跑）
pnpm test:e2e:layout   # 布局契约层：全部 layout-*（CI 里按 6 分片跑；本地即全量单进程）
pnpm test:e2e:ci       # 上面两层合集（本地一次跑完 CI 的 PR + 夜间层；不含 @visual-detail 等慢档标签，收窄登记见 testing.md）
pnpm test:e2e:affected # 受影响用例层：按 git diff 推导并直接执行（= node tools/e2e-affected.mjs --run）
pnpm test:e2e:full     # 手动 full 档：13 语言 × 三档长文案（= tools/e2e-full.mjs，内部注入 SMOKE_SCOPE=all + I18N_OVERFLOW_ALL=1，与 ci.yml 的 i18n-full job 同集）

# build 产物档（推荐用于整层/全量：同 150 条 layout 实测 717.7s → 179.4s，见 testing.md）
pnpm test:e2e:prod                                      # vite build → vite preview(6189) → playwright（默认 --project=chromium）
pnpm test:e2e:prod:layout                               # 同上，跑全部 layout-*
node tools/e2e-prod.mjs --skip-build e2e/layout-nav.spec.ts --grep "设置入口"   # 复用已构建的 dist，只跑命中用例
```

**直接调用 playwright 时必须显式传选择器**：只跑改动实际影响的用例（`--grep 首页` 等）或整个文件，不跑全量。像素基线已于 2026-11-23 删除，`--update-snapshots` 不再有消费方。

`playwright.config.ts` 保持 `fullyParallel: false`（**文件内**串行）——全局并行实测过但不采纳：本地 4 worker 全量墙钟比串行快约两成，代价是 3 次全量里出现 1 次并发竞态 flake（同一用例串行复跑 2/2 与单独复跑 3/3 均绿，属并发下 dev server 争用而非代码缺陷）。**禁止为提速放宽断言、加 `--retries` 或改配置掩盖 flake**。

**2026-10 复测的是另一个配置**——`fullyParallel: true` + `workers: 2`（并发页面数与现状**相同**，只把调度粒度从文件降到用例）：CI 层 206 用例 A/B 实测 **341s → 312s（约 8%）**，且提速那一 arm 跑在更热的缓存上（顺序对 `fullyParallel` 有利）。增益不足以承担改配置的 flake 面，故**仍维持 `false`**；要提速走拆分文件那条路（见下条），**不要**再拿这条做「反正并发数没变」的翻案——翻案需要换序复跑的稳定增益，而不是单次 A/B。

**但「不采纳全局并行」≠「接受单文件串行」**：`fullyParallel: false` 并不禁止**文件级**并行（Playwright 始终按文件分派 worker）。layout 曾是单个 74 用例 / 469s 的大文件，等于把全量调度压成一个串行单元——实测墙钟 327s。按 `describe` 边界拆成 `e2e/layout-*.spec.ts` 后墙钟大幅下降，**但这纪律会随用例增长复发**：2026-10 实测全量 180 用例 / 361.6s，`layout-character.spec.ts` 又长回 39 用例单文件、firefox 项目只跑它、它又排在项目数组末尾 ⇒ 末段 168s（占墙钟 46%）只有 1 个 worker 在跑。故再拆成七个 `layout-character-*.spec.ts`，并把 firefox project 提到项目最前（Playwright 按项目顺序分派，最长单元先起跑）；`layout-endgame.spec.ts` 同样长回 22 用例 / 251s（占 layout 层三分之一、且是 `--shard` 切不开的单个调度单元），已按目录页 / 层级看板再拆成两个文件。**要提速就走这条路：减用例数、按域拆文件、最长的 project 放最前——禁止提高并发度**（唯一例外是先把 flake 根因修掉，见下条）。

**并发提不动 dev server，但提得动 build 产物**：dev server 是单 Node 进程，2 worker 并发时互相争用——实测同一文件（`layout-locales-sweep`，13 条）dev 上 2 worker **173.8s**、1 worker **149.1s**（并行反而更慢）；同一批用例换 `vite preview` 读 `dist/` 后 2 worker **49.1s**。所以「提速」的第一选择是换服务器（`pnpm test:e2e:prod`，整层实测 717.7s → 179.4s），**不是**调 `workers`；上面「禁止提高并发度」的结论只在 dev 档成立，build 档不存在这条限制，但也**不必**调 `workers`——2 worker 已能跑满。


**环境层性能取证＝可重复命令，不是当次会话的探针**：`node tools/check-ambient-perf.mjs [--url=…] [--json]`（须先起可访问实例，默认 `http://localhost:6188/`）。判据（A3.3 目标线，见 [UI质量验收标准.md](../audit/UI质量验收标准.md)）：滚动长任务最差单次 ≤50ms、掉帧率 <1%，且把 `--nk-ambient-image` 整层摘掉重跑同一路径后**中位帧时长差 ≤0.5ms、掉帧率差 ≤0.5%**——环境层是唯一常驻全站、且用 `background-attachment: fixed` 的合成层，它一旦变贵会让每页都掉帧而**不报任何错**，所以这条必须机器判。两条实现约束：掉帧阈值取**中位帧时长 × 1.5**（≈漏一次 vsync），写成固定 16.7ms 会把一半正常帧判成掉帧；chromium 只能从 `@playwright/test` re-export 取（本仓没有裸 `playwright` 包，`import 'playwright'` 会 MODULE_NOT_FOUND）。退出码 `0` 全绿 / `1` 有超线项 / `2` 环境不可用（连不上实例或无 Chromium）——`2` 不是失败，别当产物缺陷排查。

## 漂移与影响面工具（report-only，默认不阻塞）

七个漂移检查器都**默认不阻塞**（退出码 `0`）：只打印漂移清单，**加 `--strict` 才在命中时退出 1**；`e2e-affected.mjs` 只推导并打印可执行命令，`--run` 才真正执行。它们**刻意不接入 `pnpm build` 与 CI**——迭代期漂移必然存在，硬门禁只会逼出「为过闸改文档」的反向浪费。注意区分：`tools/check-doc-links.mjs`（断链 / 误删引用即非零退出）与 `tools/check-image-loading.mjs`（图片加载收口，已进构建守卫链，见上节）是硬门禁，不属本组。

**唯一例外是 `check-e2e-viewport-tags.mjs --strict`（已进 CI `static` job）**：它判的不是漂移而是「标签与 `grepInvert` 是否成对」，缺任一半都让桌面契约被 Pixel 7 重跑；而 push 档不跑 layout，这类错只能在夜间慢档显形（实测连红两个 schedule run）。它是纯文本扫描、秒级，放进 push 反馈环不增加抖动面。

```bash
node tools/check-adr-index.mjs          # ADR 索引 ↔ 正文双向一致（编号 / 标题 / Status / 互指修订）
node tools/check-e2e-literals.mjs       # e2e 裸 px 字面量扫描 + 计数基线
node tools/check-e2e-viewport-tags.mjs  # 自钉视口的 e2e 用例必须声明 @viewport-pinned
node tools/check-doc-drift.mjs          # living docs 提到的类名 / 路径 vs 代码现状
node tools/check-css-dup-selectors.mjs  # 同上下文同属性重叠的选择器（后写静默覆盖 / 重复实现）
node tools/doc-audit.mjs                # 文档结构化审核：体量红线 / 路由登记 / 概论禁词 / 版本号禁入与一致性 / ADR 否决项 / memory 分片
node tools/check-field-map.mjs          # 转换器字段映射结构守卫：单行超长 / H2 重复 / 每节契约行 / 索引表与小节 token 一致
node tools/e2e-affected.mjs             # 按 git diff 推导受影响路由 → 用例（可 --run 直接执行）
```

- **退出码**：`0` = 报告完成（含无 `--strict` 时的命中）；`1` = 漂移检查器带 `--strict` 且有命中。
- `doc-audit.mjs`：九条可断言检查——① 体量红线（估 token >5 万必须「总索引+分片」）② `docs/agents/*` 必须在 AGENTS.md 路由表登记 ③ living docs 禁 AI 汇报腔（「当然，这是 / 以下是为 / 本文将介绍」）④ 禁会过期的断言（「已修复 / 已全部完成」）⑤ **版本号禁入叙述性文档**（README / AGENTS / `docs/agents/` 只写选型名），外加 `tech-stack.md` 的 `<!--ver:包名-->` 标记与 `package.json` / `requirements.txt` / CI 工作流 / spine constants **逐字比对** ⑥ ADR 必须有**结构化**的「替代方案 / 否决」落点（标题或加粗字段；只有行文暗示则报「疑似缺失待复核」）⑦ memory 域索引（每份域文件须在 README 登记、索引无断链、禁止回流出按月/时序命名）⑧ `DATA_CATALOG.md` 引用的分片存在 ⑨ 文档不得把 `temp/` 当引用目标（该目录不入库、随时清空 ⇒ 引用必然烂掉）。**运行时打印覆盖面与豁免数**（哪些文档受写法规则管辖、哪些是历史档案豁免），避免「命中 0」被误读为全覆盖。判据出处：conventions.md「文档体量 / 文档写法」+ AGENTS.md 强制规则。受管范围与跳过名单的唯一来源是 `tools/doc-scope.mjs`（本文件与 `check-doc-links.mjs` 共用，禁止再各写一份）。
- `check-field-map.mjs`：只查 `docs/data/转换器字段映射.md` 一份文件的四条结构不变量——① 任一物理行 >400 字符即报（长行必须拆成父/子 bullet）② `## ` 标题按模块 token 不得重复 ③ 每个 H2 之后前 2 个非空行内必须有 `> 产物：… ｜ 源：…` 契约行（后半段可省）④ 文首模块索引表的 token 集合与 H2 token 集合**完全一致**（多 / 少都报；token 取 `## ` 后至第一个空格或 `—` 前的连续非空格串）。四条都是「目标 0」判据，故 `--strict` 下任一命中即退出 1；默认 report-only，**刻意不进 `pnpm build` 与 CI**（理由同本节其它工具）。
- `check-e2e-literals.mjs`：`--baseline <json>` 改计数基线；基线文件缺失时以「当前计数」为基线并提示生成，不报失败；`--write-baseline` 落盘新基线。只统计**断言调用里的** px（注释 / 用例标题 / `setViewportSize` 不计）。行内豁免 `// e2e-literal-ok: 理由`（不可漂移的契约值，如顶栏高度 / 断点）。
- `check-e2e-viewport-tags.mjs`：两条判据——① `--strict` 时「用例体调用 `page.setViewportSize` 但签名未声明 `@viewport-pinned`」即退出 1（行内豁免 `// e2e-viewport-ok: 理由`，缺理由不豁免）；② `playwright.config.ts` 的 `mobile-chromium` 必须在该 project 块内出现 `@viewport-pinned` 的 `grepInvert`（含 `mobile-chromium` project 本身缺失也算命中）。**不是风格洁癖**：漏标或删掉 `grepInvert` 都让 `mobile-chromium` 用 Pixel 7 的触摸仿真重跑本已钉死视口的桌面契约，实测把 CI 拖成 30s 超时 × 3 次重试、或让 5 条桌面契约在夜间慢档连红（见 [testing.md](../memory/testing.md) 的 `@viewport-pinned` 条）。
- `check-doc-drift.mjs`：**只扫 living docs**（`docs/agents/` 与 `CONTEXT.md`）；`docs/memory/` 是历史档案，必须排除，否则全是假阳性。句中带「已退场 / 已移除 / 不复用 / 历史 …」等标记的条目降级为「历史提及」，不计入 `--strict`；某一行确属历史说明时补行内 `<!-- doc-drift-ok: 理由 -->` 整体豁免该行。
- `check-css-dup-selectors.mjs`：判据 = **同一条选择器在同一个 at-rule 上下文里重复声明了同一个属性**（属性不重叠的分组写法不算）。A 段（同文件）必为静默覆盖；B 段（跨文件）由加载序决定生效者，计为 conflict；两侧都是 `<style scoped>` 的 SFC 降级为 C 段（运行时不冲突，只是重复实现）。**命中不都是缺陷**：刻意的变体覆盖（`focus-visible` 收掉投影、断点补偿）也会命中，需人工判读——它只负责把「谁会静默吃掉谁」摆到台面上。
- `e2e-affected.mjs`：`--base <ref>` 改 diff 基线，`--run` 直接执行推出的命令；命中全局文件（tokens / 全局 css / App 外壳 / 路由 / 入口）判「影响全部页面」，**推导不出受影响用例时打印「跑 guards 层 + 全量 layout」而不是静默输出空命令**。

## 文档体量维护

对应「文档体量红线」（[conventions.md](conventions.md)）。

- **`docs/memory/`＝按域组织的避坑手册**（不是按月日志）：9 份域文件 + [README 索引](../memory/README.md)，新增条目直接写进对应域，**禁止新建按月/按日文件**（时序编号对检索无意义）。
- **`DATA_CATALOG` 侧**由 `gen_catalog.py` 源头控制分片（脚本内 `SHARDS` 表 + KB 级总索引），不走人工流程。
- `tools/tidy-memory.mjs` 只服务**旧的按月日志格式**（`strip` 删验证数字 + `split` 按时序分片）；当前 `docs/memory/` 已按域重组，**该工具对本目录已无用途**，保留仅为处理历史文件。它的 `split` 输入必须是含正文小节的日志源——对已生成的总索引再跑一次会丢章节锚点（已加幂等守卫拒绝）。

## 临时工作区 `temp/`（不入库 · 不引用）

`temp/` 在 `.gitignore` 内（第 68 行），是**探针脚本 / 截图 / 原始日志**的临时落点：既不入库，也随时可整目录清空。

- **AI 检索不会命中它**：内容检索走 ripgrep，默认遵循 `.gitignore` ⇒ `temp/` 天然不在检索面内（已实测确认）。所以临时文件**不会**污染 AI 的检索结果，不需要为「怕干扰检索」而刻意回避使用它。
- **但文档不得把 `temp/` 当引用目标**。一条 `脚本见 temp/xxx.py` 就是**永久死指针**——该路径从未入库（历史提交为 0），清空后读者既找不到也无法从 git 恢复。脚本值得复用 → 放 `tools/`（入库）；一次性探针 → 写明「一次性探针，未入库」。此规则由 `doc-audit.mjs` 检查⑨ 强制。
- **纪律**：探针用完即删（同一会话内），不要在此囤放需要长期保留的东西——需要留就走 git。

## 研究线（Spine Lab 调试台）

- dev server 内 `http://localhost:6188/debug`（顶栏「调试台」入口 ≥768px 显示，手机隐藏）；生产构建不含该路由、深链落 404（机制见 [architecture.md](architecture.md)）
- 调试台测试并入主 `pnpm test`
- 研究文档在 `docs/spine/`，研究脚本在 `spine-lab/tools/`（脚本非应用资产，不进 CI / 部署）

## 数据转换工具（Python）

需 `vendor/TurnBasedGameData` 本地目录（已 gitignore，**稀疏检出**只取 `ExcelOutput` + `TextMap` + `Config/ConfigCharacter`；克隆命令见 `.gitignore` 注释）。

```bash
cd tools/converter
pip install -r requirements.txt
python convert.py                        # 全量转换（增量跳过未变更）
python convert.py --only characters      # 仅重跑指定模块
python convert.py --force --pretty       # 强制全量 + 缩进输出
python -m pytest tests/ -v               # converter 单元测试
```

数据探索工具（`query.py` / `gen_catalog.py`）用法见 [data-pipeline.md](data-pipeline.md)。

## 部署与门禁

推送 `main` 分支 → Vercel 自动构建部署（SPA 路由重写见 `vercel.json`）；回滚 = Vercel Dashboard → Deployments → 选中上一个构建 Rollback。

门禁语义（**软门禁**）：

- main 分支 protection 仅保留防 force push 与防删除（required status checks / enforce_admins / PR 强制均已移除）——push main 直接通过。
- CI 分**三档**（判据见 [testing.md](testing.md)「门禁分层」）：
  - **push 档**：`static`（构建守卫 + 视口标签机检 + `vue-tsc -b`）、`unit-tests`（`pnpm test`）与 `guards`（`e2e/guards.spec.ts --project=chromium`，唯一进 push 档的 e2e，约 30s 量级）。
  - **PR 档**：只跑 push 档三个 job（`static` / `unit-tests` / `guards`）；夜间与 full 档不随 PR。
  - **夜间档**（`schedule` 每日 18:00 UTC + 手动 `workflow_dispatch`；**不含 PR**，~6 min）：`invariants`（shell + a11y，2 分片 `--workers=1`）、`smoke`（全语言冒烟 + 多语言长文案，风险语言子集，2 分片 10/8）。
  - **手动 full 档**（`workflow_dispatch e2e_scope=full`）：`layout`（6 分片 × 2 project）+ `i18n-full`（13 语言 × 三档长文案）。只在「动版式」与「发版前」跑。
- **push 档 `static` 跑的就是 `pnpm build`**（守卫链 + `vue-tsc` + `vite build` + 预渲染快照与 AI 端点断言），与 `vercel.json` 的 `buildCommand` 同一条链：自动同步的机器人提交不触发常规 CI，因此数据同步工作流在推送前自行验证。
- **全语言矩阵改手动**：原周跑工作流（ci-full.yml，已删）只产出无人读的红灯；13 语言的冒烟与三档长文案改由 `ci.yml` 的 `i18n-full` job 在 `e2e_scope=full` 时跑。取舍见 [ADR 0068](../adr/0068-门禁按低维护口径收敛.md)。
- Vercel 生产构建（`pnpm build`，含 vue-tsc 与构建守卫）是上线前最后一道守卫：构建失败不部署，可一键回滚。
- 本地推送前先跑 `pnpm build` + `pnpm test` 自检——CI 红不会拦 push，但会留失败记录。

### 可部署 dist：直接提交进仓库

构建产物 `dist/` **直接提交进 `main`**（`.gitignore` 不再忽略它），从仓库检出即可拿到完整静态站。**不改 Vercel 部署链**——Vercel 仍从源码自动构建。

- **自动同步**：生成数据有变化才运行 `pnpm build` 和 `pnpm test`，通过后将 `dist/` 与生成数据同批提交。并发更新按 [ADR 0074](../adr/0074-静态数据与语言包按内容版本发布.md) 处理。
- **刷新方式**：本地 `pnpm build` 后把新的 `dist/` 一并提交（与源码同一提交或独立提交均可，但要同源一致，别让产物与源码脱节）。
- 产物根目录可直接作任意静态托管根目录（含 `index.html`、`prerender/`、`data/`、`sitemap.xml` 等）；`data/assets/icons` 图标含在内（约 250 MB，[ADR 0069](../adr/0069-图片加载改为本地优先.md)）。
- **该产物不能直接丢给不认识 SPA 重写的托管**：深层路由（如 `/character/1212`）刷新依赖 `vercel.json` 里的 rewrites（快照投递 + catch-all → `prerender/_shell.html`）；非 Vercel 托管需自行实现等价重写，否则深层刷新 404。
- **它不加速 Vercel 部署**：Vercel Git 集成每次仍从头构建（含 1137 页预渲染）；dist 虽已入库，但其大部分内容（`dist/data/**`）与 `public/**` 是同一批 blob，git checkout 不会多拉一份，故不会因入库而变慢。若真要“免构建部署”得改 `vercel deploy --prebuilt`，那是把构建搬到 Actions + 多一次大体积传输，小站（日均 ≤10）不划算。
- **仓库体积代价远小于“体积”直觉**：`dist/data/**` 与 `public/data/**` 字节一致，git 按 blob 哈希去重 → 提交 dist 几乎不涨 `.git`（实测 402 → 406 MiB）；真正新增的是 `dist/prerender/**`（每次构建唯一，~15 MB/次）与极少量 assets。故“直接提交 dist”在 git 层面很便宜，不至于“每版 +400 MB”。
