# 数据转换管线与本地数据探索

> AGENTS.md 的按主题子文件（主文件「任务 → 必读」路由表经相对链接引用，按需读取）。存放数据侧低频技能资料：转换管线、本地数据探索。常用命令见 [commands.md](commands.md)，字段裁决见 [conventions.md](conventions.md)。

## 数据转换管线（Python）

`tools/converter/` 将 `vendor/TurnBasedGameData/`（本地数据目录，**非 git 子模块**；**稀疏检出**只取转换器读取的三块 `ExcelOutput` + `TextMap` + `Config/ConfigCharacter`，丢弃 `Stages` / `Story` / `Config` 其余 ≈1.38 GB；克隆命令见 `.gitignore` 注释）转换为 `public/data/cn/` 下的 JSON。上游数据无手动流程：`data-sync.yml` 每日 04:00 UTC 自动稀疏浅克隆上游 → `convert.py --force` → `gen_catalog.py` 重建 `DATA_CATALOG.md` 总索引与 `DATA_CATALOG.parts/` 分片 → 有变更才构建、验证并提交到 main，见[自动同步](commands.md#可部署-dist直接提交进仓库)。

- 入口：`convert.py` → `MODULES` 注册表驱动，支持 `--only` / `--force` / `--pretty`
- `--only` 按 `convert.py` 的 `CONVERSION_BATCHES` 补齐派生依赖。终局目录和敌人筛选依赖详情，同批运行并由 `tests/test_conversion_batches.py` 校验。
- 模块 → 源文件映射的**唯一事实源是 `incremental.py` 的 `MODULE_SOURCES`**（由 `tools/converter/tests/test_incremental.py` AST 校验锁住，防止声明与实际读取漂移）；本文件不复述映射表，需要时读代码
- 增量转换：`incremental.py` 基于源文件 mtime + size 签名跳过未变更模块，状态存 `.converter-state.json`（已 gitignore）
- `textmap.py` 加载 `TextMapCHS.json`，支持 Hash 对象与字面量键。
- `enum_labels.py` 登记枚举与官方词条的映射，展示名直接写入中文数据。
- TextMap 查询缓存：`textmap_db.py` 预建 SQLite 索引（`.textmap-cache.db`，已 gitignore），按 `mtime_ns:size` 签名自动失效重建
- 数值扁平化：源数据将数值包装为 `{ "Value": N }`，转换器递归展开
- 配置：`config.py` 存放路径映射、枚举回退表、图标路径重映射表
- 输出：默认紧凑 JSON，`--pretty` 切换缩进（调试用）
- 输出确定性：上游数据更新后重跑即可，前端无需改动

### 中文正文

转换器直接写入简体中文字符串，组合文案在转换时完成。需前端渲染的游戏标记按原字段契约保留。见 [ADR 0076](../adr/0076-仅发布简体中文.md)。
- 转换器内硬编码中文（`config.py` 枚举映射等）改稳定枚举键下沉，产物内禁止出现写死中文

## 本地数据探索（禁止直接读原始文件）

`vendor/TurnBasedGameData` 是 GB 级源数据（`ExcelOutput/` 数千个 JSON + `TextMap/` 多语言全量），**禁止直接读取原始文件**，一律走下列工具：

- **`DATA_CATALOG.md`（总索引）+ `DATA_CATALOG.parts/`（分片）**：自动生成的数据结构索引。总索引只放定位流程、TextMap 清单与分片表（KB 级）；全量字段明细按**文件名首字母**分 9 片存放，单片 ≤150 KB。**禁止整本通读**（旧版单文件约 30 万 token，已按文档体量红线拆分，见 [conventions.md](conventions.md)「文档体量」）。
- **定位流程（三选一，优先前者）**：`python query.py --list <关键词>` 按文件名列出候选（零文档读取）→ `python query.py <文件名> --schema` 直接取单表字段全集与记录数 → 需要浏览整簇表结构时，按首字母打开对应分片。
- **`query.py`**：精确查询 CLI，支持 `--schema` / `--id` / `--where` / `--fields` / `--grep` / `--list` / `--limit` / `--resolve` / `--search` / `--rebuild-textmap`（完整参数以 `python query.py --help` 为准）。`--resolve` / `--search` 走本地 SQLite 缓存，首次自动建库。
- **`gen_catalog.py`**：本地数据更新后重跑 `python gen_catalog.py` 刷新索引。全量模式写 `DATA_CATALOG.md` 总索引 + `DATA_CATALOG.parts/*.md` 分片（分片表以生成器内的 `SHARDS` 为准，未覆盖首字母自动成片，过期分片自动清除）；`--top` / `--filter` 输出独立单文件，勿提交。
