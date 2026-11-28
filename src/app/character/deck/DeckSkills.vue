<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CdnImage from '../../components/CdnImage.vue';
import { fmtDesc } from '../../../lib/format';
import { skillIconUrl } from '../../../lib/icons';
import { skillTypeLabel } from '../../../lib/enum-labels';
import type { Skill } from '../../../services/types';
import type { SkillFamily } from '../../../lib/skill-family';
import type { CharAbility, CharBonus } from '../sections-data';
import { translate } from '../../i18n';
import '../../../styles/character-deck-skills.css';

const t = translate;

const props = defineProps<{
  skills: SkillFamily[];
  memoSkills: Skill[];
  memoName: string;
  spNeed?: number | null;
  charId: string;
  abilities: CharAbility[];
  bonuses: CharBonus[];
}>();

const tab = ref<'char' | 'memo' | 'trace'>('char');
const skillPick = ref(0);
const memoPick = ref(0);
const tracePick = ref(0);
const rows = computed<Skill[]>(() => (tab.value === 'memo' ? props.memoSkills : props.skills.map((g) => g.main)));
const pick = computed(() => (tab.value === 'memo' ? memoPick.value : skillPick.value));
const picked = computed<Skill | null>(() => rows.value[pick.value] || null);
const total = computed(() => rows.value.length);
const ordinal = computed(() => String(pick.value + 1).padStart(2, '0'));
const totalNo = computed(() => String(total.value).padStart(2, '0'));
const trace = computed<CharAbility | null>(() => props.abilities[tracePick.value] || null);
const traceNo = computed(() => String(tracePick.value + 1).padStart(2, '0'));
const traceTotal = computed(() => String(props.abilities.length).padStart(2, '0'));
const energy = computed(() => props.spNeed ?? picked.value?.sp_need ?? '—');

watch(() => props.skills.length, (n) => {
  if (skillPick.value > n - 1) skillPick.value = Math.max(n - 1, 0);
});

watch(() => props.memoSkills.length, (n) => {
  if (!n && tab.value === 'memo') tab.value = 'char';
  if (memoPick.value > n - 1) memoPick.value = Math.max(n - 1, 0);
});

watch(() => props.abilities.length, (n) => {
  if (!n && tab.value === 'trace') tab.value = 'char';
  if (tracePick.value > n - 1) tracePick.value = Math.max(n - 1, 0);
});
function select(i: number): void {
  if (tab.value === 'memo') memoPick.value = i;
  else skillPick.value = i;
}

function stance(sk: Skill): number | null {
  const list = sk.show_stance_list || [];
  const v = list.find((n) => Number(n) > 0);
  return v == null ? null : Number(v);
}

function descHtml(sk: Skill): string {
  const lv = sk.max_level && sk.level ? sk.level[String(sk.max_level)] : undefined;
  return fmtDesc(sk.desc, (lv && lv.param_list) || []);
}

function iconOf(sk: Skill): string {
  return tab.value === 'memo' ? '' : skillIconUrl(sk, props.charId, null);
}

function typeOf(sk: Skill): string {
  return skillTypeLabel(sk.type || '', sk.type_name || '');
}

function metaOf(sk: Skill): string {
  const st = stance(sk);
  return [sk.tag, st == null ? '' : String(st)].filter(Boolean).join(' · ');
}
</script>

<template>
  <section class="nk-deck__scr nk-deck__scr--skills">
    <aside class="nk-dside">
      <div class="nk-dside__h"><h2>{{ t('catalog.sig.skills') }}</h2><span>02</span></div>

      <div class="nk-dsk__pick">
        <div class="nk-dsk__tabs">
          <button
            type="button"
            class="nk-dsk__tab"
            :class="{ 'is-on': tab === 'char' }"
            :aria-pressed="tab === 'char'"
            @click="tab = 'char'"
          >
            {{ t('char.deck.owner') }} <b>{{ skills.length }}</b>
          </button>
          <button
            v-if="memoSkills.length"
            type="button"
            class="nk-dsk__tab"
            :class="{ 'is-on': tab === 'memo' }"
            :aria-pressed="tab === 'memo'"
            @click="tab = 'memo'"
          >
            {{ t('char.deck.memo') }} <b>{{ memoSkills.length }}</b>
          </button>
          <button
            v-if="abilities.length"
            type="button"
            class="nk-dsk__tab"
            :class="{ 'is-on': tab === 'trace' }"
            :aria-pressed="tab === 'trace'"
            @click="tab = 'trace'"
          >
            {{ t('char.deck.trace') }} <b>{{ abilities.length }}</b>
          </button>
          <span v-if="tab === 'memo' && memoName" class="nk-dsk__tabsnote">{{ memoName }}</span>
        </div>

        <div v-if="tab !== 'trace'" class="nk-dsk__idx">
          <button
            v-for="(sk, i) in rows"
            :key="sk.id"
            type="button"
            class="nk-dsk__row"
            :class="{ 'is-hot': pick === i }"
            :aria-pressed="pick === i"
            @click="select(i)"
          >
            <span class="nk-dsk__rowno">{{ String(i + 1).padStart(2, '0') }}</span>
            <CdnImage v-if="iconOf(sk)" class="nk-dsk__rowic" :src="iconOf(sk)" alt="" />
            <span class="nk-dsk__rowmain">
              <span class="nk-dsk__rowtype">{{ typeOf(sk) }}</span>
              <span class="nk-dsk__rowname">{{ sk.name }}</span>
            </span>
            <span class="nk-dsk__rowmeta">
              <span class="nk-dsk__rowlv">Lv.{{ sk.max_level || '—' }}</span>
              <span v-if="metaOf(sk)" class="nk-dsk__rowtag">{{ metaOf(sk) }}</span>
            </span>
          </button>
        </div>

        <div v-else class="nk-dtalents" role="group" :aria-label="t('char.deck.trace')">
          <button
            v-for="(ab, i) in abilities"
            :key="ab.pointId ?? i"
            type="button"
            class="nk-dtal"
            :class="{ 'is-hot': tracePick === i }"
            :aria-pressed="tracePick === i"
            @click="tracePick = i"
          >
            <span class="nk-dtal__no">{{ String(i + 1).padStart(2, '0') }}</span>
            <CdnImage v-if="ab.icon" class="nk-dtal__ic" :src="ab.icon" alt="" />
            <span class="nk-dtal__main">
              <span class="nk-dtal__name">{{ ab.name }}</span>
              <span class="nk-dtal__desc" v-html="ab.descHtml" aria-hidden="true"></span>
            </span>
          </button>
        </div>
      </div>
    </aside>

    <div class="nk-dwall nk-dsk">
      <template v-if="tab === 'trace' && trace">
        <div class="nk-dsub nk-dsk__kick">
          <span class="nk-dsk__ktype">{{ t('char.deck.trace') }}</span>
          <em>{{ traceNo }} / {{ traceTotal }}</em>
        </div>

        <div class="nk-dsk__stage">
          <div :key="trace.pointId ?? trace.idx" class="nk-dsk__info">
            <h3 class="nk-dsk__name">{{ trace.name }}</h3>
            <div class="nk-dsk__prose-wrap">
              <p class="nk-dsk__prose" v-html="trace.descHtml"></p>
            </div>

            <div v-if="bonuses.length" class="nk-dbonus nk-dbonus--trace">
              <div class="nk-dbonus__h">{{ t('char.sec.bonuses') }} <span class="nk-dbonus__k">{{ bonuses.length }}</span></div>
              <ul class="nk-dbonus__list">
                <li v-for="b in bonuses" :key="b.type" class="nk-dbonus__row">
                  <span class="nk-dbonus__lab">
                    <CdnImage v-if="b.icon" class="nk-dbonus__ic" :src="b.icon" alt="" />
                    <span class="nk-dbonus__n">{{ b.name }}</span>
                  </span>
                  <span class="nk-dbonus__v">{{ b.value }}</span>
                </li>
              </ul>
            </div>
          </div>
          <div
            :key="trace.pointId ?? trace.idx"
            class="nk-dsk__plate"
            :class="{ 'is-typographic': !trace.icon }"
            aria-hidden="true"
          >
            <div class="nk-dsk__frame">
              <CdnImage v-if="trace.icon" class="nk-dsk__art" :src="trace.icon" alt="" />
              <span class="nk-dsk__frame-type">{{ t('char.deck.trace') }}</span>
              <span class="nk-dsk__artno">{{ traceNo }}</span>
            </div>
          </div>
        </div>

      </template>

      <template v-else-if="picked">
        <div class="nk-dsub nk-dsk__kick">
          <span class="nk-dsk__ktype">{{ typeOf(picked) }}</span>
          <span v-if="picked.tag" class="nk-dsk__ktag">{{ picked.tag }}</span>
          <em>{{ ordinal }} / {{ totalNo }}</em>
        </div>

        <div class="nk-dsk__stage">
          <div :key="picked.id" class="nk-dsk__info">
            <h3 class="nk-dsk__name">{{ picked.name }}</h3>
            <div class="nk-dsk__prose-wrap">
              <p class="nk-dsk__prose" v-html="descHtml(picked)"></p>
            </div>
            <dl class="nk-dsk__bar">
              <div class="nk-dsk__cell"><dt>{{ t('char.deck.level') }}</dt><dd>{{ picked.max_level || '—' }}</dd></div>
              <div class="nk-dsk__cell"><dt>{{ t('stat.energyCap') }}</dt><dd>{{ energy }}</dd></div>
              <div class="nk-dsk__cell"><dt>{{ t('cwRole.stance') }}</dt><dd>{{ stance(picked) ?? '—' }}</dd></div>
              <div class="nk-dsk__cell"><dt>{{ t('char.deck.target') }}</dt><dd>{{ picked.tag || '—' }}</dd></div>
            </dl>
          </div>
          <div :key="picked.id" class="nk-dsk__plate" :class="{ 'is-typographic': !iconOf(picked) }" aria-hidden="true">
            <div class="nk-dsk__frame">
              <CdnImage v-if="iconOf(picked)" class="nk-dsk__art" :src="iconOf(picked)" alt="" />
              <span class="nk-dsk__frame-type">{{ typeOf(picked) }}</span>
              <span class="nk-dsk__artno">{{ ordinal }}</span>
            </div>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
