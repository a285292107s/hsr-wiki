import json
import logging
import os
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

from config import ICON_PATH_MAP, OFFICIAL_ICON_RULES

logger = logging.getLogger("converter")

COMPACT_OUTPUT = True

_USE_OFFICIAL_PATHS = False


def set_pretty(enabled: bool) -> None:
    global COMPACT_OUTPUT
    COMPACT_OUTPUT = not enabled

def set_official_paths(enabled: bool) -> None:
    global _USE_OFFICIAL_PATHS
    _USE_OFFICIAL_PATHS = enabled

@lru_cache(maxsize=32)
def load_json(filepath: Path) -> Any:
    with open(filepath, encoding="utf-8") as f:
        return json.load(f)

def save_json(data: Any, filepath: Path) -> None:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    tmp = filepath.with_suffix(filepath.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        if COMPACT_OUTPUT:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, filepath)
    logger.info("已保存 %s（%s 条）", filepath, len(data) if isinstance(data, (list, dict)) else "?")

def unwrap_value(obj: Any) -> Any:
    if isinstance(obj, dict):
        if len(obj) == 1 and "Value" in obj:
            return obj["Value"]
        return {k: unwrap_value(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [unwrap_value(item) for item in obj]
    return obj

def _try_official_path(source_path: str) -> Optional[str]:
    if not source_path:
        return None
    for src_prefix, rule_fn in OFFICIAL_ICON_RULES.items():
        if source_path.startswith(src_prefix):
            filename = source_path[len(src_prefix):]
            result = rule_fn(filename)
            if result is not None:
                return result
            break
    return None

def map_icon_path(source_path: str) -> str:
    if not source_path:
        return ""
    if _USE_OFFICIAL_PATHS:
        official = _try_official_path(source_path)
        if official is not None:
            return official
    for src_prefix, dst_prefix in ICON_PATH_MAP.items():
        if source_path.startswith(src_prefix):
            return dst_prefix + source_path[len(src_prefix):]
    logger.warning("无法映射图片路径: %s", source_path)
    return source_path

def sort_by_id(data: list, key: str = "id") -> list:
    return sorted(data, key=lambda x: x.get(key, 0))
