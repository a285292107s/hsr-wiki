# AGENTS.md

HSR Wiki 是部署于 Vercel 的《崩坏：星穹铁道》数据站。Vue + TypeScript + Vite + Pinia / Vue Router，Python 离线转换本地 JSON，图片本地优先，Spine 走 CDN。

## 任务 → 必读

先读本文。按实际涉及的领域读对应规则和坑位，跨域取并集，同一份只读一次。目录按索引定位，禁止整目录通读。

| 任务 | 规则 | 坑位 |
| --- | --- | --- |
| 任何改动 | 本文 | [协作流程](docs/memory/docs-process.md) |
| 目录、首页、赛季枢纽、路由、分层、API、图片、研究线 | [架构](docs/agents/architecture.md) | [架构](docs/memory/architecture.md) |
| 技术栈、版本、依赖与禁用清单 | [技术栈](docs/agents/tech-stack.md) | [构建](docs/memory/build-deploy.md) |
| 数据转换、字段探索、vendor 查询 | [管线](docs/agents/data-pipeline.md) | [管线](docs/memory/data-pipeline.md) |
| 数据源与字段研究 | [数据文档](docs/data/) + [总索引](tools/converter/DATA_CATALOG.md)，按需读[分片](tools/converter/DATA_CATALOG.parts/) | [管线](docs/memory/data-pipeline.md) |
| 表到 JSON | [字段映射](docs/data/转换器字段映射.md) | [管线](docs/memory/data-pipeline.md) |
| 数据口径、赛季、展示数值 | [相关 ADR](docs/adr/) | [数据语义](docs/memory/data-semantics.md) |
| 术语、禁用词、玩家文案 | [术语表](CONTEXT.md) | [命名](docs/memory/data-semantics.md) |
| Spine、官网与技能动画抓取 | [Spine](docs/spine/) | [动画](docs/memory/spine.md) |
| 可索引路由、快照、robots、sitemap | [AI 检索](docs/agents/ai-discoverability.md) | [可见性](docs/memory/ai-visibility.md) |
| 写改测试、e2e 分层、门禁 | [测试](docs/agents/testing.md) | [测试](docs/memory/testing.md) |
| 命令、端口、缓存、临时工作区、部署 | [命令](docs/agents/commands.md) | [构建](docs/memory/build-deploy.md) |
| 样式、令牌、主题、断点 | [UI 设计](docs/agents/ui-design.md) | [令牌](docs/memory/ui-tokens.md) |
| UI 质量验收 | [验收标准](docs/audit/UI质量验收标准.md) | [测试](docs/memory/testing.md) |
| 视觉取证、降级、环境排障 | [验证](docs/agents/verification.md) | [测试](docs/memory/testing.md) |
| 代码与文档规范、ADR、提交、字段审计 | [约定](docs/agents/conventions.md) | [协作流程](docs/memory/docs-process.md) |

## 强制规则

- **范围**：先读再断言，只改任务所需。阻断任务的硬错误和已登记的漂移可修，交付时单列。其余缺陷列入「待用户裁决」。
- **数据边界**：禁止直接读写 `vendor/TurnBasedGameData`，探索用 `query.py`，转换用 `convert.py`。禁止手改 `public/data/**` 或手工追加数据目录分片。展示文本用现有数据或词典，禁止写死或自建来源。
- **依赖准入**：新增依赖（含开发依赖）或升级大版本须先说明现有依赖和原生实现为何不足，经用户确认再做。运行时依赖按技术栈清单，前端数据、UI、工具类不引库。
- **复用**：新增 helper、composable、选择器或原语前查 `src/lib/`、`src/services/`、共享原语和目录注册表。禁止重复封装或跨文件复制 CSS。
- **实现**：Vue SFC 用 `<script setup lang="ts">`。数据请求用 `fetchJSON`，豁免见架构。颜色走 `tokens.css`，禁止裸色。新增可索引路由同步快照、rewrite 和 sitemap。

## 任务交付流程

1. 机械、可验、可回滚的改动直接做。先定可断言的验收条件和停止条件。
2. 意图有歧义、有设计自由或涉及跨模块公共基础（共享组件、共享样式、services 核心）时，先简述方案与验收条件，确认后执行。
3. 合并独立读取和批量检索，收齐上下文后集中修改，完成一个逻辑单元再验证。陌生模块大范围排查、复杂依赖追踪和长日志定位委派子代理，先核实并发额度，只回传结论和文件行号。过程不重复汇报。
4. 失败先修本层，不触发全量重跑。同一问题两次修复未果即停下说明。
5. 用户纠正流程、返工至少两次或有重要教训时，按下文沉淀。流程规则改进经用户确认后生效。

## 常用命令

- `pnpm dev` 固定使用 http://localhost:6188/，缓存陈旧按命令文档自愈。
- 每次变更提交前须通过 `pnpm build`（含守卫和类型检查）与 `pnpm test`。
- 改文档后跑 `node tools/doc-audit.mjs` 和 `node tools/check-doc-links.mjs`。

## 验证流程

按风险选级，达标即停。能静态确认的不开浏览器。日常改动只跑不变量和受影响的 e2e，用 `pnpm test:e2e:affected` 或指定文件、`--grep`。批量优先用 `pnpm test:e2e:prod` 加筛选，单条调试和 `@dev-only` 用 dev。发布门禁见测试文档。

| 级别 | 改动 | 验证 | 预算 |
| --- | --- | --- | --- |
| T0 | 数据层、纯函数、API | 单测 + 构建 | — |
| T1a | 仅 CSS 数值 | 守卫 + 静态核算，不启动 headless | 5 分钟 |
| T1b | 选择器、布局、断点 | 守卫 + 受影响 e2e，检查有疑问的断点、计算样式和溢出 | 10 分钟 |
| T2 | 模板结构、条件、循环、数据流 | 守卫 + 受影响 e2e，核对文本、数量和可访问性 | 15 分钟 |
| T3 | Spine、Canvas、动画、异步编排 | 守卫 + 按需 L1–L4，先探测 `visibilityState` 和 rAF | 30 分钟 |

交付说明改动与规格验证结果。超预算即降级，降级、跳过或豁免均写明原级别和原因。视觉改动只报告规格、DOM 和计算样式证据，列出「视觉待用户确认」供 RunPreview 验收。

## 注释与文档

- 代码用命名、类型和结构表达意图，禁止解释性注释。保留 `@ts-expect-error`、`# noqa`、`@__PURE__` 等工具指令。
- 只记录代码表达不了且遗漏会导致误改的外部契约、判断依据、取舍和跨文件约束。新增或修改记录后，交代文件、内容和理由。

### 文档分级

- 可逆展示迭代写对应领域 memory 和提交正文。UI 重构期只验不变量与契约，收敛后统一登记真实契约变化。
- 推翻会牵动数据口径、导航或跨模块契约的决策写 [ADR](docs/adr/)。新增目录、令牌类别、测试层级或命令等契约写对应规则文档。
- [memory](docs/memory/README.md) 按域记录判据和坑位，禁止按日期建文件。过程、验证数字和交付清单放提交正文。

## 工作区与维护

- 临时脚本、截图和日志只放 `temp/`，代码和文档不得引用其中产物。新类型临时产物优先加忽略规则，可复用脚本放 `tools/`。交付或提交前查 `git status`，提交遵循 Conventional Commits。
- 每条规则只在一处定义。本文只留全局约束与入口，新增 `docs/agents/` 子文件必须在上表登记。使用相对 Markdown 链接，禁止 `@path` 导入。
- 禁止脚本自动生成或批量扩充本文，不写易漂移的清单、日期或完成状态。叙述性文档只写技术选型，版本集中在技术栈文档。持续增长的文档按约定拆成总索引与分片。
