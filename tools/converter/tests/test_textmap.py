import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from textmap import clean_text, resolve_text  # noqa: E402

class TestCleanText:
    def test_nickname_placeholder(self):
        assert clean_text("{NICKNAME}的冒险") == "开拓者的冒险"

    def test_nickname_placeholder_from_textmap(self):
        table = {"4036035618718239522": "开拓者甲"}
        assert clean_text("{NICKNAME}的冒险", table) == "开拓者甲的冒险"

    def test_nickname_gender_variant_takes_first_branch(self):
        table = {"4036035618718239522": "{M#开拓者甲}{F#开拓者乙}"}
        assert clean_text("{NICKNAME}悖论", table) == "开拓者甲悖论"

    def test_nickname_missing_entry_falls_back_to_trailblazer(self):
        assert clean_text("{NICKNAME}的冒险", {}) == "开拓者的冒险"

    def test_space_placeholder(self):
        assert clean_text("你好{SPACE}世界") == "你好 世界"

    def test_ruby_tags_removed(self):
        assert clean_text("{RUBY_E#文本#}{RUBY_B#注音#}正文") == "正文"

    def test_ruby_tag_only_removed_keep_rest(self):
        assert clean_text("前{RUBY_B#xyz}后") == "前后"

    def test_property_label_replaced(self):
        assert clean_text("<property type=ExtraAttackAddedRatio>") == "攻击增幅"

    def test_property_label_from_textmap(self):
        table = {"12487213280167660625": "前台战力"}
        assert clean_text("<property type=ExtraFrontPowerAddedRatio>", table) == "前台战力"

    def test_property_without_official_entry_emits_placeholder(self):
        table = {"0": "unused"}
        assert clean_text("<property type=ExtraQuantumResonance>", table) == "{PROP:ExtraQuantumResonance}"
        assert clean_text("<property type=ExtraQuantumResonance>") == "{PROP:ExtraQuantumResonance}"
        assert clean_text("<property type=ExtraShieldAddedRatio>") == "{PROP:ExtraShieldAddedRatio}"


    def test_property_label_with_level_suffix(self):
        assert clean_text("<property type=ExtraHPAddedRatio2>") == "生命增幅"

    def test_property_unknown_type_fallback_to_basename(self):
        assert clean_text("<property type=ExtraUnknownThing3>") == "ExtraUnknownThing"

    def test_unknown_tags_removed(self):
        assert clean_text("a<i>斜体</i>b") == "a斜体b"

    def test_adjacent_properties_removed_when_shared_text_contains_label(self):
        text = "<property type=ExtraFrontPowerAddedRatio><property type=ExtraBackPowerAddedRatio>前后台强度提高"
        assert clean_text(text) == "前后台强度提高"

    def test_adjacent_properties_inserted_when_no_label_after(self):
        text = "<property type=ExtraFrontPowerAddedRatio><property type=ExtraBackPowerAddedRatio>提升"
        assert clean_text(text) == "前台强度/后台强度提升"

    def test_adjacent_single_property_not_grouped(self):
        text = "<property type=ExtraHPAddedRatio>提升"
        assert clean_text(text) == "生命增幅提升"

    def test_empty_and_none(self):
        assert clean_text("") == ""
        assert clean_text(None) == ""


class TestResolveText:
    def test_chinese_text_and_original_markup(self, monkeypatch):
        import textmap

        monkeypatch.setattr(textmap, "_text_map", {"111": "<color=#FFF>三月七</color>"})
        assert resolve_text({"Hash": 111}) == "三月七"
        assert resolve_text("111") == "三月七"
        assert resolve_text({"Hash": 111}, clean=False) == "<color=#FFF>三月七</color>"
        assert resolve_text({"Hash": 999}) == ""
        assert resolve_text("未登记的字面量") == "未登记的字面量"
