# 架构参考 — 分层结构 / 研究线 / 核心架构模式 / 扩展指南

> 样式分层与令牌见 [ui-design.md](ui-design.md)，验证级别与预算见 [AGENTS.md](../../AGENTS.md)「验证流程」。

## 分层结构

```
src/
├── main.ts / app/bootstrap.ts → 入口：createApp + Pinia + Router；全局 CSS 仅导入 tokens.css + catalog.css + fonts.css
├── app/          → 应用层：router（meta.depth 驱动方向过渡、chunks.ts 预加载）、views 路由级页面、catalog 配置驱动目录引擎、character / endgame 详情子组件、stores、composables、components、debug（dev-only 研究线）
├── services/     → 数据层：api 按域加载器（index.ts barrel、singleton.ts 单例工厂、base.ts 数据基址）、cache 有界内存缓存与并发合并、cdn 图片调度与健康状态、types 共享接口
├── lib/          → 纯函数：constants（CDN 基址与枚举映射）、format / icons / html（转义与富文本清洗）、image（图片加载统一入口：imgAttrs/imgHtml/bgStyle + 错误处理，消费 lib/cdn）、compare（强化对比）、currency-role、theme（全站唯一强调色通道）、errors
├── spine/        → 中立 Spine 引擎层：零 Vue 依赖，有副作用（DOM / WebGL / rAF / 全局注册表）
└── styles/       → tokens.css（四层令牌 + 全局原语）+ catalog.css（目录引擎）；页面专属 CSS 随路由 chunk 懒加载
```

运行时依赖由 `tools/check-layers.mjs` 在构建前检查。显式的类型导入不产生运行时依赖。网络缓存、图片加载调度与 CDN 健康状态归 `src/services/`，Vue 响应式状态归 `src/app/`。Spine 加载器通过应用层传入的回调读取 CDN 健康状态。

### 分层依赖矩阵（越权调用前先查本表）

| 层 | 允许 import | 严禁 import | 核心职责 |
| --- | --- | --- | --- |
| `spine/` | 自身 + `lib/constants` | Vue、`app/`、`services/` | Spine 引擎与双运行时（4.2.43 / 4.1.23），零框架依赖 |
| `services/` | `lib/`、`services/types` | Vue、`app/`、`spine/`（动画播放由 app 编排） | 数据加载 / CDN 调度 / 缓存 / 错误边界 |
| `lib/` | 自身 | `app/`、`services/`、`spine/`、Vue | 纯函数：常量映射、格式化、转义、主题通道、错误类型 |
| `app/`（views / catalog / stores / components / composables） | `lib/`、`services/`、`spine/`（仅动画消费） | 反向被下层引用（禁止） | 页面编排、目录引擎、状态管理、组合式逻辑 |
| `app/debug/`（研究线） | `lib/`、`services/`、`spine/` | `app/` 业务模块（应用外壳 / 各目录视图）、`stores/` | dev-only `/debug` 调试台多 Tab |
| `styles/` | —（CSS 令牌单向依赖：原始层 → 别名层 → 语义层 → 领域层） | 消费层直引原始层、领域层引用别名层 | `tokens.css` + `catalog.css` 全局两层；页面 CSS 随路由 import |

派生规则：**下层永远不知道上层的存在**；新增跨层需求时先在本表找允许路径，没有就在对应层内实现，禁止为走捷径反向 import。

### 数据流（端到端一图）

```
ExcelOutput/TextMap（vendor，禁直读）
   │ convert.py（离线，tools/converter；开源数据 → 本地 JSON）
   ▼
public/data/cn/*.json（简体中文正文）
   │ loadLocalJSON（src/services/api/local.ts 经 cachedFetch 复用缓存、超时与并发去重）
   ▼
services/api/<域>.ts（按域加载器，共享列表使用模块级单例 Promise）
   │
   ▼
Pinia store（加载编排 / 缓存 / 错误态；不写业务计算）
   │
   ▼
view / catalog 组件（模板字符串卡片 + escHtml；虚拟滚动）
   │
   ├─ 图片 → lib/image.ts（统一入口：cdnSrc / imgAttrs / imgHtml / bgStyle / bgVar / 错误助手；Vue 用 CdnImage.vue）→ lib/cdn/ 纯函数解析基址 → 并发闸门（img-gate：视口调度 + 远端在途上限）→ 回退链运行期推导（jsdelivr/raw）。**禁止私自 <img src> / data-cdn-src / background-image url() / new Image()**：`node tools/check-image-loading.mjs --strict` 机检（豁免见 commands.md）。
   ├─ Spine 动画 → 运行期走 CDN（lib/constants.ts → CDN），机制见 docs/spine/
   └─ 构建期 gen-ai-endpoints.mjs：dist/index.html → dist/prerender/** 快照（AI 可见性）
```

## 请求、类型与图片

- API 和视图禁止裸 `fetch()`。数据请求走 `src/services/cache.ts` 的 `fetchJSON<T>(url)`，失败抛 `NkError(message, true)`，由 store 决定是否显示重试，禁止裸 `new Error()`。唯一豁免是 `src/services/cdn/health.ts` 的 CDN 健康 HEAD 探针，新增豁免须在此登记。
- `characters.json`、`light_cones.json`、`relics.json` 及同类共享列表使用模块级单例 Promise，失败时重置以允许重试。
- 中文数据和本地 Spine 清单经 `src/services/api/base.ts` 的 `dataUrl` 取址，生产构建共用内容版本。
- 详情的 `reset()` 必须先让当前请求失效。异步分段提交、标题与附属状态写入都要验证所属请求，组件作用域释放后不得继续提交。
- 共享接口按域定义在 `src/services/types/`，由 index 统一导出。`src/services/api/` 只引入类型（`import type`）并实现函数，禁止内联导出接口。
- 模板串中的本域图片写 `data-cdn-src`，禁止直接写 `src`。`img-gate.ts` 在视口 ±300px 放行，远端在途最多 6 个，同源不占名额。失败时由 `nextFallbackFrom` 推导下一地址，见 [ADR 0071](../adr/0071-图片回退链改为失败时推导.md)。

## 研究线（Spine Lab 调试台，主站 dev-only 路由）

研究线调试台已并入主站，为 **dev-only 路由 `/debug`**（视图与引擎在 `src/app/debug/`：KV 场景验收 / 清单审核 / 死链审核 / 系统地图 / 背景取景 五 Tab）：

- 路由与入口**构建级排除**：`import.meta.env.DEV` 在 `src/app/router/index.ts` 内联（addRoute 分支），生产构建摇树——prod 无 `/debug` 路由、零研究线代码打包、深链落 404
- 共享只读依赖：`src/spine/` 引擎层 + `src/services/` 数据层 + `src/lib/` 常量；调试台**禁止反向引用** `src/app/` 业务模块（应用外壳 / 各目录视图等）。
- dev 专用中间件：`vite.config.ts` 的 data-file-index 插件提供 `/data/cn/data-file-index.json`（死链审核浏览器端用；浏览器无目录遍历 API，生产不需要）；`hero-focus-lab` 插件提供 `/__lab/hero-focus` GET/POST（读写 `src/data/currency-hero-focus.json`，供「背景取景」Tab 保存角色页 hero 背景锚点；仅 dev，生产 `src/data` 随视图打包读取）
- 调试台测试并入主 `pnpm test`（`src/app/debug/**/__tests__`）
- 研究文档与脚本资产位置见 [commands.md](commands.md)

## 核心架构模式

1. **配置驱动目录页**：所有列表页都是 `CatalogPageConfig`——每个目录一个 `src/app/catalog/pages/<id>.ts` 子模块（`shared.ts` 提供共享常量），由 `pages.ts` 注册为注册表。目录清单**以 `pages.ts` 注册表为准**，本文件不复述清单。`CatalogView.vue` 按 `route.meta.catalog` 取配置，交由单一 `CatalogPage.vue` 渲染，无需新视图；带专属样式的目录在配置 `styles` 字段声明，路由层并行加载（`src/app/router/index.ts` 的 `catalogView` 工厂）。配置可声明 `split` 得到「左索引 + 右详情」双栏：`tabFilterKey` 指定渲染为分类页签的筛选器（同时进入 URL query），`renderDetail(item)` 产出详情 HTML；≥1024px 点左栏在页内切换详情，<1024px 隐藏详情栏、列表项直达既有详情路由。配置可声明 `headless` 隐藏整套目录头部（刊头 h1/计数 + 搜索与筛选，标题改由页内 `<h1 class="nk-sr-only">` 承接，`document.title` 与索引栏 `aria-label` 不受影响，`split` 栏贴顶）；搜索与筛选随头部一并消失，仅适用于不需要这两个能力的目录。**非列表页的例外只有枢纽页**（`/`、`/currency`）。
2. **数据流向**：Pinia store 编排加载，`src/services/api/` 直接读取随站部署的中文 JSON。
3. **本地优先数据**：全部目录/详情数据为预转换 JSON；图片本地优先，主源同源静态目录（`src/lib/cdn/base.ts → LOCAL_ICONS_BASE`），失败逐级回退 jsdelivr → raw.githubusercontent.com（[ADR 0069](../adr/0069-图片加载改为本地优先.md)），Spine 动画在运行期走 `src/lib/constants.ts → CDN`。
4. **单强调色主题**：全站（含货币战争）共用一套可切换强调色（缺省橄榄青），开关为 `<html data-accent>`；货币战争的 `meta.cw` → `<html data-theme="cw">` 只作**模式标记**，不再重映射颜色（[ADR 0041](../adr/0041-主题色统一为单强调色通道.md)），CW 路由位于 `/currency/*`。令牌分层与强调色通道见 [ui-design.md](ui-design.md) §2/§3。
5. **方向性页面过渡**：Router `beforeEach` 比较 from/to 的 `meta.depth` 得到 `navDir`（1 前进 / -1 返回 / 0 平级），`App.vue` 据此选择过渡动画。桌面/平板为**交叉过渡**（两视图重叠，离场视图在上层且起步更早，见 [CONTEXT.md](../../CONTEXT.md)「页面过渡」）；手机端（<768px）、平级导航与 `prefers-reduced-motion` 统一简单淡入淡出。
6. **样式随路由懒加载**：页面 CSS 在对应视图组件内 `import`，由 Vite 拆为独立 CSS chunk。全局样式、命名与共享原语见 [ui-design.md](ui-design.md) §1。
7. **应用外壳**：导航不随路由视图卸载，包括 `/` 与 `/currency`，禁止恢复 `route.meta.bareNav`。顶栏与页内贴顶控件的布局契约见 [UI 设计 §6](ui-design.md#6-断点与响应式)。
8. **路由**：使用无前缀的 History 路径。旧语言链接由 Vercel 永久重定向，见 [ADR 0076](../adr/0076-仅发布简体中文.md)。
9. **文案**：页面和快照共用 `src/lib/messages.json`。页面通过 `src/lib/messages.ts` 的 `labelText` 取值并插入具名参数。枚举名优先取官方数据，缺少独立词条时使用词典与枚举值回退。
   - 数据判定用稳定枚举，显示文本不参与比较、缓存键和 CSS 类名生成。
   - **筛选选项的 `label` 可以是 HTML 前缀**：`labelKey` 存在时渲染为 `label + t(labelKey)`，这样带星级/前后台图标的选项既能本地化文案又不丢图标（纯文本选项把 `label` 留空即可）。

## 首页与赛季枢纽

跨模式只走「交换」。两页的收录口径由 converter 决定，前端只读[输出字段](../data/转换器字段映射.md)。

- [版本入册页](../adr/0063-首页改为版本入册页-清单在前与分区分构图.md) `/` 按 `release_version == version_label` 收录。报头、版本钢印与同步日期后为整行链接清单、即时搜索、角色对页、光锥行、遗器双联和页脚藏书量。禁止恢复 ADR 0018 的板块索引、首屏八行断言、全屏媒体层、立绘轮播或枢纽滚轮。
- [赛季枢纽](../adr/0067-货币战争枢纽页改为赛季枢纽页.md) `/currency` 按时间线展示官方赛季名、简介、主题玩法与当期速览，来源为 `currency_seasons` 生成的 `public/data/cn/currency/seasons.json`。五个图鉴按 `season_ids` / `season_id` 筛当前季或所选季。官方没有小版本粒度，禁止用版本增量或赛季差集 `is_season_new` 判新增。
- 布局断言见 `e2e/layout-home.spec.ts` 与 `e2e/layout-hub.spec.ts`。

## 新增目录/模块扩展指南（端到端）

1. **数据侧（Python）**：在 `tools/converter/converters/<name>.py` 实现 `convert()`（读 ExcelOutput 源表 → `save_json` 到 `public/data/cn/`），并登记到 `convert.py` 的 `MODULES` 注册表（增量跳过与 `--only` 均以注册表为准）；补 `tools/converter/tests/` 纯函数契约测试
2. **目录侧（TS）**：`src/app/catalog/pages/<id>.ts` 定义 `CatalogPageConfig`（卡片模板字符串渲染 + 用户可见文本 `escHtml()`）→ `pages.ts` 注册 → `src/app/router/index.ts` 添加路由，`meta.catalog` 指向目录 ID；带专属样式的目录在配置 `styles` 字段声明即可随路由并行加载
3. **验证**：按主文件「验证流程」级别验收；新增目录属「例外确认」类改动，先按主文件「任务交付流程」第 2 条列可断言的验收标准

## 已知环境坑位（CDN 图片加载类问题先读本节，禁止绕路重复排障）

### jsDelivr burst 限流（多次实证，处置路径已固化）

- **现象**：页面同时加载大量 CDN 图（角色页 301 张 / 铸币墙 9 张并发）时，部分 img 立即失败或长期挂起（`complete=false`），**浏览器不自动重试**；curl 或 `new Image()` 独立连接同 URL 却成功。本机系统代理不影响（Playwright 显式配 proxy 实测无改善）。
- **窗口特征**：同出口 IP 突发请求触发 GitHub 源 429 burst；9 张级并发窗口约 1-2 分钟恢复，301 张级更长，窗口内每轮恰放行 1-2 张。
- **正确处置三步（禁止自由发挥）**：
  1. curl 独立连接探测 URL（单/少量并发 200 即 URL 有效——环境问题，非代码缺陷）；
  2. 渲染态断言改用 `waitForFunction` 轮询等窗口恢复，或改用独立连接 HTTP 探测（`page.request.head`）；
  3. 判定环境限流后**禁止改代码规避**（真实用户网络正常）；新增页面控制单页并发图数可减轻症状。
- **静态死链（真 404）审计**：归 `tools/dead-links.test.ts`（专用配置 `tools/dead-links.vitest.config.ts`），本机按需跑，**不在 e2e 重做**（重构决策与「CI IP 对 jsDelivr 403」的理由见 `.github/workflows/data-sync.yml` 注释）。
