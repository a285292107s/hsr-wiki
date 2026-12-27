import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402

import convert  # noqa: E402
import textpack  # noqa: E402
import utils  # noqa: E402
from converters import endgame_catalog, monster_filter  # noqa: E402


CURRENCY = ["currency", "currency_catalog", "currency_seasons"]
ENDGAME = ["monsters", "monster_detail", "endgame", "endgame_catalog", "monster_filter"]


@pytest.fixture
def run_conversion(monkeypatch, tmp_path):
    monkeypatch.setattr(convert, "load_textmap", lambda: None)
    monkeypatch.setattr(convert, "load_state", dict)
    monkeypatch.setattr(convert, "update_state", lambda *_: None)
    monkeypatch.setattr(convert, "save_state", lambda *_: None)
    monkeypatch.setattr(convert, "codes", lambda: ["cn", "en"])
    monkeypatch.setattr(textpack, "load_language_textmap", lambda code: {
        key: f"{code}-{key}" for key in ("role", "trait", "season", "boss", "other", "item")
    })
    monkeypatch.setattr(utils, "_TEXT_TOKENS", False)
    monkeypatch.setattr(textpack, "_session", None)

    def run(folder, only=None):
        root = tmp_path / folder
        out = root / "cn"
        for module in (convert, utils, endgame_catalog, monster_filter):
            monkeypatch.setattr(module, "OUTPUT_DIR", out)
        monkeypatch.setattr(convert, "PACK_DIR", root / "i18n")
        monkeypatch.setattr(sys, "argv", ["convert.py"] + (["--only", only] if only else []))

        def save(key, path):
            utils.save_json({"name": textpack.TextRef(key, key)}, out / path)

        def save_season():
            name = textpack.composed_ref("season_name", lambda tm: tm["season"] + "!", "season!")
            utils.save_json({"name": name}, out / "currency/seasons.json")

        boss = {"id": 1, "icon": "boss.png", "name": textpack.token("boss")}
        other = {"id": 2, "icon": "other.png", "name": textpack.token("other")}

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
            "currency_seasons": save_season,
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
    assert partial == {path: data for path, data in full.items() if "/currency" in path}
    assert json.loads(partial["i18n/en/currency.json"]) == {
        "role": "en-role", "trait": "en-trait", "season_name": "en-season!",
    }


@pytest.mark.parametrize("only", ENDGAME)
def test_endgame_partial_matches_full(run_conversion, only):
    full = run_conversion("full")
    partial = run_conversion("partial", only)
    assert partial == {path: data for path, data in full.items() if "/maze" in path or "/monsters" in path}
    assert "cn/monsters/2.json" not in partial
    assert json.loads(partial["i18n/en/maze.catalog.index.json"]) == {"boss": "en-boss"}


def test_selection_keeps_registry_order_and_independent_modules():
    assert convert.token_modules(["endgame_guide"]) == ["endgame_guide"]
    assert convert.token_modules(["currency_seasons", "items", "monster_filter", "currency"]) == [
        "items", *ENDGAME, *CURRENCY,
    ]
