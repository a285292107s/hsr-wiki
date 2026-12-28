<script setup lang="ts">
import { computed } from 'vue';
import { extraTerms } from './utils';
import { fmtBonus } from './sections-data';
import { elementIconUrl, fmtDesc, iconUrl, pathIconUrl } from '../../lib/format';
import { cdnSrc, imgAttrs } from '../../lib/image';
import { PROP_ICON } from '../../lib/constants';
import { elemLabel, pathLabel, propLabel } from '../../lib/enum-labels';
import SectionTitle from './SectionTitle.vue';
import { hasBonusNodes, hasProfile, hasTalentNodes } from './sections';
import type { CharacterData, SkillExtra, SkillTree } from '../../services/types';

import { labelText as t } from '../../lib/messages';

type OverviewSection = 'profile' | 'talents';

const props = withDefaults(
  defineProps<{
    d: CharacterData;
    sections?: OverviewSection[];
  }>(),
  { sections: () => ['profile', 'talents'] },
);

const rarity = computed(() => Number(props.d.rarity?.match(/\d+$/)?.[0] ?? 0));
const cast = computed(() => {
  const va = props.d.chara_info?.va;
  if (!va) return [];
  return [
    { label: t('char.cv.zh'), value: va.chinese },
    { label: t('char.cv.ja'), value: va.japanese },
    { label: t('char.cv.ko'), value: va.korean },
    { label: t('char.cv.en'), value: va.english },
  ].map(({ label, value }) => ({
    label,
    credits: (value ?? '').replace(/\\n/g, '\n').replace(/\u00a0/g, ' ')
      .split(/\s*\/\s*|\n+/).map(part => part.trim()).filter(Boolean),
  })).filter(row => row.credits.length);
});

interface AttrBonus { name: string; v: string; icon: string }

function aggregateBonuses(
  trees: Record<string, Record<string, SkillTree>> | undefined,
): Map<string, { name: string; sum: number }> {
  const agg = new Map<string, { name: string; sum: number }>();
  if (!trees) return agg;
  for (const tree of Object.values(trees)) {
    for (const node of Object.values(tree)) {
      if (!node.status_add_list) continue;
      for (const s of node.status_add_list) {
        const cur = agg.get(s.property_type);
        if (cur) cur.sum += s.value;
        else agg.set(s.property_type, { name: s.name, sum: s.value });
      }
    }
  }
  return agg;
}

const attrBonuses = computed<AttrBonus[]>(() => {
  const agg = aggregateBonuses(props.d.skill_trees);
  return [...agg.entries()].map(([type, b]) => {
    const key = PROP_ICON[type];
    return {
      name: propLabel(type, b.name && b.name !== '{}' ? b.name : type),
      v: fmtBonus(type, b.sum),
      icon: key ? cdnSrc('trace', `Icon${key}.webp`) : '',
    };
  });
});

interface Ability {
  pointId: number | null;
  name: string;
  icon: string;
  descHtml: string;
  idx: number;
  terms: SkillExtra[];
}
const abilities = computed<Ability[]>(() => {
  const dd = props.d;
  if (!dd.skill_trees) return [];
  const list: SkillTree[] = [];
  Object.values(dd.skill_trees).forEach((tree) => {
    const n = tree['1'] || tree[Object.keys(tree)[0]];
    if (n && n.point_name && n.point_desc) list.push(n);
  });
  return list.map((ab, idx) => {
    return {
      pointId: ab.point_id ?? null,
      name: ab.point_name as string,
      icon: ab.icon ? iconUrl(ab.icon) : '',
      descHtml: fmtDesc(ab.point_desc, ab.param_list || []),
      idx,
      terms: extraTerms(ab),
    };
  });
});
</script>

<template>
  <template v-if="props.sections.includes('profile') && hasProfile(props.d)">
    <SectionTitle section="profile" />
    <div class="nk-profile">
      <section v-if="d.chara_info?.camp || d.base_type || d.damage_type || rarity">
        <h3>{{ t('char.profileBasic') }}</h3>
        <dl>
          <div v-if="d.chara_info?.camp">
            <dt>{{ t('catalog.filter.camp') }}</dt>
            <dd>{{ d.chara_info.camp }}</dd>
          </div>
          <div v-if="d.base_type">
            <dt>{{ t('catalog.filter.path') }}</dt>
            <dd><img v-bind="imgAttrs(pathIconUrl(d.base_type))" alt="" loading="lazy">{{ pathLabel(d.base_type) }}</dd>
          </div>
          <div v-if="d.damage_type">
            <dt>{{ t('char.combatType') }}</dt>
            <dd><img v-bind="imgAttrs(elementIconUrl(d.damage_type))" alt="" loading="lazy">{{ elemLabel(d.damage_type) }}</dd>
          </div>
          <div v-if="rarity">
            <dt>{{ t('catalog.filter.rarity') }}</dt>
            <dd :data-rarity="rarity">
              <span aria-hidden="true">{{ '★'.repeat(rarity) }}</span>
              <span class="nk-sr-only">{{ rarity }}</span>
            </dd>
          </div>
        </dl>
      </section>
      <section v-if="cast.length">
        <h3>{{ t('char.profileCast') }}</h3>
        <dl>
          <div v-for="row in cast" :key="row.label">
            <dt>{{ row.label }}</dt>
            <dd>
              <span v-for="(credit, i) in row.credits" :key="i" class="nk-profile__credit">{{ credit }}</span>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  </template>
  <template v-if="props.sections.includes('talents')">
    <SectionTitle section="talents" />
    <template v-if="hasTalentNodes(props.d)">
      <h3 class="nk-trace-title">{{ t('char.sec.talents') }}</h3>
      <div
        v-for="ab in abilities"
        :key="ab.pointId ?? ab.name"
        class="nk-ability"
      >
        <img v-if="ab.icon" class="nk-ability__icon" v-bind="imgAttrs(ab.icon)" alt="">
        <h4 class="nk-ability__title">
          {{ ab.name }}
          <span class="nk-ability__num" aria-hidden="true">{{ String(ab.idx + 1).padStart(2, '0') }}</span>
          <span class="nk-sr-only">{{ t('char.bonusAbility', { n: ab.idx + 1 }) }}</span>
        </h4>
        <div class="nk-skill__desc" v-html="ab.descHtml"></div>
        <div v-if="ab.terms.length" class="nk-skill__terms">
          <div v-for="t in ab.terms" :key="t.name" class="nk-term">
            <span class="nk-term__name">{{ t.name }}</span>：{{ t.desc }}
          </div>
        </div>
      </div>
    </template>
    <template v-if="hasBonusNodes(props.d)">
      <h3 class="nk-trace-title">{{ t('char.sec.bonuses') }}</h3>
      <dl class="nk-bonus-grid">
        <div v-for="b in attrBonuses" :key="b.name" class="nk-bonus">
          <dt class="nk-bonus__name">
            <img v-if="b.icon" class="nk-bonus__icon" v-bind="imgAttrs(b.icon)" alt="" loading="lazy">
            {{ b.name }}
          </dt>
          <dd class="nk-bonus__val">{{ b.v }}</dd>
        </div>
      </dl>
    </template>
  </template>
</template>
