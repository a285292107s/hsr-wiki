<script setup lang="ts">
import { computed, ref } from 'vue';
import CompareDescriptions from './CompareDescriptions.vue';
import { skillDefaultLevel, skillMaxLevel } from './sections-data';
import { elemLabel, skillTypeLabel } from '../../lib/enum-labels';
import { imgAttrs } from '../../lib/image';
import { fmtDesc, skillIconUrl, fmtToughness } from '../../lib/format';

import type { CharacterData, Skill } from '../../services/types';
import type { SkillDiff } from '../../lib/compare';

import { labelText as t } from '../../lib/messages';

const props = defineProps<{
  diff: SkillDiff;
  charId: string;
  charData: CharacterData | null;
}>();

const maxLv = computed(() => Math.max(1, skillMaxLevel(props.diff.base), skillMaxLevel(props.diff.enh)));
const lv = ref(skillDefaultLevel(props.diff.enh));
function onSlider(e: Event): void {
  lv.value = Number((e.target as HTMLInputElement).value);
}
const fillPct = computed(() =>
  maxLv.value <= 1 ? 100 : ((lv.value - 1) / (maxLv.value - 1)) * 100,
);

function sideHtml(sk: Skill | undefined): string {
  if (!sk || !sk.desc) return '—';
  const lvData = sk.level ? sk.level[String(lv.value)] : null;
  if (!lvData) return '—';
  return fmtDesc(sk.desc, lvData.param_list);
}
const baseHtml = computed(() => sideHtml(props.diff.base));
const enhHtml = computed(() => sideHtml(props.diff.enh));


const typeName = computed(() => props.diff.enh.type_name || skillTypeLabel(props.diff.enh.type ?? '', ''));
const tagChanged = computed(() => props.diff.kinds.includes('tag'));
const icon = computed(() => skillIconUrl(props.diff.base, props.charId, props.charData));
const typeKey = computed(() => props.diff.enh.type || '');

interface MetricDiff { label: string; base: string; enh: string }
const metricDiffs = computed<MetricDiff[]>(() => {
  const { base: b, enh: e, kinds } = props.diff;
  const out: MetricDiff[] = [];
  const has = (k: SkillDiff['kinds'][number]): boolean => kinds.includes(k);
  const fmt = (v: number | null | undefined): string => (v == null ? '—' : String(v));
  const fmtTough = (sk: Skill): string => {
    const stType = sk.stance_damage_type;
    const stDisp = sk.stance_damage_display;
    if (stType && stDisp != null) return `${elemLabel(stType)} ${stDisp}`.trim();
    return fmtToughness(sk) || '—';
  };
  if (has('sp_base')) out.push({ label: t('skill.energy'), base: fmt(b.sp_base), enh: fmt(e.sp_base) });
  if (has('stance_damage_display') || has('show_stance_list')) {
    out.push({ label: t('cwRole.stance'), base: fmtTough(b), enh: fmtTough(e) });
  }
  const fmtBP = (v: number | null | undefined): string => {
    if (v == null) return '—';
    return v === -1 ? t('skill.noCost') : '-' + String(v);
  };
  if (has('bp_need')) out.push({ label: t('catalog.charge.sp'), base: fmtBP(b.bp_need), enh: fmtBP(e.bp_need) });
  return out;
});
</script>

<template>
  <div class="nk-skill" :data-type="typeKey">
    <div class="nk-skill__body nk-skill__content">
      <div class="nk-skill__title-row">
        <img v-if="icon" class="nk-skill__icon" v-bind="imgAttrs(icon)" alt="">
        <div class="nk-skill__title">
          <h3 class="nk-skill__name">{{ diff.enh.name }}</h3>
          <span class="nk-skill__meta">
            <span class="nk-skill__type">{{ typeName }}</span>
            <span v-if="!tagChanged && diff.enh.tag" class="nk-skill__tag">{{ diff.enh.tag }}</span>
          </span>
        </div>
        <div class="nk-skill__slider">
          <span class="nk-slider__val">Lv.{{ lv }}<template v-if="maxLv > 1">/{{ maxLv }}</template></span>
          <input type="range" :min="maxLv <= 1 ? 0 : 1" :max="maxLv" :value="lv" :disabled="maxLv <= 1" :aria-label="t('skill.levelAria', { name: diff.enh.name })" :style="{ '--fill': fillPct + '%' }" @input="onSlider">
        </div>
      </div>
      <div v-if="metricDiffs.length" class="nk-cmp-metrics">
        <dl v-for="m in metricDiffs" :key="m.label" class="nk-cmp-metric">
          <dt>{{ m.label }}</dt>
          <dd>
            <span class="nk-cmp__orig-text">{{ m.base }}</span>
            <span class="nk-cmp__arrow">→</span>
            <span class="nk-cmp__enh-text">{{ m.enh }}</span>
          </dd>
        </dl>
      </div>
      <CompareDescriptions
        :base-html="baseHtml"
        :enh-html="enhHtml"
        :base-tag="tagChanged ? diff.base.tag || '' : ''"
        :enh-tag="tagChanged ? diff.enh.tag || '' : ''"
      />
    </div>
  </div>
</template>
