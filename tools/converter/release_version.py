from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Iterable, Mapping, Sequence

logger = logging.getLogger("converter")

RELEASE_HISTORY = Path(__file__).with_name("release_history.json")

def load_release_history(module: str) -> dict[str, str]:
    versions: dict[str, str] = {}
    for row in json.loads(RELEASE_HISTORY.read_text(encoding="utf-8")):
        version = row["version"]
        if not re.fullmatch(r"\d+\.\d+", version) or not row["sources"]:
            raise ValueError(f"首发版本或公告来源无效: {version}")
        for item_id in row[module]:
            key = str(item_id)
            if key in versions:
                raise ValueError(f"{module} 首发记录重复: {key}")
            versions[key] = version
    return versions

def load_baseline_versions(path: Path) -> dict[str, str] | None:
    if not path.exists():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError(f"基线输出不可读，拒绝在无基线状态下重打版本号: {path}（{exc}）") from exc
    if not isinstance(data, list):
        raise ValueError(f"基线输出结构异常（应为列表）: {path}")

    baseline: dict[str, str] = {}
    for item in data:
        if not isinstance(item, dict) or item.get("id") is None:
            continue
        value = item.get("release_version", "")
        baseline[str(item["id"])] = value if isinstance(value, str) else ""
    return baseline

def tag_release_versions(
    current_ids: Iterable[int],
    baseline: Mapping[str, str] | None,
    current_version: str,
    *,
    confirmed: Mapping[str, str] | None = None,
) -> dict[str, str]:
    versions = dict(baseline or {})
    versions.update(confirmed or {})
    fallback = current_version if baseline is not None else ""
    return {str(i): versions.get(str(i), fallback) for i in current_ids}

def apply_release_versions(entries: Sequence[dict], versions: Mapping[str, str]) -> int:
    changed = 0
    for entry in entries:
        entry_id = entry.get("id")
        if entry_id is None:
            continue
        value = versions.get(str(entry_id), "")
        if entry.get("release_version") != value:
            changed += 1
        entry["release_version"] = value
    return changed
