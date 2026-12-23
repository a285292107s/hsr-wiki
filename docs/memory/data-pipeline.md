# 数据转换与字段探索

> 本域 memory 补 `docs/agents/data-pipeline.md`（机制：增量签名、`MODULE_SOURCES`、TextMap 缓存）与 `docs/data/转换器字段映射.md`（表 → 字段落点）的盲区：那两份写的是规则与落点，这里只记「照规则做仍会踩」的坑——静默失效的形态、字段语义的反直觉事实、取数与取证的顺序。数据口径判据见 [data-semantics.md](data-semantics.md)，前端视图见 [ui-tokens.md](ui-tokens.md)，e2e 见 [testing.md](testing.md)。

## 增量转换与缓存失效

- **改转换器代码不会触发增量重跑**：签名只看源数据文件 mtime/size，改 `endgame.py` 等模块后不加 `--force` 会输出「跳过（未变更）」，产物留在旧字段名上，现象是「代码改了页面没变」，极易误读成实现没生效。诊断指令：`tools/converter/convert.py --only <模块> --force`
- **新增或变更静态表读取必须同批登记 `incremental.MODULE_SOURCES`**：漏登记不报错，只让增量判断失真；同一张表被跨模块读取时两个模块都要登记（`monster_common` 读 `HardLevelGroup.json` 之后 `monster_detail` 也要登记）。登记是纯机械动作，**改 converter 时先登记再跑**，别等守卫报；`test_incremental.py` 的 AST 覆盖校验会抓到一部分漏配，但它有盲区（见下条），不能当兜底
- **AST 守卫有两个叠加盲区，走 helper 的读取路径等于零覆盖**：① 函数名闸——表名作为实参传给**本文件自定义 helper**（`_load_table("X")`、`_absorb_*(out, "X", …)`、`for table in ("X", …)`）时函数名不在白名单，整个调用点不可见；② 实参闸——`load_json(EXCEL_DIR / <形参>)` 这类转发即使函数名在册也取不到字面量。**两层是复合的**：helper 体内那一跳（`load_json(EXCEL_DIR / f"{name}.json")` 的 `JoinedStr`）同样被挡 ⇒ 该路径**两头都盲**，只能靠人工审查（历史上 `monster_extra` 因此整批漏了 18 张表）。**登记判据是「被导入函数读到的表」，按全量保守登记、不区分对本模块产物是否真的有效**（多登记只多跑一次，漏登记是静默陈旧）；有效性要另做 patch 对照实验判定，不要凭调用链想当然。
- **聚合型模块（`monster_detail` 这类只 import 别人的 `load_*` 来拼装、自己零字面量读取）的依赖要按「被导入函数读到的表全集」登记**：它对每张表都是「传递依赖」，漏一张就有一块产物静默陈旧；写登记时附上调用链（如 `EliteGroup ← monster_common.load_elite_groups`），下一个人才能核对。
- **模块归属要用 `MODULE_SOURCES` 复核，别信二手结论**：`traits.json` / `equipment.json` 出自 `currency_catalog.py` 而非 `currency.py`，只跑 `--only currency` 不会更新它们。
- **未登记源表 = 站点零覆盖且转换不报错**：`StageInvasionBuff/Config`、`MazeBuff` 3034xxx、`GridFightAffixConfig` 在快照里数据完整存在却一张都没登记，站点无任何输出——新数据域先查登记表，再查数据。
- **共享表落盘要排在依赖它的循环之前**：`save_json(curve, OUTPUT_DIR / 'monster-level-curve.json')` 必须放在详情循环之前，曲线缺组才不带坏全部详情，且 `--only <详情目标>` 能独立产出它。
- **`os.replace` 会撞 WinError 5**：产物被并发只读进程持有时替换失败；验收改为内存内 `convert()` 后与磁盘逐字节 / sha256 比对——`--force` 重跑字节不变即输出确定性成立。
- **新增依赖「上层产物字段」的读取路径时，AST 守卫给不出任何信号，必须人工登记整个目录**：`Config/ConfigCharacter/**` 的路径是运行时由 `MonsterTemplateConfig.JsonConfig` 拼出来的，且用 `read_text` 而非 `load_json` ⇒ 既不在函数名白名单也不在实参字面量里（`test_incremental.py` 全绿但零覆盖）。登记时**登记目录本身**（`CHARACTER_CONFIG_DIR`）而不是「已知会读到的几个文件」——指针表的取值会随上游新增模板而变。判据：**凡 `Path` 是运行时拼的、或读法不是 `load_json` 的依赖，都不能指望守卫，只能靠人**。
- **`JsonConfig` 指针有 5 个是死链，扫描必须容忍**：`5032010` / `5034010` / `5034011` / `8001032` / `8033013` 指向的实体配置文件在 vendor 里不存在（`8001032` 连父目录 `Config/ConfigCharacter/FinalityBattle` 都没有）。这不是本仓能修的，处理方式是跳过 + 汇总 warning；**别把它当成「实现没生效」**，那 5 个模板本来就没有该字段。

## TextMap 与描述渲染

- **`resolve_text_en` 命中英文后仍须过 `clean_text`**：否则游戏内富文本标签（`<unbreak>999</unbreak>`）原样写进 `name_en`，产出非法长串且不报错。`tools/converter/textmap.py`
- **`clean_text` 必须拿到「该文本所属语言」的文本表**：`{NICKNAME}` 这类占位符的取值是**分语言**的（官方词条 `4036035618718239522`：Trailblazer / 開拓者 / 개척자 / Первопроходец…），而 `clean_text` 曾无条件写成中文「开拓者」⇒ 9 种语言包 568 处中文泄漏（英文页显示 `The 开拓者 Paradox`）。修法：`clean_text(text, textmap=None)` 第二参传语言表（缺省 = 缺省语言，行为不变），**语言包 writer 与所有组合器调用点都要传**（`_fill` → `cleaner(text, textmap)`；组合器内 `_expand_textjoin`/`_desc_text`/`_gridfightinfo` 等同理）——只在 writer 传而组合器漏传，泄漏会从 568 降到 9 而不归零。判据：**任何在「按语言现算」路径里的文本清洗，都必须显式带上该语言表**。
- **属性名 `<property type=X>` 同样按语言取**：`_PROPERTY_LABEL`（32 项）是缺省语言兜底，非缺省语言先查 `_PROPERTY_HASH`（属性类型 → 官方词条键，13 语言文本表均有）——两条一起才算修完：只改占位符不改属性名，语言包仍有 2000+ 处中文（实测 3750）。
- **官方没有词条的自造属性名是另一类，别指望文本表**：全伤害 / 护盾量 / 治疗量 / 初始战技点 / 战技点上限 / 幸运触发率 / 幸运伤害 / 量子共鸣 / 终结技伤害 / 追加攻击伤害 / 普攻伤害 / 战技伤害 / 属性伤害（15 项）在官方 CN/EN 文本表里**没有干净词条**（子串命中的都是整句，如「治疗量提高」）。这类只能走前端词典 `prop.*`，两条候选路径（converter 发 `{PROP:<键>}` 占位符由前端解析 / converter 写 `$t:prop.<键>` 并从 UI 词典取包值）都会新增跨层契约，属需用户裁决的设计选择——先别私自选一条。
- **性别变体标记 `{M#…}{F#…}` 独占整段时只取第一支**：转换器不知道玩家性别，而前端按出现顺序把两段都拼出来 ⇒ 原样带入会得到「TrailblazerTrailblazerin」（官方 DE/FR/PT 的「开拓者」正是这种形态）。
- **同一个 `{M#…}{F#…}` 标记在「名字面」与「描述面」的正解相反，判据不能共用**：`clean()` / `stripTags` 的 `/\{[FM]#([^}]*)\}/g → '$1'` 是把两支**拼起来**——对描述是既定口径（被 `src/lib/__tests__/format.test.ts` 钉住），对**名字**却会造出官方不存在的词（`PionnierPionnière`）。故名字必须**二选一取支**（`src/lib/trailblazer.ts` 的 `pickGenderVariant` + `tools/gen-ai-endpoints.mjs` 的 `pickGender` 双实现）。**推论**：`{M#`/`{F#` 不能加进 `check-ai-endpoints.mjs` 的 `GAME_MARKERS` 做全局断言——实测 14 个非角色快照（成就 / 物品 / 遗器的 JSON-LD 条目名）本来就带标记，属**另一种缺陷类别**；只能按**页面白名单**断言（`GENDER_MARKER_PAGE_RE`）。判据：**同一标记在不同文本面语义相反时，守卫必须按面收窄，不能全局化**。
- **开拓者名取支的性别来源在两个域不同，不能共用一份判据**：`characters.json` **每个命途男女各一条**（8007 男 / 8008 女，共用同一个 `$t:composed:trailblazer:<命途>` 键）⇒ 按**条目自身 id** 取支（奇男偶女）恒等且缓存/构建安全（预渲染无 localStorage）；`currency/role.json` **每个命途只有一条**（`id=8007` 带 `female_avatar_id=8008`，条目 id 恒为奇数）⇒ 若照角色域按 id 判性别，选女性的玩家会看到「Pionnier」配女立绘，**必须**按 `getSavedTrailblazerGender()` 取支（与 `displayAvatarId` 同源）。判据：**同名字段在不同域的性别语义要分别核对条目基数，不能凭字段名类比**。
- **取支必须放在「缓存之外」，否则切性别后名字不更新**：`singletonLocalData` 的代次只有语言，而 `setTrailblazerGender()` **不触发重载也不失效缓存**（`SettingsView.vue`）⇒ 取支只能写在 loader 的 `.then()` 里（每次调用现读设置、返回新对象不污染按语言共享的缓存）。判据：**凡是「按用户设置而变」的派生，都不能落在只按语言分代的缓存里**。
- **详情类接口的取支判据不能假设响应体自带 id**：`CharacterData` 形状里**没有** `id` 字段（`public/data/cn/characters/8007.json` 首键即 `name`）⇒ 只能用手里的 `charId` 参数（它同时是文件名与条目 id）。凭「列表条目有 id」推断详情也有，会得到恒 `undefined` 而静默不取支。
- **占位符判定必须排在 `clean_text` 之前**：顺序反了 `{NICKNAME}` 会被清洗成中文「开拓者」，产出假英文名——比留空更糟。
- **探针脚本直接 `import resolve_text` 会静默返回空串**：`_text_map` 未加载时是空字典，据此会误判整个字段为空；`convert.py` 的「先 `load_textmap()`」是隐式前提，探针必须自己补。核源字段走 `query.py`。`resolve_text` / `load_textmap`
- **裸 `#N` 的语义取决于该条目是否携带 `params`**：携带（数组存在即便为空）即占位符，展不开就整段省略该描述；不携带（角色 `desc`/`stories`、成就 `desc`、物品名、敌对 `intro`）即上游字面，必须原样保留；`{TEXTJOIN#61}` 属上游合并标记须放行。裸形态无法全局区分，守卫只能按页点名。
- **占位符展开口径必须与前端 `fmtDesc` / `fmtVal` 同源**：`#N[i]%` 的 `%` 被正则消费后未补回会全站失真（`治疗量提高10。`）；**裸 `#N` 不消费尾部 `%`**（前端裸分支的 tag 与 pct 都传空串，那个 `%` 是模板字面字符），×100 只发生在带标签分支；取整必须对齐 JS `Math.round`（半值向 +∞，Python `round()` 是 banker's rounding，`.5` 处逐值不同），否则「小于等于 0.05」会渲染成 `0%`。**裸形态的正则需要负向断言**：同形前缀有 `<color=#hex>` 颜色码、`{TEXTJOIN#n}` 合并标记、`##` 三类；不能用 `\w`（含 CJK），也不能一刀切挡 `=`（`<=#N` / `>=#N` 后跟真占位符）。缺参（`StatusDesc` 有占位符而 `ReadParamList` 只有键名）整段省略，禁止自造 `?` 或补 0。`fmtDesc` / `refsResolved`
- **4.7.0 起部分货币战争羁绊备注的参数是运行期派生，静态表里恒空**：`GridFightTraitRemark` 这些行 `TraitRemarkParamList` 为 `[]`，另带 `ParamSource: "TraitMazeBuffPlus"`（参数随层级/场内状态现算），`TraitBaseDesc` 那边没有可借的值。判据：**`param` 槽位不够的描述只能整段省略**——快照侧用 `txtSafe`（会连占位符一起丢掉整句）而不是 `txt`，否则 `#n[i]` 原样发布，由 AI 端点守卫第 3 项拦下（实测 3 个 `currency/trait/*` 快照）。**别改用 `base_params` 兜底**：那是基础描述的槽位，与备注里的 `#n` 不对应，填进去就是错数。
- **特殊阵营羁绊的分级不在 `GridFightTraitLayer`，别去那找**：`幻月游戏 100302` 的「层级效果」实为**三套可切换游戏规则**（愿力/经验/唱名，来自 `GridFightSubTraitBasicInfo.FatherTraitID` → 子 trait 的 `TraitBaseDesc` + `TraitEffectList` 层行），`千星商会 100602` 的「分级效果」是 **Lv.1–6 三星数量档（非人数阈值）**（来自 `GridFightTraitAstropolis`：`ThreeStarNum`/`TraitQuality`/`DetailDesc`/`EffectParamList`，共 6 行）。判据：在 `currency/traits.json` 用 `special = {kind:'rules'|'astropolis', thresholds, rules?}` 携带，前端按 `kind` 分支渲；普通羁绊 `special = null` 走原 `layers`。这两个羁绊自身 `GridFightTraitLayer` 的 `PropertyDesc` 是空/羁绊名占位，直接读会得到错数据（曾把幻月三级全渲成羁绊名）。`tools/converter/converters/currency_catalog.py`、`src/app/catalog/pages/currency-trait.ts`
- **数值的单位、百分比与小数位是描述文本的属性，不是数值的属性**：只能由 `desc` 的 `#N[i|%|fN]%` 标记驱动（复用 `fmtVal`）；在 `param_list` 数值侧重造「0<v<1 即 ×100」类启发式会被 `f1`/`f2` 标签打穿，数值错而不报错。
- **`param_list` 尾部的空槽是上游预留、未被任何 `#\d+` 引用**：参数表行集合必须由描述引用集驱动，按 `param_list` 长度驱动会多渲染空行或错位。
- **换行与富文本要先两侧归一再判定**：数据里的 `\n` 渲染成 `<br>`、`<color=#…>` 渲染时被剥掉，不归一会把渲染正常的文本判成漏渲染；字面 `\n`（两字符序列）只在货币战争羁绊 `desc` 上出现，须显式归一。
- **`TextMapCHS` 未命中的 hash 禁止落空串占位名**：`endgame` 的 3034001–03 `BuffName` / `BuffDesc` 四个 hash 无中文，只能不列该字段；`zh` / `name` 为空的未发布条目整条跳过。`endgame.ts` 的 `!zh`、`item.ts` 的 `!name`
- **新增表可能用「字面量文本键」而不是 Hash 引用，`--search` 按内容永远搜不到**：`AvatarExRankConfig` 的 `OENAMINOLLF` / `NMAHGFAPENI` 值是 `AvatarExRankName_120401` / `AvatarExRankDesc_120401` 这种键字符串，真实文本要按 `xxhash.xxh64(键)` 的十进制去 `TextMapCHS` 取（`textmap.text_key_of` 已实现，直接 `resolve_text` 即可）。用 `query.py --search "AvatarExRank"` 得 0 条是**正确结果**，别据此判字段缺失。
- **成就描述源 JSON 的换行是字面两字符 `\\n`（双反斜杠转义）**：`achievements.py` 用 `text.replace(r"\n", "\n")` 转真换行；用真实换行构造输入永远走不到那一行，删掉该行校验仍绿。`tools/converter/converters/achievements.py`
- **单语言 TextMap 原始文件 60–70 MB（实测最大 `TextMapVI.json` 69.7 MB）**：加载必须**一次成表 + 按分组单遍产出语言包**，别按分组重复解析或逐键回查——13 语言全量跑一遍的耗时几乎全在这里。
- **一切文本读写显式写 `encoding="utf-8"`**：转换器在本机（Windows）跑，`open()` 不传 encoding 时取系统默认（GBK）⇒ 含中文的索引 JSON 直接 `UnicodeDecodeError` 或静默乱码；写产物同时要 `newline="\n"`，否则会按 CRLF 落盘、把整份 JSON 变成整文件替换。

## 字段透传与登记

- **给接口加可选字段时所有构造点都要逐个核对**：`RELEASE_SOURCES` 声明了 `loadBrief` 而 `load()` 里的对象字面量没带它，TS 不报错、运行时恒 `undefined`、正文静默缺席——「可选」只免除类型检查，不免除构造责任。
- **目录卡要用的字段必须在映射层显式带出**：映射层只构造 `searchText` 而没带 `desc` 时，`renderCard` 读 `item.desc` 恒为 `undefined`、卡根 `title` 静默为空且无任何报错。加字段 = 映射层 + 卡片模板两处同批改。
- **字段改名必须全量搜旧名、连读点一起改**：`summaryPlain` → `sourceSummary` 时漏改 `summary:` 那一行，导致全部角色详情页渲染成目录页摘要；只改声明处不算改完。
- **字段透传是双向的显式责任**：聚合记录新增键会被 `endgame` 轻形态按 key 自动带上（`_lean_monster` 的跳过名单是 `wave` / `intro` / `skills` / `debuff_resist`，新键不登记就产物变大且口径漂移）；不在聚合记录里的字段则要在每个组装点显式带出——改共享聚合表前先审计「谁的 payload 会带上它 / 谁需要它」。
- **别名回退 `{**out[tpl], '_tpl'}` 会把模板的比率与难度组一起复制**：同模板的档位变体正是靠这些值区分的（`1002011 hpR=1` vs `100201101 hpR=0.266667`），变体形态必须显式覆写为自己的 config 记录，否则同模板各档数值相同且不报错——回退只能兜字段缺位，不能兜语义。`monster_common.py` / `load_monsters()`
- **`HardLevelGroup.Level` 是整型而 JSON 键必须是字符串**：去重与比较先用 int `lv` 比对会永远 miss，重复键整段覆盖且不告警；先 `str(lv)` 再比对。

## 哨兵值与缺值约定

- **负值是哨兵不是数值**：`BPNeed = -1` 表示「不消耗」、真正产出是 `BPAdd = 1`、`CoolDown` 恒为 -1；消费侧只认 `bp_need > 0` / `bp_add > 0`，按算术直接代入会渲染出「消耗 -1」。
- **遇负值先怀疑哨兵，别先怀疑缺数据**：来源数据里 `CoolDown` / `InitCoolDown` 恒 -1 属常见形态；判定字段语义必须做全量值分布 + 跨模式（大世界 / 货币战争）对照，禁止凭单一样例或直觉。
- **缺值不得静默归零或编造**：修饰比缺位 / 不可解析按中性 1（归 0 会把一条 HP 显示成 0），难度组缺位回退「仅展示档案基准值」并同屏注明口径；增益回退值同理，虚构叙事层记录 `MazeBuffID = 3031220` 未注册即不落字段。

## ID 与表连接语义

- **模板 ID 反查要走 `MonsterGuideTag.SkillID // 100`**：机制按 `MonsterID // 100` 登记是错口径（配置表敌方 ID 未必等于战斗敌方，如 `2035012` vs `2033022`），会换错敌方；该 ID 可被多首领共享，必须加唯一性闸，不唯一即放弃。
- **`SkillTriggerKey` 不能用来推断层级**：层级取 `skill_trees[anchor][lv].level_up_skill_id`；用 Key 判会被同名跨族污染。`tools/converter/endgame.py`
- **`MappingInfo.ID == StageID // 100` 是巧合不是外键**：`FARM_ENTRANCE` 里几乎无 `ID*100+k` 关卡家族；真外键是 `CocoonConfig` / `FarmElementConfig` 的 `MappingInfoID`，接入前逐关核对交集。
- **同号不同义的 ID 禁止按相等连表**：`StatusID` 与 `ExtraEffectID` 同号不同义；`ILBattle*` 属 IdleLive（挂机直播）子系统，`ILHardLevelGroup` 组号与常规表同号异值（group=4 常规 HPRatio 1.0 / IL 1000），按 key 合并会静默算错，且 `ILBattleStage` ∩ `StageConfig` = 0。
- **`ActivityModuleID` 是「面板号 + 序号」的不定长拼接**：4000501 / 5002001 / 5000002 混排，按固定位长猜前缀会被短号 `4000` 抢匹配；必须遍历全部 `PanelID` 取最长前导命中。`ActivityPanel`
- **活动名靠「面板与关卡类型同名」约定连接，不硬编码**：`ActivityPanel.UIPrefab` 的 basename（`FightFestPanel.prefab` → `FightFest`）等于 `StageConfig.StageType`，页签取 `ActivityQuestRewardData` 里 `ActivityModuleID` 以该面板 ID 开头的行；表对不上就整条不产出，换活动只换表。
- **名字类字段宁可少给也不拿「像」的表认亲**：BoxingClub 只有少数活动号能连到 `BoxingClubChallenge.StageGroupList`、`ElationActivity` 全库无表含其 `ActivityModuleID`——接不上就不加活动名。
- **「表里没有这个字段」推不出「这一项不存在」**：星启表无 buff 字段，但附加关的 `StageConfigData._BindingMazeBuff` 就是关卡内绑定；同一节点的属性先查它自己那张关卡表。同名字段也不是每张表都有——`GNOOAGPBNLD` 只存在于 `ChallengeMazeTierce`。
- **表里只有一场时，场级字段就是该节点的属性**：「没有逐节点字段」推不出「该节点没有推荐属性」；禁止从敌方 `weak` 推导（关卡 `StanceWeakList` 与星启表 `JEBMBCLBIOI` 可能登记不一致）。
- **跨记录沿用的值与自身声明当前相等，但相等是结论不是前提**：分叉时以该实体自己的声明为准，别把沿用的值当权威；这条禁令要留在 ADR 旁，否则下轮会被读成自相矛盾。
- **读去重 / 过滤口径要读条件表达式而不是 docstring**：`load_appearances` 的条件是 `all(s["type"] != stype and s["name"] != name)`，AND 语义实际等于「同一 `StageType` 只取一条」——按注释理解会得出相反的并集口径。
- **同一上游记录会在多个展示位重复登记，剔重只能做一层**：`seasonBuffList` 与 `floor.buff` 是同一条记录（`buffs[0].id === floor_details[*].buff.id`），在头部列表里删同 ID 会把头部一起删空——同 ID 的呈现位置唯一，被删的应是整块赛季增益组。`renders.seasonBuffList()`
- **同一源表被两个转换器各读一次时必须刻意同序**：`equip_by_id` 是字典推导（后写覆盖同名 `AvatarID`），另一侧若用并集语义，会让角色页与光锥页对同一角色给出不同推荐集且不报错；靠产物级双向复算证明。`_build_recommend_index`

## 未消费字段与字段下线

- **「未消费字段」里可能藏着正解，不要直接归档为未解**：`IMCMJHAMMKK` 曾被记为「同表常量、语义未验证」，实为本模式奖励族的 `RewardID`（落在 1019xx / 1021xx / 1017xx 段内）——先看常量是否落在已知 ID 段内，再用 `query.py RewardData --where "RewardID=..."` 验证。
- **单文件单点放置不足以证明覆盖**：`30126123` 只存在于 `ChallengeMazeTierce`，同类字段还散在 `HFIAAGAKFMD` 与 `ChallengePeakConfig.EventIDList` 里。
- **未验证语义的字段不消费、不硬列，但必须把「已看过、未消费」写进字段映射**：否则下轮重复排查一遍（`PHOIICMCGIH` 与波数 / 回合 / 目标数 / 满分档全对不上、`LCHKKJDBLGM` 全空、`MLMEGBLDFKE` 均 `[200001]`）。
- **字段带 `RewardID` 不代表该 ID 存在**：`ChallengeTargetConfig` 的奖励号段在 `RewardData` 里一条都没有、`ItemConfig` 也无同号条目，照字段名直接映射会造出整批假奖励；先验证编号段存在性。
- **错口径字段留在产物里下轮必被再消费**：确认某字段是错口径（如把节点 ID 当层级敌方）后，只删字段不删读点等于留下诱饵，下线要连消费路径一起删。
- **删转换器模块前先枚举「同名不同物」并附存活清单**：`season.py`（货币战争赛季说明，可删）与 `endgame.py` 的赛季（`_season_stats` 等，须存活）同名不同物，误删即严重回归。
- **判断某字段是不是某物品，用「该物品 id 在这张表里出现过吗」直接判**：`RewardData.ItemID_1 ≡ 1` 的行数为 0，而 `ItemConfig` 1 = 星琼、部分行用 `Hcoin` 记数量 ⇒ 同一货币两种记法，解析时并入物品 1。
- **盘点未消费字段按「有没有真外键」排优先级**：`MonsterSkillConfig.ExtraEffectIDList × ExtraEffectConfig` 全命中可直接落；`MonsterStatusConfig` 的 `ModifierName = 怪物配置名[_技能触发键]_效果后缀` 是启发式且跨怪同名，进管线前必须加同名闸并请用户裁决；统计口径要写明「token 唯一」还是「模板唯一」，同一批命名桥按两种口径能差数倍。

## query.py 与 vendor 取数

- **`query.py --where` 的单条结果字段按字母序排列**：`ExistSeason` 排在 `AvatarID` 前，用「A 字段后 N 字符内找 B 字段」的正则会跨记录配对得出错结论；按字段配对必须整表 dump 后 `JSON.parse`。`tools/converter/query.py`
- **报覆盖率或「覆盖多少」类量词之前先跑全库取值分布**：`AtlasSortID` 只在小部分条目非空，拿它当组内序会让第一项跳到官方位、其余按 id；`MonsterDrop` 里 `DisplayItemList` 为空且 `AvatarExpReward` 为 null 的行大量存在——「有记录」≠「有可展示内容」，必须按取值判非空。
- **表名不可直译**：`Cocoon` 是拟造花萼（回忆之蕾）、`FarmElement` 是凝滞虚影，游戏内命名与表名不一致；社群术语与 vendor 冲突时以 vendor 实测为准。`CocoonConfig` / `FarmElementConfig`
- **相对路径依赖脚本所在层级**：`new URL('../public/data/cn/…')` 在脚本迁入子目录后仍「运行成功」但仓库数据停更；脚本挪位必须实跑一次并核对产物时间戳。
- **`vendor/TurnBasedGameData/` 被 `.gitignore` 忽略 = 源表不入库，换代即永久丢失**：赛季 / 大版本轮转后旧 dump 无法再取，而「上一代名册」「赛季归属」恰恰只存在于旧 dump 里；轮转前必须冻结——`git tag -a cw-season-1`（首个冻结点，指向 a3a25145）+ 全量拷贝 `vendor/TurnBasedGameData-cw-season-1/`（`temp/freeze_cw_season1.py`，含 `manifest.json` 的 rows/bytes/sha256）。冻结副本同样被 `.gitignore` 的 `vendor/TurnBasedGameData-*/` 排除，只存在于本机。
- **赛季轮转不会报错，只让产物静默混季**：基础表 `GridFightRoleBasicInfo` / `TraitBasicInfo` / `Augment` / `PortalBuff` 当前全为 `SeasonID=1`，而连接表已有下一季行（`GridFightSeasonItem` 225 行里 60 行 `SeasonID=2`、`GridFightSeasonCraft` 80 行里 23 行）——只按 BaseInfo 全量输出，下版 dump 起列表会把两季条目混在一起且无任何告警。
- **代际差集不会自己「翻篇」**：`*Old` 名册里的最大代是**死数**，而上一代的新增批次从不回写进它 ⇒ 「本赛季新增」会把上一季那批一直算作新增（4.7.0 实测 20 条里 4 条是赛季 1 遗留，且这批在 4.6.0 时也被标成新增）。判据必须再叠一道**当季登记闸门**（角色 `season_ids` 含当前赛季、羁绊 `season_id` 等于当前赛季），否则页面数字只增不减、且越到后面混得越多。
- **`IsFakeAvatar` 角色在 `AvatarConfig` 里查不到**：4.7.0 起册内出现 `AvatarID 6042` 这类条目（`SpecialAvatarID 3706042` 只能查到 `TYPE_TRIAL`，`GridFightNpcConfig` / `SpecialAvatar` / `AvatarConfigLD` 全无线索），任何 `f"角色 {id}"` 式兜底都会把中文漏进 13 种语言、`avatarShopIconUrl` 还会 404。判据：**名字取不到就整条跳过 + warning**；并且跳过会留下孤儿 `currency/role/<id>.json`，产出后必须按本次产出集合清陈旧文件（否则覆盖率守卫条目数↔快照数失配）。
- **vendor 用稀疏检出，但「只留这三块」是有边界的判据，不是永久事实**：converter 只读 `ExcelOutput/`（`MODULE_SOURCES` 声明的 150/2317 张表，全站唯一事实源）+ `TextMap/`（13 语种语言包）+ `Config/ConfigCharacter/`（实体配置，由 `MonsterTemplateConfig.JsonConfig` / `AvatarConfig.JsonPath` 指针落地）；`Stages` / `Story` / `Config` 其余 **0 引用**，可丢弃。**坑位**：一旦新增模块引入别的目录（`Stages` / `Story` / `Config` 其他子目录 / 根级 Config json），必须在 `.github/workflows/data-sync.yml` 的 `git sparse-checkout set` 与 `.gitignore` 注释里**同步放宽**——否则 CI 里该文件「不存在」（`load_json` 抛 FileNotFound 被 `_load_optional`/`_maybe_load` 吞掉，只剩 running log 的 warning），产物静默缺数据而非报错。**判据**：`tests/test_incremental.py` 只校验静态 `EXCEL_DIR` 读取 ⊆ `MODULE_SOURCES`，**管不到**非 `ExcelOutput` 目录，故这三块的完整性只能靠「全量重跑产物与已提交数据逐字节一致」实测（1.38 GB 目录/188 MB 未用表已实测可丢，产物 0 diff）。`git clone --filter=blob:none --sparse` 下 `version.py` 的 `git log -1` 仍可用；`gen_catalog.py` 遍历的是 `ExcelOutput` 全部已在盘上的表，不受影响。

## 参考站与社群表格取证

- **参考站是前端渲染站，抓 HTML 拿不到条目真值**：须用 headless 逐档读渲染后文本（它只接受模板 ID 路由，实例 ID 返 404）；同一页 JSON 里可能并存两种口径（`boss_monster_id2` 是 extra、`event_id_list2.monster_list` 是战斗口径），页面显示后者。`hsr.nanoka.cc/boss/3020`
- **参考站条目落地前先找到承载它的上游表与字段**：对照站的「关卡效果」= `MonsterGuideConfig × MonsterGuideTag`（`TagList` → 名称 + 简述 + `ParameterList`），不是独立数据源；参考图 / 截图里的每一项也先过「上游有没有这个字段」——星启看板截图上的「通关目标：击败 N 个首领」在 `targets` 里无对应字段（全是 4 档 `TOTAL_SCORE` 分数），按「展示文本必须来自数据源」不落。
- **同名「机制」在两套表里，别互相套用**：末日幻影首领机制（首领特性 / 阶段）走 `MonsterGuideConfig × MonsterGuideTag`；异相仲裁的关卡机制词条（血嗜 / 洞穿 / 不屈…）走 `ChallengePeakConfig.TagList` / `ChallengePeakBossConfig.HardTagList` → **`MazeBuff`**（与王棋增益同一张表，名称 + 效果描述 + `ParamList` 俱全）。只取 `BuffName` 会把描述留在源表里、页面上就只剩一行无从解释的词条名。
- **社群表格只能逐行对表**：米游社《数据机制通论》与现行 vendor 存在不符行（组 3 ATK 文章 0.85 / vendor 0.70，vendor 全表无 0.85），整表照抄会把旧版本系数带进库；反查社群公式时只采纳能与仓内表逐字段对齐的部分。
- **游戏内教程 TextMap 是术语权威，优先于对照站与口述**：教程 hash `7039255158974959772` 把随难度追加的首领机制称「首领特性」（对照站标成关卡效果）；改术语要连字段、类型、渲染函数、section id 一起改，只改标题会被读成两套东西。
- **米游社 `content/info` 同 URL 有结构化与 OBC 预渲染 HTML 两种形态**：结构化字段为空 ≠ 无数据，须再查 HTML（`.obc-tmpl-character__trace__role` 里藏着 avatarId）。
- **判断某形态是否官方独立美术，用 CDN 探测而非猜测**：查 `monstermiddleicon/Monster_<id>.png` 与 `monsterfigure/Monster_<id>.png` 是否 404，并用 `MonsterTemplateConfig.MonsterName` 的中英名对照证实站内命名逐字一致。
- **`detail_id` 必须取模板 ID**：仓库内实例页 `202206017.json` 与模板页 `2022060.json` 并存，「页面文件存在」是伪证，须核外键归属。

## 表名与命名的反常事实

- **`AvatarExRankConfig`（奇缘星魂）字段名被混淆，且与「同名不同义」的表并排存在**：`PHFMCACHFIJ`=ID、`ACCJKGEKHKP`=AvatarID、`OENAMINOLLF`/`NMAHGFAPENI`=名称/描述键、`NNACKOBKFGE`=ParamList、`OLOIFNNLKJP`=图标、`PKBNJLOLPBM`=素材；映射只登记在 [转换器字段映射.md](../data/转换器字段映射.md)「奇缘星魂」节（唯一处）。同名的 `GridFightBackRoleExRank` 是货币战争侧的可读字段副本，**不是**同一张表、不能互为回退。`ODEKADIBFAO`/`NJNDLOFDBHB`/`OIBKPJEGPOK` 语义未定，别按相邻字段名猜。
- **这批新表的官方美术只有 nanoka 有**：`SpriteOutput/SkillIcons/Avatar/1204/SkillIcon_1204_ExRank01.png` 在 StarRailTextures 镜像实测 403/缺失，而 `static.nanoka.cc/assets/hsr/skillicons/…webp` 200；`UI/UI3D/Rank/…_{id}_ExRank_1.png` 在官方镜像 404（同目录仅 `_Rank_1..6`）。新增 public 资源须重启 dev server 才可命中（见 [build-deploy.md](build-deploy.md)）。
- **已知的「看似缺字段、实为设计」清单，别重复登记为漏转换**：光锥 `desc` 在多数命途上重复同一句专属说明（已判有意不渲染）、敌方 `figure` 字段全为空（故永远走 `monsterIconUrl` 回退取图，不是缺图）。
- **类型注释会与数据现状脱节**：`misc.ts` 注释写「星启无 wave」而三模式所有节点的 `monsters` 都带 `wave`；定字段规则前先全量列一遍取值分布，以数据为准。
- **vendor 没有 peak 排期表**：`ScheduleDataChallenge{Peak}` 不存在（只有 Maze / Story / Boss / Global），异相仲裁赛季恒无起止日期，`mazeStatus` 返回「未知」是正确行为——是数据缺口不是渲染 bug。
- **「战斗阶段」在上游是 `MonsterSkillConfig.PhaseList`，2026-10-16 起落 `phase_list`**：异相仲裁王棋 boss「反造物主，流溢之恨」的阶段专属技能（如只在中段可用的「神的冠冕将要粉碎」、只在末段可用的「烧尽神国，弃绝世界」）由该字段门控。判据与边界：①阶段号**从 1 起**，空表 = 无阶段门控（不落键），上游另有 1 条记为 `[0]` 是外键哨兵不是阶段（前端只认正数，否则渲染出「阶段 0」）；②实测 2289/2632 条怪物的技能**只吃阶段 1** ⇒ 展示端只在真跨 ≥2 阶段时才出阶段切换（否则给单阶段卡加一排 tab 是空话）；③**结构 ≠ 文案**：这层是「哪些技能在哪些阶段」，首领机制的阶段**文案**另走 `MonsterGuideConfig`；该 boss 在那张表（84 条）**零登记**，且 `maze_peak` **10 期全无 `boss_guides`**（末日幻影 22 期有），故它只有结构、没有阶段名与应对策略。另有两条易混：`monsters/*.json` 的 `phases` 是图鉴形态、非战斗阶段（见 [data-semantics.md](data-semantics.md)「`MonsterAtlasExtraPhase(s)`…」）；关卡「只有 1 只怪」也正常——`StageConfig.MonsterList = [{Monster0: …}]`，多阶段是**同一实体**战斗内形态切换，不是多只怪。
- **货币战争角色的 `equipment_id` 指向常规光锥（23059 / 23061），不是 CW 装备（350xxx / 352xxx）**：不能由此推出「新角色带出专属装备」。
- **备选队友槽的键是 `backup_list1..N`（按位编号、无数组字段可枚举）**：只收 `member_list` 会让备选槽名称永远落回退串 `#id`，图片正常、仅 `title` / `alt` 错且不报错。`loadLocalBuildNames`
- **wiki 技能标签映射漏项会静默丢技能**：`欢愉技` → `ElationDamage`、`忆灵技` / `忆灵天赋` → `Servant` / `ServantPassive`；新增 tag 必须同时改抓取侧映射表与前端查表键（`SkillsPanel` 按 `sk.type` 查表）。
- **「可选增强 + 失败静默」的链路必须产出覆盖报告**：按 `characters.json` 逐技能、与 `SkillsPanel` 同口径核对缺失类型与参考站侧原因，否则缺口无声累积。
- **抓取产物的「文案字段」也要按语言落地**：`skill_animations.json` 的 `title` 曾是 wiki 中文小标题，被前端同时用于**匹配技能**（`a.title === sk.name`）与**展示** ⇒ 非中文语言下既挂错技能又露中文。修法：抓取端命中官方技能名时写名称令牌 `$t:<hash>`（**未命中则一律不写**——中文原文比回落序号更差），并**由同一脚本产出该分组的 13 语言包**（值借用 `characters` 分组）——令牌按同分组包解析，缺包时界面直接显示 `$t:…` 且 `check-i18n-packs.mjs` 报缺包。
- **语言包质量要一条「只降不升」的棘轮**：同类泄漏在本仓复发过两次（`{NICKNAME}` 写成中文 568 处、货币战争属性名 2000+ 处），而既有守卫只看「键是否存在」⇒ 新写入的写死中文或缺词条回退中文一律静默通过。`tools/check-i18n-packs.mjs` 现按 `tools/i18n-han-baseline.json` 记录「非汉字语言包含汉字的条目数」，回涨即失败（`--write-baseline` 重写，只允许下调）。**按令牌键去重后计数**：索引包与详情包会重复收录同一键（`characters.index` 与 `characters`），按文件累加会把同一泄漏算两遍、让基线随分组变化漂移。**kr 基线偏高是合法的**：官方韩文自带汉字注音（`세검(細劍)`）。
- **合并语义要区分「身份」与「元数据」**：条目身份由 `url` 决定（媒体不变即同一条），`title` 属元数据、应随最新抓取更新；「既有优先」会让文案改造永远不生效（改标题那次实测踩到）。整表覆盖用 `--fresh`，代价是丢掉本轮 wiki 不再下发的条目（主角页实测少 6 条）。
- **抓取产物一律「读既有 → 按 key 取并集 → 写」**：覆盖须显式 `--fresh`，静默丢键比报错更危险。`public/data/cn/skill_animations.json`

## 产物形态与排查路径

- **轻形态与全量形态的字段差异要按产物回答，别猜页面**：`maze.json` 的层级敌方全部不带 `intro`，星启节点与 `maze_boss.json` / `maze_peak.json` 全带；期级合并列表必须走 `_lean_monster` 去掉 `wave` / `intro` / `skills`，只有单关卡才传 `full_monsters=True`。
- **「缺少某内容」可能落在数据两端，先分清「没产出」与「上游没有」**：`StageConfigData` 缺 `_BindingMazeBuff`（忘却之庭附加关）是上游未登记，末日幻影则是转换器整块没写；只从关卡取值在忘却之庭是恒空分支。
- **`StageConfig.MonsterList` 是配置预览，不是战斗内波次全集**：关卡声明 `StageConfigData._StageInfiniteGroup` 时（虚构叙事 215 关全量、异相仲裁 5 关、虚构叙事星启附加关 12 关；忘却之庭 1,199 关 / 末日幻影 168 关实测 0 条），战斗内「敌人被消灭后会不断补充」（教程 TextMap `1191649273845450124`）⇒ 该波实际怪种在 `StageInfiniteMonsterGroup.MonsterList`——那是**补位队列**（26 条里可能只有 4 个怪种，只有去重取怪种才可比）。**这类关卡的波次是「怪种集合」而不是「出场槽位」**（ADR 0056 决策 7/8，被游戏内节点预览截图推翻首版口径）：① 预览槽位按**首现序去重**——`MonsterList` 的槽位会重复（2026 第 1 波 `A,B,C,A,B` 五个槽位只 3 个怪种），游戏内每波每种敌人只出一格；② 剔除**占位美术模板**（判据 = `IconPath`/`RoundIconPath`/`ImagePath` 任一 basename 为 `Monster_Unknown.png`，实测恰 `8003060`「虚构集合体」+ `5013090`「破晓战队」两条）——它们是机制载具、上屏会显示别只怪的头像。两步都是**关卡级**的（不按「该波有没有队列」分期：46 个关卡 ∞ 组波数少于关卡波数），且**只在声明 ∞ 的关卡上做**。合并按关卡 `_Wave` 声明的波数**按位**；`∞ 波数 > 关卡波数` 时尾部不落 + warning（预判「∞ 波数就是波数」会造出游戏里没有的「第 N 波」；实测 16/23 例尾部是前波重复）。[ADR 0056](../adr/0056-波次并入无限造怪队列.md)
  - 反例警示一：`8003060`「虚构集合体」在整个 vendor 里 **0/99,393** 个 `StageConfig` 波次槽位、只出现在 140 个 ∞ 造怪组 —— 拿「波次名单里没有它」推「它不是战斗内的敌方」会得出相反结论。
  - 反例警示二：**「上游有这个字段」不等于「该上屏」**。`8003060` 是可被击杀的合法敌人（7 条 `MonsterDrop`）却没有任何独立美术（三条路径全是占位图、`icon` 借 8001010）⇒ 游戏内预览不显示它。判据落在**美术资源**上而不是「有没有掉落 / 有没有技能」，才能同时覆盖 `5013090` 这种没进任何 ∞ 队列的同类载具。
  - ∞ 表的 `MaxMonsterCount` / `ParamList` / `EliteGroup` 语义未验证（`MaxMonsterCount` 与队列长度并不总相等）⇒ 不消费、不硬列，同 `PHOIICMCGIH` 的处理纪律。
- **同版本上游会二次刷新 dump，联动角色（LD 表）的配置与技能表可能分批到齐**：4.8.0 的 `19bc5815`（build D17667796）已含 `AvatarConfigLD` / `AvatarRankConfigLD` 的 1514、1515，但 `AvatarSkillConfigLD` / `AvatarSkillTreeConfigLD` 尚无行 ⇒ 产物 `skills` / `skill_trees` 静默为空；同日后续提交 `1d1c113d`（build D17719561）才补齐。判据：`version.json` 能产出 ≠ 新角色数据完整；同步后若新角色 `skill_ids` 非空而 `skills` / `skill_trees` 为空，先重查上游是否有新提交再发版，不要直接上线「空技能」页。
- **`--only <模块子集>` 会写出「子集语言包」，不是合并**：语言包按本次跑过的模块累积键，`--only currency_catalog` 单跑后 `public/data/i18n/cn/currency.json` 从 5176 键掉到 1451 键（值全对、只是缺键），`git diff` 表现为整行重写。改完某组转换器要重跑时，跑**该产物分组的全部模块**（如 `--only currency,currency_catalog`），或重跑后 `git checkout -- public/data/i18n` 还原，禁止提交子集语言包。全量跑（不带 `--only`）会按本次分组清单删除各语言目录里的过期包（`skill_animations.index` 由抓取脚本产出，已在白名单）；带 `--only` 时不删，避免误删未参与本次转换的分组。
- **`group_of` 改动即全量重建**：语言包分组名写进文件名，改 `textpack.group_of`（或前端镜像 `packGroupOf`）会让所有旧包变成「过期包」——必须全量 `convert.py --force` 重生成并同步前端分组实现、`check-i18n-packs.mjs` 的 `groupOf`、相关单测，否则解析层按新分组取包恒 404。分片范围/分片数（`SHARD_DIRS` / `DETAIL_SHARD_MOD`）同理：改一项就要重跑并重写 `tools/i18n-han-baseline.json`（同一令牌键会在多个分片里重复出现，基线按 key 去重）。
- **删数据层兜底分支前，先用全量产物量该分支是否可达**：四份产物所有期的 `floor_details` / `tierce` / `levels` 无一期全空 ⇒ 固定条与其 `v-if` 兜底永不触发，属数据层已死的分支。
- **「重跑产物 vs 已提交产物」逐字节对比有三个恒定伪差异，先排除再下结论**：① `characters.json` / `light_cones.json` 的 `release_version` 由 `release_version.py` 读**上次产物自身**推导，临时输出目录为空时必然退化成 `''`（对比前先把这两份已提交文件预置进临时目录）；② `version.json` 的 `synced_at` / `build` 取自 vendor 的 git HEAD，本机 vendor 落后于已提交产物时会整体不同（对比时排除该文件）；③ `public/data/assets/**`（本地图标，**已移出结构层**，见 ADR 0052 修订注记）不由转换器产出，会以「已提交有、本次未产出」出现。三条排除干净后仍不一致才是真回归。
- **转换器里 `clean_text(resolve_text(...))` 是双洗，会静默吞掉文本的 TextMap 键**：`resolve_text` 默认已 `clean=True`，再包一层 `clean_text` 会把携带键的 `TextRef` 退化成普通 `str`（见 [ADR 0052](../adr/0052-多语言站点架构-路径前缀与语言包.md) 的令牌化）。`convert.py --tokens` 结束时打印的「结构层残留中文」清单里，凡 `text` / `desc` 字段成片出现且形如游戏模板（带 `#1[i]`）的，先查这类冗余二次加工与字符串拼接，不要先怀疑 TextMap 缺键。

- **联合模式保留旧值时必须配套「末尾清洗」**：`skill_animations.json` 的旧 `title`（wiki 中文小标题）会随「既有优先」一直留着，脚本末尾按不变量（`title` 只能是非令牌则删除）统一清洗后，结构层残留中文从 16 处降到 2 处（仅剩已登记的属性回退）。
- **`convert.py --only currency` 会重写 `public/data/i18n/*/currency.json`，但只收角色侧令牌**：`currency/` 语言包同时服务 `currency.py`（角色）、`currency_catalog.py`（装备 / 环境 / 策略 / 羁绊）与 `currency_seasons.py`（赛季名 / 简介），单独跑任一子集都会把其余模块的键从包里抹掉（如仅 `currency_catalog` 会丢 `seasons.json` 的 11 个键）⇒ 必须三模块同跑 `--only currency,currency_catalog,currency_seasons`；`check-i18n-packs.mjs` 会红，别等构建才发现。
- **S1/S2 的「主题玩法」不同构，别拿 S2 数据冒充 S1**：`GridFightChimeraInfo`（奇遇）/`GridFightSpotLight`（主角光环）是**仅 S2 有**的表（S1 冻结档也没有）；S1（零和博弈）的真实玩法是「对手阵营 / 赛季天赋 / 职级段位」。旧实现把三主题写死为「奇遇/光环/天赋」，导致 S1 主题板块空白。修法：`currency_seasons.py` 按通用—专属顺序产出 `camp → talent → division → encounter → spotlight`（缺项跳过），数据取 live dump 现有表——`GridFightCamp`+`GridFightCampSeason`（逐季阵营，S2 比 S1 多 3 家）、`GridFightSeasonTalent`、`GridFightDivisionLevelShow`。注意 `GridFightSeasonTalent` 逐季**覆盖**（冻结档是 S1=SeasonID1、live 是 S2，ID/标题同集），所以不必读冻结档。

