<script setup lang="ts">
import { computed } from 'vue';
import CompareDescriptions from './CompareDescriptions.vue';
import CompareSkillCard from './CompareSkillCard.vue';
import { buildCompare } from '../../lib/compare';
import { imgAttrs } from '../../lib/image';
import { escHtml, fmtDesc, iconUrl, eidolonIconUrl } from '../../lib/format';
import { propLabel } from '../../lib/enum-labels';
import { fmtBonus } from './sections-data';
import SectionTitle from './SectionTitle.vue';
import type { CharacterData, SkillTree } from '../../services/types';
import type { CompareResult, RankDiff, TreeDiff } from '../../lib/compare';

import { labelText as t } from '../../lib/messages';



const props = withDefaults(
  defineProps<{
    base: CharacterData | null;
    enhKey: string | null;
    charId: string;
    sections?: string[];
  }>(),
  { sections: () => ['skills', 'eidolons', 'talents'] },
);

const cmp = computed<CompareResult>(() =>
  props.enhKey ? buildCompare(props.base, props.enhKey) : { skills: [], ranks: [], trees: [], spChanged: false },
);

interface RankCard {
  diff: RankDiff;
  num: string;
  name: string;
  img: string;
  baseHtml: string;
  enhHtml: string;
  nameChanged: boolean;
}
const rankCards = computed<RankCard[]>(() =>
  cmp.value.ranks.map((d) => ({
    diff: d,
    num: d.key,
    name: d.enh.name,
    img: eidolonIconUrl(props.charId, d.key),
    baseHtml: fmtDesc(d.base.desc, d.base.param_list || []),
    enhHtml: fmtDesc(d.enh.desc, d.enh.param_list || []),
    nameChanged: d.base.name !== d.enh.name,
  })),
);

interface TreeCard {
  diff: TreeDiff;
  name: string;
  baseName: string;
  icon: string;
  baseHtml: string;
  enhHtml: string;
  nameChanged: boolean;
  levelLabel: string;
}
function treeHtml(node: SkillTree): string {
  const bonuses = (node.status_add_list ?? []).map(({ property_type, name, value }) => {
    const label = propLabel(property_type, name || node.point_name || '—');
    return `${escHtml(label)} <span class="hl">${fmtBonus(property_type, value)}</span>`;
  });
  return [fmtDesc(node.point_desc, node.param_list || []), ...bonuses].filter(Boolean).join('<br>') || '—';
}

const treeCards = computed<TreeCard[]>(() =>
  cmp.value.trees.map((d) => ({
    diff: d,
    name: d.enh.point_name || d.base.point_name || d.anchor,
    baseName: d.base.point_name || d.anchor,
    icon: (d.base.icon || d.enh.icon) ? iconUrl(d.base.icon || d.enh.icon || '') : '',
    baseHtml: treeHtml(d.base),
    enhHtml: treeHtml(d.enh),
    nameChanged: d.base.point_name !== d.enh.point_name,
    levelLabel: d.level === '1' ? '' : `Lv.${d.level}`,
  })),
);

const spNote = computed<string | null>(() => {
  if (!cmp.value.spChanged || !props.base) return null;
  const geed = props.base.enhanced?.[props.enhKey || '']?.sp_need ?? null;
  return `${props.base.sp_need ?? '—'} → ${geed ?? '—'}`;
});
</script>

<template>
  <template v-if="sections.includes('skills')">
    <SectionTitle section="skills"><span class="nk-cmp-count">{{ t('cmp.changedCount', { n: cmp.skills.length }) }}</span></SectionTitle>
    <div v-if="spNote" class="nk-cmp-spnote">{{ t('cmp.spNote', { v: spNote }) }}</div>
    <template v-if="cmp.skills.length">
      <CompareSkillCard
        v-for="d in cmp.skills"
        :key="d.id"
        :diff="d"
        :char-id="charId"
        :char-data="base"
      />
    </template>
    <div v-else class="nk-cmp-empty">{{ t('cmp.noChange') }}</div>
  </template>

  <template v-if="sections.includes('eidolons')">
    <SectionTitle section="eidolons"><span class="nk-cmp-count">{{ t('cmp.changedCount', { n: cmp.ranks.length }) }}</span></SectionTitle>
    <template v-if="rankCards.length">
      <div
        v-for="c in rankCards"
        :key="c.num"
        class="nk-cmp-rank"
      >
        <div class="nk-cmp-rank__head">
          <img class="nk-cmp-rank__icon" v-bind="imgAttrs(c.img)" alt="" loading="lazy">
          <h3 class="nk-cmp-rank__meta">
            <span class="nk-cmp-rank__num">E{{ c.num }}</span>
            <span class="nk-cmp-rank__name">
              <template v-if="c.nameChanged">
                <span class="nk-cmp__orig-text">{{ c.diff.base.name }}</span>
                <span class="nk-cmp__arrow">→</span>
                <span class="nk-cmp__enh-text">{{ c.name }}</span>
              </template>
              <template v-else>{{ c.name }}</template>
            </span>
          </h3>
        </div>
        <CompareDescriptions :base-html="c.baseHtml" :enh-html="c.enhHtml" />
      </div>
    </template>
    <div v-else class="nk-cmp-empty">{{ t('cmp.noChange') }}</div>
  </template>

  <template v-if="sections.includes('talents')">
    <SectionTitle section="talents"><span class="nk-cmp-count">{{ t('cmp.changedCount', { n: cmp.trees.length }) }}</span></SectionTitle>
    <template v-if="treeCards.length">
      <div
        v-for="c in treeCards"
        :key="c.diff.anchor + '|' + c.diff.level"
        class="nk-cmp-tree"
      >
        <div class="nk-skill__title-row">
          <img v-if="c.icon" class="nk-skill__icon" v-bind="imgAttrs(c.icon)" alt="">
          <div class="nk-skill__title">
            <h3 class="nk-skill__name">
              <template v-if="c.nameChanged">
                <span class="nk-cmp__orig-text">{{ c.baseName }}</span>
                <span class="nk-cmp__arrow">→</span>
                <span class="nk-cmp__enh-text">{{ c.name }}</span>
              </template>
              <template v-else>{{ c.name }}</template>
            </h3>
            <span class="nk-skill__tag">{{ c.diff.kinds.includes('status_add_list') ? t('char.sec.bonuses') : t('cmp.talentsTag') }}<template v-if="c.levelLabel"> · {{ c.levelLabel }}</template></span>
          </div>
        </div>
        <CompareDescriptions :base-html="c.baseHtml" :enh-html="c.enhHtml" />
      </div>
    </template>
    <div v-else class="nk-cmp-empty">{{ t('cmp.noChange') }}</div>
  </template>
</template>

