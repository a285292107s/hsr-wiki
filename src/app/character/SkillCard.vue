<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { elemLabel, skillTypeLabel } from '../../lib/enum-labels';
import type { CharacterData, Skill, SkillAnimEntry } from '../../services/types';
import { imgAttrs } from '../../lib/image';
import { fmtDesc, fmtToughness, skillIconUrl, iconUrl } from '../../lib/format';

import { extraTerms } from './utils';
import { skillDefaultLevel, skillLevelTable, skillMaxLevel, skillSourceLinks } from './sections-data';

import { labelText as t } from '../../lib/messages';



const props = defineProps<{
  sk: Skill;
  charId: string;
  charData: CharacterData | null;
  isChild?: boolean;
  childSkills?: Skill[];
  anchor?: string;
  parentLv?: number;
  animEntries?: SkillAnimEntry[] | null;
}>();

const maxLv = computed(() => skillMaxLevel(props.sk));
const lv = ref(skillDefaultLevel(props.sk));

function onSlider(e: Event): void {
  lv.value = Number((e.target as HTMLInputElement).value);
}
const fillPct = computed(() =>
  maxLv.value <= 1 ? 100 : ((lv.value - 1) / (maxLv.value - 1)) * 100,
);
const effLv = computed(() =>
  props.isChild ? Math.min(props.parentLv ?? 1, maxLv.value) : lv.value,
);

const MQ_MOBILE = '(max-width: 767px)';
const isMobile = ref(typeof window !== 'undefined' && window.matchMedia(MQ_MOBILE).matches);
let mq: MediaQueryList | null = null;
const onMq = (e: MediaQueryListEvent): void => { isMobile.value = e.matches; };
onMounted(() => {
  mq = window.matchMedia(MQ_MOBILE);
  isMobile.value = mq.matches;
  mq.addEventListener('change', onMq);
});
onBeforeUnmount(() => mq?.removeEventListener('change', onMq));

const descHtml = computed(() => {
  if (!props.sk.desc) return '-';
  const lvData = props.sk.level ? props.sk.level[String(effLv.value)] : null;
  const params = lvData ? lvData.param_list : [];
  return fmtDesc(props.sk.desc, params);
});

interface Metric {
  label: string;
  html: string;
}
const metrics = computed<Metric[]>(() => {
  const met: Metric[] = [];
  if (props.sk.sp_base != null) {
    met.push({ label: t('skill.energy'), html: String(props.sk.sp_base) });
  }
  if (props.sk.sp_need != null) {
    met.push({ label: t('skill.energyNeed'), html: String(props.sk.sp_need) });
  }
  const stType = props.sk.stance_damage_type;
  const stDisp = props.sk.stance_damage_display;
  if (stType && stDisp != null) {
    met.push({
      label: t('cwRole.stance'),
      html: `${elemLabel(stType)} ${stDisp ?? ''}`.trim(),
    });
  } else {
    const tough = fmtToughness(props.sk);
    if (tough) {
      met.push({ label: t('cwRole.stance'), html: tough });
    }
  }
  if (props.sk.bp_need != null && props.sk.bp_need > 0) {
    met.push({ label: t('catalog.charge.sp'), html: '-' + String(props.sk.bp_need) });
  }
  if (props.sk.bp_add != null && props.sk.bp_add > 0) {
    met.push({ label: t('catalog.charge.sp'), html: '+' + String(props.sk.bp_add) });
  }
  return met;
});

const needHtml = computed(() => {
  const raw = props.sk.skill_need;
  if (!raw) return '';
  const lvData = props.sk.level ? props.sk.level[String(effLv.value)] : null;
  return fmtDesc(raw, (lvData && lvData.param_list) || []);
});

const ratedLinks = computed(() => skillSourceLinks(props.sk, props.charData));

const linksOpen = ref(false);
const linksEverOpened = ref(false);
function toggleLinks(): void {
  linksOpen.value = !linksOpen.value;
  if (linksOpen.value) linksEverOpened.value = true;
}

const officialMaxLv = computed(() => props.sk.max_level ?? maxLv.value);

const typeName = computed(() => props.sk.type_name || skillTypeLabel(props.sk.type ?? '', ''));
const tagLabel = computed(() => props.sk.tag || '');
const icon = computed(() => skillIconUrl(props.sk, props.charId, props.charData));
const iconAttrs = computed(() => imgAttrs(icon.value));
const typeKey = computed(() => props.sk.type || '');

const terms = computed(() => extraTerms(props.sk));

const table = computed(() => skillLevelTable(props.sk));
const tableOpen = ref(false);
const tableEverOpened = ref(false);
function toggleTable(): void {
  tableOpen.value = !tableOpen.value;
  if (tableOpen.value) tableEverOpened.value = true;
}

const animOpen = ref(false);
const everOpened = ref(false);
const animIdx = ref(0);
const imgDone = ref(false);

function animSrc(entry: SkillAnimEntry): string {
  return entry.url.endsWith('.gif')
    ? `${entry.url}?x-oss-process=image%2Fformat%2Cwebp`
    : entry.url;
}

const myAnims = computed<SkillAnimEntry[]>(() => {
  const entries = props.animEntries;
  if (!entries || !entries.length) return [];
  const hasChildren = (props.childSkills?.length ?? 0) > 0;
  return hasChildren ? entries.slice(0, 1) : entries;
});

const childAnimMap = computed<Record<number, SkillAnimEntry[] | null>>(() => {
  const entries = props.animEntries;
  const children = props.childSkills;
  if (!entries || !children?.length) return {};
  const map: Record<number, SkillAnimEntry[] | null> = {};
  children.forEach((_, ci) => {
    const a = entries[ci + 1];
    if (a) map[ci] = [a];
  });
  return map;
});

const curAnim = computed(() =>
  myAnims.value[animIdx.value] ? animSrc(myAnims.value[animIdx.value]) : '',
);
function toggleAnim(): void {
  animOpen.value = !animOpen.value;
  if (animOpen.value) everOpened.value = true;
}
function selectAnim(i: number): void {
  if (i === animIdx.value) return;
  animIdx.value = i;
  imgDone.value = false;
}
function onImgLoad(): void { imgDone.value = true; }
</script>

<template>
  <div
    :class="isChild ? 'nk-skill nk-skill--child' : 'nk-skill'"
    :data-type="typeKey"
    :id="!isChild && anchor ? anchor : undefined"
  >
    <div class="nk-skill__body">
      <div v-if="!isMobile" class="nk-skill__rail">
        <img v-if="icon" class="nk-skill__icon" v-bind="iconAttrs" alt="">
      </div>
      <div class="nk-skill__content">
        <div class="nk-skill__title-row">
          <img v-if="isMobile && icon" class="nk-skill__icon" v-bind="iconAttrs" alt="">
          <div class="nk-skill__title">
            <span class="nk-skill__name">{{ sk.name }}</span>
            <span class="nk-skill__meta">
              <span class="nk-skill__type">{{ typeName }}</span>
              <span v-if="tagLabel" class="nk-skill__tag">{{ tagLabel }}</span>
            </span>
          </div>
          <div v-if="!isChild" class="nk-skill__slider">
            <span class="nk-slider__val">Lv.{{ lv }}<template v-if="officialMaxLv > 1">/{{ officialMaxLv }}</template></span>
            <input type="range" :min="maxLv <= 1 ? 0 : 1" :max="maxLv" :value="lv" :disabled="maxLv <= 1" :aria-label="t('skill.levelAria', { name: sk.name })" :style="{ '--fill': fillPct + '%' }" @input="onSlider">
          </div>
        </div>
        <div class="nk-skill__desc" v-html="descHtml"></div>
        <div v-if="needHtml" class="nk-skill__need">
          <span class="nk-skill__need-label">{{ t('skill.consume') }}</span>
          <span class="nk-skill__need-val" v-html="needHtml"></span>
        </div>
        <div v-if="metrics.length" class="nk-skill__metrics">
          <dl v-for="m in metrics" :key="m.label" class="nk-skill__metric">
            <dt>{{ m.label }}</dt><dd v-html="m.html"></dd>
          </dl>
        </div>
        <div v-if="terms.length" class="nk-skill__terms">
          <div v-for="t in terms" :key="t.name" class="nk-term">
            <span class="nk-term__name">{{ t.name }}</span>：{{ t.desc }}
          </div>
        </div>
        <div v-if="ratedLinks.length || myAnims.length || table" class="nk-skill__actions">
          <button
            v-if="ratedLinks.length"
            class="nk-skill__toggle"
            :class="{ open: linksOpen }"
            :aria-expanded="linksOpen"
            type="button"
            @click="toggleLinks"
          >
            <span class="arrow" aria-hidden="true">▶</span> {{ t(linksOpen ? 'skill.enhSourcesOpen' : 'skill.enhSources') }}
          </button>
          <button
            v-if="myAnims.length"
            class="nk-skill__toggle"
            :class="{ open: animOpen }"
            :aria-expanded="animOpen"
            type="button"
            @click="toggleAnim"
          >
            <span class="arrow" aria-hidden="true">▶</span> {{ t(animOpen ? 'skill.animOpen' : 'skill.anim') }}
          </button>
          <button
            v-if="table"
            class="nk-skill__toggle"
            :class="{ open: tableOpen }"
            :aria-expanded="tableOpen"
            type="button"
            @click="toggleTable"
          >
            <span class="arrow" aria-hidden="true">▶</span> {{ t(tableOpen ? 'skill.tableOpen' : 'skill.table') }}
          </button>
        </div>
        <div v-if="ratedLinks.length" class="nk-skill__links">
          <div class="nk-links-clip" :inert="!linksOpen" :class="{ open: linksOpen }">
            <div v-if="linksEverOpened" class="nk-links-inner">
              <div
                v-for="l in ratedLinks"
                :key="l.kind + l.num"
                class="nk-skill__link-item"
                :class="`nk-skill__link-item--${l.kind}`"
              >
                <div class="nk-skill__link-item-head">
                  <img
                    class="nk-skill__link-item-icon"
                    v-bind="imgAttrs(iconUrl(l.icon))"
                    :alt="l.name"
                  >
                  <span class="nk-skill__link-item-name">{{ l.name }}</span>
                </div>
                <div class="nk-skill__link-item-desc" v-html="l.descHtml"></div>
              </div>
            </div>
          </div>
        </div>
        <div v-if="myAnims.length" class="nk-skill__anim">
          <div class="nk-skill__anim-clip" :inert="!animOpen" :class="{ open: animOpen }">
            <div v-if="everOpened" class="nk-skill__anim-inner">
              <div v-if="myAnims.length > 1" class="nk-skill__anim-tabs">
                <button
                  v-for="(a, i) in myAnims"
                  :key="i"
                  type="button"
                  class="nk-skill__anim-tab"
                  :class="{ active: i === animIdx }"
                  @click="selectAnim(i)"
                >{{ a.title || `${i + 1}` }}</button>
              </div>
              <div class="nk-skill__anim-stage" :class="{ loaded: imgDone }">
                <img
                  v-if="curAnim"
                  class="nk-skill__anim-img"
                  v-bind="imgAttrs(curAnim)"
                  :alt="t('skill.animAlt', { name: sk.name })"
                  loading="lazy"
                  @load="onImgLoad"
                >
                <div v-if="animOpen && !imgDone" class="nk-skill__anim-ph"><span></span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="table" class="nk-skill__table-wrap">
        <div class="nk-table-clip" :inert="!tableOpen" :class="{ open: tableOpen }">
          <div v-if="tableEverOpened" class="nk-table-inner">
            <table class="nk-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th v-for="c in table.cols" :key="c">{{ c }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in table.rows"
                  :key="row.lv"
                  :class="{ 'nk-table--active': row.lv === effLv }"
                  :data-lv="row.lv"
                >
                  <td>Lv.{{ row.lv }}</td>
                  <td v-for="(cell, i) in row.cells" :key="i">{{ cell }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
    <SkillCard
      v-for="(c, ci) in childSkills || []"
      :key="c.id"
      :class="{ 'nk-skill--child-last': ci === (childSkills?.length ?? 0) - 1 }"
      :sk="c"
      :is-child="true"
      :parent-lv="lv"
      :char-id="charId"
      :char-data="charData"
      :anim-entries="childAnimMap[ci] || null"
    />
  </div>
</template>
