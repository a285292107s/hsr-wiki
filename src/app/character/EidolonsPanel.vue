<script setup lang="ts">
import { computed } from 'vue';
import SectionIndex from './SectionIndex.vue';
import { extraTerms } from './utils';
import { eidolonIconUrl, fmtDesc, iconUrl, itemIconUrl, itemName } from '../../lib/format';
import { imgAttrs } from '../../lib/image';
import { SECTION_IDX } from './sections';
import type { CharacterData, ItemDb, NameCache, SkillExtra } from '../../services/types';

import '../../styles/character-exrank.css';
import { translate } from '../i18n';

const t = translate;
const props = defineProps<{
  d: CharacterData;
  charId: string;
  nameCache: NameCache;
  itemDb: ItemDb;
}>();

interface EidolonCard {
  num: string;
  name: string;
  img: string;
  descHtml: string;
  terms: SkillExtra[];
}
const eidolons = computed<EidolonCard[]>(() => {
  const dd = props.d;
  return Object.entries(dd.ranks || {}).map(([num, rk]) => ({
    num,
    name: rk.name,
    img: eidolonIconUrl(props.charId, num),
    descHtml: fmtDesc(rk.desc, rk.param_list || []),
    terms: extraTerms(rk),
  }));
});

const EX_RANK_ANCHOR = 'nk-exrank';

const exRank = computed(() => props.d.ex_rank || null);
const exDescHtml = computed(() => {
  const ex = exRank.value;
  return ex ? fmtDesc(ex.desc, ex.param_list) : '';
});
const exMaterial = computed(() => {
  const mat = exRank.value && exRank.value.material;
  if (!mat || !mat.id) return null;
  const info = props.itemDb[String(mat.id)];
  return {
    icon: itemIconUrl(info && info.item_figure_icon_path),
    name: itemName(mat.id, props.nameCache, props.itemDb),
    num: mat.num || 1,
  };
});

function eidolonAnchor(num: string): string {
  return `nk-eidolon-${num}`;
}

const indexItems = computed(() =>
  eidolons.value.map((e) => ({ id: eidolonAnchor(e.num), label: e.name, note: `E${e.num}` })),
);
</script>

<template>
  <h2 class="nk-title"><span class="nk-title__idx">{{ SECTION_IDX.eidolons }}</span>EIDOLONS</h2>
  <SectionIndex v-if="indexItems.length > 1" :items="indexItems" :label="t('char.eidolonIndex')" />
  <div v-if="exRank" :id="EX_RANK_ANCHOR" class="nk-eidolon nk-eidolon--ex">
    <div class="nk-exrank__kicker">{{ exRank.title }}</div>
    <div class="nk-eidolon__head">
      <img
        class="nk-eidolon__icon nk-exrank__crest"
        v-bind="imgAttrs(iconUrl(exRank.icon))"
        alt=""
        loading="lazy"
      >
      <div class="nk-eidolon__info">
        <div class="nk-eidolon__meta">
          <span class="nk-eidolon__num">EX</span>
          <span class="nk-eidolon__name">{{ exRank.name }}</span>
          <span v-if="exRank.tag" class="nk-exrank__tag">{{ exRank.tag }}</span>
        </div>
        <div class="nk-skill__desc" v-html="exDescHtml"></div>
        <div v-if="exMaterial" class="nk-exrank__mat">
          <img class="nk-exrank__maticon" v-bind="imgAttrs(exMaterial.icon)" alt="" loading="lazy">
          <span class="nk-exrank__matname">{{ exMaterial.name }}</span>
          <span class="nk-exrank__matnum">×{{ exMaterial.num }}</span>
        </div>
      </div>
    </div>
  </div>
  <div
    v-for="e in eidolons"
    :key="e.num"
    :id="eidolonAnchor(e.num)"
    class="nk-eidolon"
  >
    <div class="nk-eidolon__head">
      <img class="nk-eidolon__icon" v-bind="imgAttrs(e.img)" :alt="e.name" loading="lazy">
      <div class="nk-eidolon__info">
        <div class="nk-eidolon__meta">
          <span class="nk-eidolon__num">E{{ e.num }}</span>
          <span class="nk-eidolon__name">{{ e.name }}</span>
        </div>
        <div class="nk-skill__desc" v-html="e.descHtml"></div>
        <div v-if="e.terms.length" class="nk-skill__terms">
          <div v-for="t in e.terms" :key="t.name" class="nk-term">
            <span class="nk-term__name">{{ t.name }}</span>：{{ t.desc }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
