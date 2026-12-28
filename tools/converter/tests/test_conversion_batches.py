import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402

import convert  # noqa: E402
import utils  # noqa: E402
from converters import endgame_catalog, monster_filter  # noqa: E402


CURRENCY = {
    "currency": "cn/currency/role.json",
    "currency_catalog": "cn/currency/traits.json",
    "currency_seasons": "cn/currency/seasons.json",
}
ENDGAME = ["monsters", "monster_detail", "endgame", "endgame_catalog", "monster_filter"]


@pytest.fixture
def run_conversion(monkeypatch, tmp_path):
    monkeypatch.setattr(convert, "load_textmap", lambda: None)
    monkeypatch.setattr(convert, "load_state", dict)
    monkeypatch.setattr(convert, "update_state", lambda *_: None)
    monkeypatch.setattr(convert, "save_state", lambda *_: None)

    def run(folder, only=None):
        root = tmp_path / folder
        out = root / "cn"
        for module in (endgame_catalog, monster_filter):
            monkeypatch.setattr(module, "OUTPUT_DIR", out)
        monkeypatch.setattr(sys, "argv", ["convert.py"] + (["--only", only] if only else []))

        def save(key, path):
            utils.save_json({"name": key}, out / path)

        boss = {"id": 1, "icon": "boss.png", "name": "首领"}
        other = {"id": 2, "icon": "other.png", "name": "普通敌人"}

        def save_details():
            save("boss", "monsters/1.json")
            save("other", "monsters/2.json")

        def save_endgame():
            for name in ("maze", "maze_extra", "maze_boss", "maze_peak"):
                utils.save_json({"1": {"id": 1, "monsters": [boss]}}, out / f"{name}.json")

        producers = {
            "items": lambda: save("item", "items.json"),
            "currency": lambda: save("role", "currency/role.json"),
            "currency_catalog": lambda: save("trait", "currency/traits.json"),
            "currency_seasons": lambda: save("赛季", "currency/seasons.json"),
            "monsters": lambda: utils.save_json([boss, other], out / "monsters.json"),
            "monster_detail": save_details,
            "endgame": save_endgame,
            "endgame_catalog": endgame_catalog.convert_catalog,
            "monster_filter": monster_filter.convert,
        }
        monkeypatch.setattr(convert, "MODULES", {
            name: [producers[name]] for name in convert.MODULES if name in producers
        })
        convert.main()
        return {file.relative_to(root).as_posix(): file.read_bytes() for file in root.rglob("*.json")}

    return run


@pytest.mark.parametrize("only", CURRENCY)
def test_currency_partial_matches_full(run_conversion, only):
    full = run_conversion("full")
    partial = run_conversion("partial", only)
    assert partial == {CURRENCY[only]: full[CURRENCY[only]]}
    assert json.loads(full["cn/currency/seasons.json"]) == {"name": "赛季"}


@pytest.mark.parametrize("only", ENDGAME)
def test_endgame_partial_matches_full(run_conversion, only):
    full = run_conversion("full")
    partial = run_conversion("partial", only)
    assert partial == {path: data for path, data in full.items() if "/maze" in path or "/monsters" in path}
    assert "cn/monsters/2.json" not in partial
    assert "首领" in partial["cn/maze.catalog.json"].decode("utf8")


def test_selection_keeps_registry_order_and_independent_modules():
    assert convert.select_modules(["endgame_guide"]) == ["endgame_guide"]
    assert convert.select_modules(["currency_seasons", "items", "monster_filter", "currency"]) == [
        "items", *ENDGAME, "currency", "currency_seasons",
    ]


def test_changed_endgame_regenerates_filtered_monsters(run_conversion, monkeypatch):
    monkeypatch.setattr(convert, "should_skip", lambda name, state, force: name != "endgame")
    output = run_conversion("changed")
    assert "cn/monsters/1.json" in output
    assert "cn/monsters/2.json" not in output
    assert "cn/maze.catalog.json" in output
