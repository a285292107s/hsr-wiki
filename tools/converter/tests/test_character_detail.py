import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402

from converters import character_detail as cd  # noqa: E402

@pytest.fixture(autouse=True)
def setup_textmap(monkeypatch):
    import textmap
    monkeypatch.setattr(textmap, "_text_map", {})

class TestBuildSkills:
    def test_levels_grouped_and_sorted(self):
        data = [
            {"SkillID": 1, "Level": 3, "AttackType": "Normal", "ParamList": [{"Value": 3}]},
            {"SkillID": 1, "Level": 1, "AttackType": "Normal", "ParamList": [{"Value": 1}]},
        ]
        result = cd._build_skills(data, [1], 1001)
        assert list(result["1"]["level"].keys()) == ["1", "3"]
        assert result["1"]["level"]["1"]["param_list"] == [1]
        assert result["1"]["level"]["3"]["param_list"] == [3]

    def test_hideinui_filtered_except_assist(self):
        hidden = {"SkillID": 2, "Level": 1, "AttackType": "Normal", "HideInUI": True}
        assist = {"SkillID": 3, "Level": 1, "AttackType": "Assist", "HideInUI": True}
        result = cd._build_skills([hidden, assist], [2, 3], 1001)
        assert "2" not in result
        assert "3" in result

    def test_internal_trigger_keys_filtered(self):
        data = [{"SkillID": 4, "Level": 1, "AttackType": "Normal", "SkillTriggerKey": "Skill31"}]
        assert cd._build_skills(data, [4], 1001) == {}

    def test_skill_type_from_trigger_key(self):
        data = [{"SkillID": 5, "Level": 1, "AttackType": "", "SkillTriggerKey": "Skill03"}]
        result = cd._build_skills(data, [5], 1001)
        assert result["5"]["type"] == "Ultra"

    def test_skill_type_fallback_to_attack_type(self):
        data = [{"SkillID": 6, "Level": 1, "AttackType": "BPSkill", "SkillTriggerKey": ""}]
        result = cd._build_skills(data, [6], 1001)
        assert result["6"]["type"] == "BPSkill"

    def test_sp_unwrapped(self):
        data = [{"SkillID": 7, "Level": 1, "AttackType": "Normal", "SPBase": {"Value": 30}}]
        result = cd._build_skills(data, [7], 1001)
        assert result["7"]["sp_base"] == 30

    def test_tag_resolved_from_skill_tag(self):
        import textmap
        textmap._text_map["100001"] = "单攻"
        data = [{"SkillID": 8, "Level": 1, "AttackType": "Normal", "SkillTag": {"Hash": 100001}}]
        result = cd._build_skills(data, [8], 1001)
        assert result["8"]["tag"] == "单攻"

    def test_tag_none_when_skill_tag_missing(self):
        data = [{"SkillID": 9, "Level": 1, "AttackType": "Normal"}]
        result = cd._build_skills(data, [9], 1001)
        assert result["9"]["tag"] is None

    def test_unknown_trigger_no_attack_type_outputs_none(self):
        data = [{"SkillID": 140805, "Level": 1, "AttackType": "", "SkillTriggerKey": "SkillP02"}]
        result = cd._build_skills(data, [140805], 1001)
        assert result["140805"]["type"] is None

    def test_unknown_trigger_falls_back_to_attack_type(self):
        data = [{"SkillID": 141508, "Level": 1, "AttackType": "Normal", "SkillTriggerKey": "Skill11"}]
        result = cd._build_skills(data, [141508], 1001)
        assert result["141508"]["type"] == "Normal"

    def test_audit_fields_output(self):
        import textmap
        textmap._text_map["300001"] = "#5点【新蕊】"
        data = [{
            "SkillID": 20, "Level": 1, "AttackType": "Normal",
            "MaxLevel": 10,
            "StanceDamageType": "Fire",
            "StanceDamageDisplay": 10,
            "SkillNeed": {"Hash": 300001},
            "SPNeed": {"Value": 100},
            "RatedRankID": [101402],
            "RatedSkillTreeID": [1014103],
        }]
        result = cd._build_skills(data, [20], 1001)
        s = result["20"]
        assert s["max_level"] == 10
        assert s["stance_damage_type"] == "Fire"
        assert s["stance_damage_display"] == 10
        assert s["skill_need"] == "#5点【新蕊】"
        assert s["sp_need"] == 100
        assert s["rated_rank_id"] == [101402]
        assert s["rated_skill_tree_id"] == [1014103]

    def test_audit_fields_null_when_missing(self):
        data = [{"SkillID": 21, "Level": 1, "AttackType": "Normal"}]
        result = cd._build_skills(data, [21], 1001)
        s = result["21"]
        assert s["max_level"] is None
        assert s["stance_damage_type"] is None
        assert s["stance_damage_display"] is None
        assert s["skill_need"] is None
        assert s["sp_need"] is None
        assert s["rated_rank_id"] is None
        assert s["rated_skill_tree_id"] is None

    def test_skill_icon_mapped(self):
        data = [{"SkillID": 30, "Level": 1, "AttackType": "Normal",
                 "SkillIcon": "SpriteOutput/SkillIcons/Avatar/30/SkillIcon_30_Normal02.png"}]
        result = cd._build_skills(data, [30], 1001)
        assert result["30"]["icon"] == "icon/skill/Avatar/30/SkillIcon_30_Normal02.png"

    def test_skill_icon_pseudo_dir_normalized(self):
        data = [{"SkillID": 1100501, "Level": 1, "AttackType": "Normal",
                 "SkillIcon": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_Normal.png"}]
        result = cd._build_skills(data, [1100501], 1005)
        assert result["1100501"]["icon"] == "icon/skill/Avatar/1005/SkillIcon_1005_Normal.png"

    def test_cross_id_reference_kept(self):
        data = [{"SkillID": 800201, "Level": 1, "AttackType": "Normal",
                 "SkillIcon": "SpriteOutput/SkillIcons/Avatar/8001/SkillIcon_8001_Normal.png"}]
        result = cd._build_skills(data, [800201], 8002)
        assert result["800201"]["icon"] == "icon/skill/Avatar/8001/SkillIcon_8001_Normal.png"

class TestBuildServantSkills:
    def test_no_filter_and_servant_type(self):
        data = [{"SkillID": 10, "Level": 1, "AttackType": "Servant", "HideInUI": True}]
        result = cd._build_servant_skills(data, [10], 1001)
        assert "10" in result
        assert result["10"]["type"] == "Servant"

    def test_order_follows_skill_ids(self):
        data = [
            {"SkillID": 12, "Level": 1, "AttackType": "Normal"},
            {"SkillID": 11, "Level": 1, "AttackType": "Normal"},
        ]
        result = cd._build_servant_skills(data, [11, 12], 1001)
        assert list(result.keys()) == ["11", "12"]

    def test_missing_skill_skipped(self):
        assert cd._build_servant_skills([], [99], 1001) == {}

    def test_tag_resolved_from_skill_tag(self):
        import textmap
        textmap._text_map["200001"] = "群攻"
        data = [{"SkillID": 13, "Level": 1, "AttackType": "Servant", "SkillTag": {"Hash": 200001}}]
        result = cd._build_servant_skills(data, [13], 1001)
        assert result["13"]["tag"] == "群攻"

    def test_skill_icon_mapped(self):
        data = [{"SkillID": 14, "Level": 1, "AttackType": "Servant",
                 "SkillIcon": "SpriteOutput/SkillIcons/Avatar/1414/SkillIcon_11414_Servant.png"}]
        result = cd._build_servant_skills(data, [14], 1414)
        assert result["14"]["icon"] == "icon/skill/Avatar/1414/SkillIcon_11414_Servant.png"

    def test_audit_fields_same_structure(self):
        data = [{"SkillID": 14, "Level": 1, "AttackType": "Servant", "SPNeed": {"Value": 110}}]
        result = cd._build_servant_skills(data, [14], 1001)
        s = result["14"]
        assert s["sp_need"] == 110
        assert s["max_level"] is None
        assert s["stance_damage_type"] is None
        assert s["rated_rank_id"] is None

class TestBuildRanks:
    def test_keyed_by_rank_number(self):
        data = [{"RankID": 1001, "Rank": 2, "Name": "二魂", "Param": [{"Value": 5}]}]
        result = cd._build_ranks(data, [1001], 1001)
        assert "2" in result
        assert result["2"]["id"] == 1001
        assert result["2"]["param_list"] == [5]

    def test_unrelated_ranks_skipped(self):
        data = [{"RankID": 9999, "Rank": 1, "Name": ""}]
        assert cd._build_ranks(data, [1001], 1001) == {}

    def test_rank_icon_pseudo_dir_normalized(self):
        data = [{"RankID": 1100501, "Rank": 1, "Name": "",
                 "IconPath": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_Rank1.png"}]
        result = cd._build_ranks(data, [1100501], 1005)
        assert result["1"]["icon"] == "icon/skill/Avatar/1005/SkillIcon_1005_Rank1.png"

class TestBuildStats:
    def test_stages_ordered_by_max_level(self):
        data = [
            {"AvatarID": 1001, "MaxLevel": 80, "HPBase": {"Value": 1000}},
            {"AvatarID": 1001, "MaxLevel": 20, "HPBase": {"Value": 200}},
        ]
        result = cd._build_stats(data, 1001)
        assert list(result.keys()) == ["0", "1"]
        assert result["0"]["hp_base"] == 200
        assert result["1"]["hp_base"] == 1000

    def test_other_avatar_ignored(self):
        data = [{"AvatarID": 2001, "MaxLevel": 20, "HPBase": {"Value": 1}}]
        assert cd._build_stats(data, 1001) == {}

class TestBuildRelics:
    def test_match_avatar(self):
        data = [{"AvatarID": 1001, "Set4IDList": [1, 2]}]
        result = cd._build_relics(data, 1001)
        assert result["set4_id_list"] == [1, 2]

    def test_no_match_returns_empty(self):
        assert cd._build_relics([{"AvatarID": 2001}], 1001) == {}

class TestNormalizeTreeIcon:
    def test_pseudo_dir_normalized(self):
        icon = "icon/skill/Avatar/11005/SkillIcon_11005_1.png"
        assert cd._normalize_tree_icon(icon, 1005) == "icon/skill/Avatar/1005/SkillIcon_1005_1.png"

    def test_source_path_pseudo_dir_normalized(self):
        icon = "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_Normal.png"
        assert cd._normalize_tree_icon(icon, 1005) == \
            "SpriteOutput/SkillIcons/Avatar/1005/SkillIcon_1005_Normal.png"

    def test_other_cross_id_kept(self):
        icon = "icon/skill/Avatar/8001/SkillIcon_8001_1.png"
        assert cd._normalize_tree_icon(icon, 8002) == icon

    def test_servant_icon_kept(self):
        icon = "SpriteOutput/SkillIcons/Avatar/1402/SkillIcon_11402_Servant01.png"
        assert cd._normalize_tree_icon(icon, 1402) == icon

    def test_empty_and_non_skill_kept(self):
        assert cd._normalize_tree_icon("", 1005) == ""
        other = "icon/path/Warrior.png"
        assert cd._normalize_tree_icon(other, 1005) == other

class TestOfficialIconPathsNormalization:
    @pytest.fixture(autouse=True)
    def official_paths(self, monkeypatch):
        import utils
        monkeypatch.setattr(utils, "_USE_OFFICIAL_PATHS", True)

    def test_skill_pseudo_dir_normalized(self):
        data = [{"SkillID": 1100501, "Level": 1, "AttackType": "Normal",
                 "SkillIcon": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_Normal.png"}]
        result = cd._build_skills(data, [1100501], 1005)
        assert result["1100501"]["icon"] == "skillicons/avatar/1005/SkillIcon_1005_Normal.png"

    def test_rank_pseudo_dir_normalized(self):
        data = [{"RankID": 1100501, "Rank": 1, "Name": "",
                 "IconPath": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_Rank1.png"}]
        result = cd._build_ranks(data, [1100501], 1005)
        assert result["1"]["icon"] == "skillicons/avatar/1005/SkillIcon_1005_Rank1.png"

    def test_skill_tree_pseudo_dir_normalized(self):
        data = [{"AvatarID": 1005, "AnchorType": "Point01", "Level": 1, "PointID": 11005101,
                 "PointName": {}, "ParamList": [], "EnhancedID": 1,
                 "IconPath": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_1.png"}]
        result = cd._build_skill_trees(data, 1005, enhanced_id=1)
        assert result["Point01"]["1"]["icon"] == "skillicons/avatar/1005/SkillIcon_1005_1.png"

class TestBuildMemosprite:
    def test_owner_base_mapping(self):
        data = [{"ServantID": 11001, "ServantName": {}, "SkillIDList": []}]
        result = cd._build_memosprite(data, [], 1001)
        assert result is not None
        assert result["skills"] == {}

    def test_trailblazer_pair_ownership(self):
        data = [{"ServantID": 18007, "ServantName": {}, "SkillIDList": []}]
        assert cd._build_memosprite(data, [], 8007) is not None
        assert cd._build_memosprite(data, [], 8008) is not None

    def test_wrong_owner_returns_none(self):
        data = [{"ServantID": 11001, "ServantName": {}, "SkillIDList": []}]
        assert cd._build_memosprite(data, [], 1002) is None

class TestBuildSkillTreesEnhancedFilter:
    def test_base_only_by_default(self):
        data = [
            {"AvatarID": 1005, "AnchorType": "Point01", "Level": 1,
             "PointID": 1005001, "PointName": {}, "ParamList": []},
            {"AvatarID": 1005, "AnchorType": "Point01", "Level": 1,
             "PointID": 11005001, "PointName": {}, "ParamList": [], "EnhancedID": 1},
        ]
        result = cd._build_skill_trees(data, 1005)
        node = result["Point01"]["1"]
        assert node["point_id"] == 1005001

    def test_enhanced_id_isolates_enhanced_rows(self):
        data = [
            {"AvatarID": 1005, "AnchorType": "Point01", "Level": 1,
             "PointID": 1005001, "PointName": {}, "ParamList": []},
            {"AvatarID": 1005, "AnchorType": "Point01", "Level": 1,
             "PointID": 11005001, "PointName": {}, "ParamList": [], "EnhancedID": 1},
        ]
        result = cd._build_skill_trees(data, 1005, enhanced_id=1)
        node = result["Point01"]["1"]
        assert node["point_id"] == 11005001

    def test_other_avatar_ignored(self):
        data = [{"AvatarID": 1006, "AnchorType": "Point01", "Level": 1,
                 "PointID": 1006001, "PointName": {}, "ParamList": []}]
        assert cd._build_skill_trees(data, 1005) == {}

class TestBuildEnhanced:
    def _config(self):
        enhanced_config = [{
            "AvatarID": 1005, "EnhancedID": 1, "SPNeed": {"Value": 120},
            "SkillList": [1100501], "RankIDList": [1100501],
        }]
        hint_data = [{
            "AvatarID": 1005, "EnhancedID": 1, "EnhancedDescNum": 2,
            "EnhancedDesc1": {"Hash": 5001}, "EnhancedDesc2": {"Hash": 5002},
        }]
        skill_config = [{"SkillID": 1100501, "Level": 1, "AttackType": "Normal",
                         "ParamList": [], "SkillName": {},
                         "SkillIcon": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_Normal.png"}]
        rank_config = [{"RankID": 1100501, "Rank": 1, "Name": "", "Param": [],
                        "IconPath": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_Rank1.png"}]
        tree_config = [{"AvatarID": 1005, "AnchorType": "Point01", "Level": 1,
                        "PointID": 11005101, "PointName": {}, "ParamList": [],
                        "EnhancedID": 1,
                        "IconPath": "SpriteOutput/SkillIcons/Avatar/11005/SkillIcon_11005_1.png"}]
        return enhanced_config, hint_data, skill_config, rank_config, tree_config

    def test_enhanced_icons_normalized_to_own_id(self):
        cfg = self._config()
        bundle = cd._build_enhanced(*cfg, 1005)["1"]
        assert bundle["skills"]["1100501"]["icon"] == "icon/skill/Avatar/1005/SkillIcon_1005_Normal.png"
        assert bundle["ranks"]["1"]["icon"] == "icon/skill/Avatar/1005/SkillIcon_1005_Rank1.png"
        assert bundle["skill_trees"]["Point01"]["1"]["icon"] == "icon/skill/Avatar/1005/SkillIcon_1005_1.png"

    def test_bundle_shape_and_fields(self):
        import textmap
        textmap._text_map["5001"] = "战技可以使所有攻击目标的持续伤害立即额外触发1次伤害"
        textmap._text_map["5002"] = "追加攻击的可触发次数增加"
        cfg = self._config()
        result = cd._build_enhanced(*cfg, 1005)
        assert result is not None
        bundle = result["1"]
        assert "1100501" in bundle["skills"]
        assert "1" in bundle["ranks"]
        assert bundle["skill_trees"]["Point01"]["1"]["point_id"] == 11005101
        assert bundle["descs"] == [
            "战技可以使所有攻击目标的持续伤害立即额外触发1次伤害",
            "追加攻击的可触发次数增加",
        ]
        assert bundle["sp_need"] == 120
        assert bundle["skill_ids"] == [100501]
        assert bundle["rank_ids"] == [100501]

    def test_registry_ids_normalized_to_base(self):
        """登记清单落的是 base id：角标判定比对 rank.id（base），前端 buildCompare 反推加强 id。"""
        cfg = self._config()
        bundle = cd._build_enhanced(*cfg, 1005)["1"]
        assert 1100501 not in bundle["skill_ids"]
        assert 1100501 not in bundle["rank_ids"]
        for base in bundle["skill_ids"] + bundle["rank_ids"]:
            assert base == 100501
        assert cd._ENHANCED_ID_OFFSET == 1_000_000

    def test_desc_clean_variant_keeps_color_tags(self, monkeypatch):
        import textmap
        textmap._text_map["5001"] = "技能变为基于<color=#f29e38ff>生命上限</color>造成伤害"
        textmap._text_map["5002"] = "队伍生命值降低时，<unbreak>#1[i]%</unbreak>暴击伤害提高"
        monkeypatch.setattr(
            textmap, "clean_text",
            lambda text, _tm=None: text.replace("<unbreak>", "").replace("</unbreak>", ""),
        )
        enhanced_config = [{
            "AvatarID": 1005, "EnhancedID": 1, "SPNeed": {"Value": 120},
            "SkillList": [], "RankIDList": [],
        }]
        hint_data = [{"AvatarID": 1005, "EnhancedID": 1, "EnhancedDescNum": 2,
                      "EnhancedDesc1": {"Hash": 5001}, "EnhancedDesc2": {"Hash": 5002}}]
        descs = cd._build_enhanced(enhanced_config, hint_data, [], [], [], 1005)["1"]["descs"]
        assert descs == [
            "技能变为基于<color=#f29e38ff>生命上限</color>造成伤害",
            "队伍生命值降低时，#1[i]%暴击伤害提高",
        ]

    def test_no_enhancement_returns_none(self):
        assert cd._build_enhanced([], [], [], [], [], 1005) is None

    def test_other_avatar_skipped(self):
        cfg = self._config()
        assert cd._build_enhanced(*cfg, 1006) is None

    def test_desc_missing_entries_skipped(self):
        import textmap
        textmap._text_map["5001"] = "有效描述"
        enhanced_config = [{
            "AvatarID": 1005, "EnhancedID": 1, "SPNeed": {"Value": 120},
            "SkillList": [], "RankIDList": [],
        }]
        hint_data = [{"AvatarID": 1005, "EnhancedID": 1, "EnhancedDescNum": 2,
                      "EnhancedDesc1": {"Hash": 5001}, "EnhancedDesc2": {"Hash": 9999}}]
        result = cd._build_enhanced(enhanced_config, hint_data, [], [], [], 1005)
        assert result["1"]["descs"] == ["有效描述"]


class TestBuildExRank:
    def _row(self, avatar_id=1204, item_id=131204, item_num=1):
        return {
            "PHFMCACHFIJ": avatar_id * 100 + 1,
            "ACCJKGEKHKP": avatar_id,
            "AGOHEFBOPNO": {"Hash": 7001},
            "OENAMINOLLF": f"AvatarExRankName_{avatar_id}01",
            "NMAHGFAPENI": f"AvatarExRankDesc_{avatar_id}01",
            "NNACKOBKFGE": [{"Value": 1}, {"Value": 2.4}],
            "OLOIFNNLKJP": f"SpriteOutput/SkillIcons/Avatar/{avatar_id}/SkillIcon_{avatar_id}_ExRank01.png",
            "PKBNJLOLPBM": {"ItemID": item_id, "ItemNum": item_num},
        }

    def _fill_textmap(self):
        import textmap
        import xxhash
        textmap._text_map["7001"] = "强化"
        textmap._text_map[str(cd._EX_RANK_TITLE_HASH)] = "奇缘星魂"
        textmap._text_map[str(xxhash.xxh64("AvatarExRankName_120401").intdigest())] = "万钧入盏，风静灯明"
        textmap._text_map[str(xxhash.xxh64("AvatarExRankDesc_120401").intdigest())] = (
            "【神君】攻击段数上限提高<unbreak>#6[i]</unbreak>层"
        )

    def test_fields_mapped(self):
        self._fill_textmap()
        result = cd._build_ex_rank([self._row()], 1204)
        assert result == {
            "id": 120401,
            "title": "奇缘星魂",
            "tag": "强化",
            "name": "万钧入盏，风静灯明",
            "desc": "【神君】攻击段数上限提高<unbreak>#6[i]</unbreak>层",
            "param_list": [1, 2.4],
            "icon": "icon/skill/Avatar/1204/SkillIcon_1204_ExRank01.png",
            "material": {"id": 131204, "num": 1},
        }

    def test_picks_row_of_given_avatar(self):
        self._fill_textmap()
        rows = [self._row(1213, 131213), self._row(1204)]
        assert cd._build_ex_rank(rows, 1204)["material"]["id"] == 131204
        assert cd._build_ex_rank(rows, 1213)["material"]["id"] == 131213

    def test_missing_avatar_returns_none(self):
        self._fill_textmap()
        assert cd._build_ex_rank([self._row()], 1102) is None

    def test_empty_config_returns_none(self):
        assert cd._build_ex_rank([], 1204) is None

    def test_material_num_defaults_to_one(self):
        self._fill_textmap()
        row = self._row()
        row["PKBNJLOLPBM"] = {"ItemID": 131204}
        assert cd._build_ex_rank([row], 1204)["material"]["num"] == 1
