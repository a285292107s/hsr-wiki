import argparse
import logging
import sys
import time
from pathlib import Path

if __name__ == "__main__" and sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[union-attr]

sys.path.insert(0, str(Path(__file__).resolve().parent))

from textmap import load_textmap
from utils import set_pretty, set_official_paths
from incremental import load_state, save_state, should_skip, update_state
from converters import paths, elements, items, properties
from converters import characters, character_detail
from converters import light_cones, light_cone_detail, relics, relic_affixes, monsters, endgame, endgame_catalog
from converters import monster_filter
from converters import endgame_guide
from converters import currency, currency_catalog, currency_seasons  # noqa: E402
from converters import achievements
from converters import monster_detail
from converters import voracity
from converters import version  # noqa: E402

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("converter")

MODULES: dict[str, list] = {
    "paths": [paths.convert],
    "elements": [elements.convert],
    "properties": [properties.convert],
    "items": [items.convert],
    "characters": [characters.convert],
    "character_detail": [character_detail.convert],
    "light_cones": [light_cones.convert],
    "light_cone_detail": [light_cone_detail.convert],
    "relics": [relics.convert, relics.convert_stories],
    "relic_affixes": [relic_affixes.convert],
    "monsters": [monsters.convert],
    "monster_detail": [monster_detail.convert],
    "voracity": [voracity.convert],
    "endgame": [endgame.convert],
    "endgame_guide": [endgame_guide.convert],
    "endgame_catalog": [endgame_catalog.convert_catalog],
    "monster_filter": [monster_filter.convert],
    "currency": [currency.convert],
    "currency_catalog": [currency_catalog.convert],
    "currency_seasons": [currency_seasons.convert],
    "achievements": [achievements.convert],
    "version": [version.convert],
}

ENDGAME_BATCH = frozenset({"monsters", "monster_detail", "endgame", "endgame_catalog", "monster_filter"})


def select_modules(selected: list[str]) -> list[str]:
    required = set(selected)
    if required.intersection(ENDGAME_BATCH):
        required.update(ENDGAME_BATCH)
    return [name for name in MODULES if name in required]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="TurnBasedGameData → 前端 JSON 转换工具")
    parser.add_argument(
        "--only",
        type=str,
        default="",
        help=f"运行指定模块（逗号分隔），自动补齐派生产物所需模块。可选: {', '.join(MODULES.keys())}",
    )
    parser.add_argument(
        "--pretty",
        action="store_true",
        help="输出缩进格式（调试用，默认紧凑）",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="强制全量重跑，忽略增量缓存",
    )
    parser.add_argument(
        "--official-icon-paths",
        action="store_true",
        help="图标路径输出官方 StarRailTextures 仓库相对路径（默认旧短路径 icon/xxx/yyy.png 格式）",
    )
    return parser.parse_args()

def main() -> None:
    args = parse_args()
    start = time.time()

    if args.pretty:
        set_pretty(True)
    if args.official_icon_paths:
        set_official_paths(True)
    if args.only:
        selected = [m.strip() for m in args.only.split(",") if m.strip()]
        unknown = [m for m in selected if m not in MODULES]
        if unknown:
            logger.error("未知模块: %s。可选: %s", unknown, ", ".join(MODULES.keys()))
            sys.exit(1)
        selected = select_modules(selected)
    else:
        selected = list(MODULES.keys())

    logger.info("=== 转换工具启动（%d 个模块）===", len(selected))

    load_textmap()

    state = load_state()
    pending = select_modules([name for name in selected if not should_skip(name, state, force=args.force)])
    skipped = [name for name in selected if name not in pending]

    stats: dict[str, float] = {}
    for name in pending:
        t0 = time.time()
        logger.info("--- %s ---", name)
        for fn in MODULES[name]:
            fn()
        stats[name] = time.time() - t0
        update_state(name, state)

    save_state(state)

    elapsed = time.time() - start
    logger.info("=== 转换完成 ===")
    logger.info("总耗时: %.1fs", elapsed)
    if skipped:
        logger.info("跳过（未变更）: %s", ", ".join(skipped))
    for name, dur in stats.items():
        logger.info("  %-20s %5.1fs", name, dur)

if __name__ == "__main__":
    main()
