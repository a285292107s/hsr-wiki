<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CdnImage from '../../components/CdnImage.vue';
import { elemLabel, skillTypeLabel } from '../../../lib/enum-labels';
import { fmtDesc, fmtToughness, iconUrl } from '../../../lib/format';
import { imgAttrs } from '../../../lib/image';
import { skillIconUrl } from '../../../lib/icons';
import { assignAnimEntries, memoAnimKey } from '../../../lib/skill-anim';
import { skillDefaultLevel, skillLevelTable, skillMaxLevel, skillSourceLinks } from '../sections-data';
import { extraTerms } from '../utils';
import { translate } from '../../i18n';
import type { CharacterData, Skill, SkillAnimEntry, SkillAnimationsDb } from '../../../services/types';
import type { SkillFamily } from '../../../lib/skill-family';
import type { CharAbility, CharBonus } from '../sections-data';
import '../../../styles/character-deck-skills.css';

const t = translate;

const props = defineProps<{
  skills: SkillFamily[];
  memoSkills: Skill[];
  memoName: string;
  charId: string;
  charData: CharacterData;
  animDb: SkillAnimationsDb | null;
  abilities: CharAbility[];
  bonuses: CharBonus[];
}>();

const tab = ref<'char' | 'memo' | 'trace'>('char');
const skillPick = ref(0);
const memoPick = ref(0);
const tracePick = ref(0);
interface DeckSkillRow {
  sk: Skill;
  family: SkillFamily | null;
  ci: number;
}

const rows = computed<DeckSkillRow[]>(() => {
  if (tab.value === 'memo') return props.memoSkills.map((sk) => ({ sk, family: null, ci: 0 }));
  return props.skills.flatMap((family) => [
    { sk: family.main, family, ci: 0 },
    ...family.children.map((sk, i): DeckSkillRow => ({ sk, family, ci: i + 1 })),
  ]);
});
const pick = computed(() => (tab.value === 'memo' ? memoPick.value : skillPick.value));
const row = computed<DeckSkillRow | null>(() => rows.value[pick.value] || null);
const picked = computed<Skill | null>(() => (row.value ? row.value.sk : null));
const lvOwner = computed<Skill | null>(() => {
  const cur = row.value;
  if (!cur) return null;
  return cur.ci === 0 || !cur.family ? cur.sk : cur.family.main;
});
const ordinal = computed(() => String(pick.value + 1).padStart(2, '0'));
const totalNo = computed(() => String(rows.value.length).padStart(2, '0'));
const trace = computed<CharAbility | null>(() => props.abilities[tracePick.value] || null);
const traceNo = computed(() => String(tracePick.value + 1).padStart(2, '0'));
const traceTotal = computed(() => String(props.abilities.length).padStart(2, '0'));

const lv = ref(1);
const maxLv = computed(() => skillMaxLevel(lvOwner.value));
const officialMaxLv = computed(() => (lvOwner.value && lvOwner.value.max_level) || maxLv.value);
const ownMaxLv = computed(() => skillMaxLevel(picked.value));
const effLv = computed(() => Math.min(Math.max(lv.value, 1), Math.max(ownMaxLv.value, 1)));
const fillPct = computed(() => (maxLv.value <= 1 ? 100 : ((Math.min(lv.value, maxLv.value) - 1) / (maxLv.value - 1)) * 100));
const lvParams = computed<number[]>(() => {
  const sk = picked.value;
  const data = sk && sk.level ? sk.level[String(effLv.value)] : null;
  return (data && data.param_list) || [];
});
const descHtml = computed(() => {
  const sk = picked.value;
  return sk && sk.desc ? fmtDesc(sk.desc, lvParams.value) : '—';
});
const needHtml = computed(() => {
  const raw = picked.value && picked.value.skill_need;
  return raw ? fmtDesc(raw, lvParams.value) : '';
});

function onSlider(e: Event): void {
  lv.value = Number((e.target as HTMLInputElement).value);
}

const metrics = computed<Array<{ label: string; html: string }>>(() => {
  const sk = picked.value;
  const out: Array<{ label: string; html: string }> = [];
  if (!sk) return out;
  if (sk.sp_base != null) out.push({ label: t('skill.energy'), html: String(sk.sp_base) });
  if (sk.sp_need != null) out.push({ label: t('skill.energyNeed'), html: String(sk.sp_need) });
  const stType = sk.stance_damage_type;
  const stDisp = sk.stance_damage_display;
  if (stType && stDisp != null) {
    out.push({ label: t('cwRole.stance'), html: `${elemLabel(stType)} ${stDisp}`.trim() });
  } else {
    const tough = fmtToughness(sk);
    if (tough) out.push({ label: t('cwRole.stance'), html: tough });
  }
  if (sk.bp_need != null && sk.bp_need > 0) out.push({ label: t('catalog.charge.sp'), html: `-${sk.bp_need}` });
  if (sk.bp_add != null && sk.bp_add > 0) out.push({ label: t('catalog.charge.sp'), html: `+${sk.bp_add}` });
  return out;
});

const terms = computed(() => (picked.value ? extraTerms(picked.value) : []));
const table = computed(() => skillLevelTable(picked.value));
const links = computed(() => skillSourceLinks(picked.value, props.charData));
const charAnims = computed(() => (props.animDb && props.charId ? props.animDb[props.charId] || null : null));
const anims = computed<SkillAnimEntry[]>(() => {
  const cur = row.value;
  const db = charAnims.value;
  if (!cur || !db) return [];
  if (tab.value === 'memo') {
    const grouped = assignAnimEntries(db[memoAnimKey(cur.sk)] || null, [cur.sk]);
    return grouped[cur.sk.id] || [];
  }
  const pool = (cur.family ? db[cur.family.main.type || ''] : db[cur.sk.type || '']) || [];
  if (cur.ci === 0) return cur.family && cur.family.children.length ? pool.slice(0, 1) : pool;
  const entry = pool[cur.ci];
  return entry ? [entry] : [];
});
const animIdx = ref(0);
const curAnim = computed(() => {
  const entry = anims.value[animIdx.value];
  if (!entry) return '';
  return entry.url.endsWith('.gif') ? `${entry.url}?x-oss-process=image%2Fformat%2Cwebp` : entry.url;
});

type DataTab = 'links' | 'table' | 'anim';
const DATA_TABS: DataTab[] = ['links', 'table', 'anim'];
const dataTab = ref<DataTab>('links');
const dataTabLabel: Record<DataTab, () => string> = {
  links: () => t('skill.enhSources'),
  table: () => t('skill.table'),
  anim: () => t('skill.anim'),
};
const dataTabCount = (tab: DataTab): number | null => {
  if (tab === 'links') return links.value.length;
  if (tab === 'table') return table.value ? table.value.rows.length : null;
  return anims.value.length || null;
};
const dataTabAvailable = (tab: DataTab): boolean => {
  if (tab === 'links') return links.value.length > 0;
  if (tab === 'table') return !!table.value;
  return anims.value.length > 0;
};

watch([() => lvOwner.value && lvOwner.value.id, () => picked.value && picked.value.id], ([ownerId], [prevOwnerId]) => {
  if (ownerId !== prevOwnerId || ownerId === undefined) lv.value = skillDefaultLevel(lvOwner.value);
  animIdx.value = 0;
}, { immediate: true });

watch(() => picked.value && picked.value.id, () => {
  dataTab.value = DATA_TABS.find(dataTabAvailable) || 'links';
}, { immediate: true });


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

function seqOf(r: DeckSkillRow): string {
  if (r.ci > 0) return '';
  const mains = rows.value.filter((x) => x.ci === 0);
  const n = mains.findIndex((x) => x.sk.id === r.sk.id);
  return n >= 0 ? String(n + 1).padStart(2, '0') : '';
}

function levelOf(r: DeckSkillRow): string {
  const owner = r.ci > 0 && r.family ? r.family.main : r.sk;
  return owner.max_level ? String(owner.max_level) : '—';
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
            v-for="(r, i) in rows"
            :key="r.sk.id"
            type="button"
            class="nk-dsk__row"
            :class="{ 'is-hot': pick === i, 'nk-dsk__row--child': r.ci > 0 }"
            :aria-pressed="pick === i"
            @click="select(i)"
          >
            <span class="nk-dsk__rowno">{{ seqOf(r) }}</span>
            <CdnImage v-if="iconOf(r.sk)" class="nk-dsk__rowic" :src="iconOf(r.sk)" alt="" />
            <span class="nk-dsk__rowmain">
              <span class="nk-dsk__rowtype">{{ typeOf(r.sk) }}</span>
              <span class="nk-dsk__rowname">{{ r.sk.name }}</span>
            </span>
            <span class="nk-dsk__rowmeta">
              <span class="nk-dsk__rowlv">Lv.{{ levelOf(r) }}</span>
              <span v-if="metaOf(r.sk)" class="nk-dsk__rowtag">{{ metaOf(r.sk) }}</span>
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
        <div class="nk-dsk__desk">
          <div class="nk-dsk__brief">
            <div class="nk-dcard nk-dcard--head nk-dsk__hd">
              <div class="nk-dsk__titles">
                <div class="nk-dsk__meta">
                  <span class="nk-dsk__ktype">{{ typeOf(picked) }}</span>
                  <span v-if="picked.tag" class="nk-dsk__ktag">{{ picked.tag }}</span>
                </div>
                <h3 class="nk-dsk__name">{{ picked.name }}</h3>
              </div>
              <div class="nk-dsk__lv">
                <span class="nk-dsk__ord">{{ ordinal }} / {{ totalNo }}</span>
                <span class="nk-dsk__lvval">Lv.{{ effLv }}<template v-if="officialMaxLv > 1"><i>/{{ officialMaxLv }}</i></template></span>
                <input
                  v-if="maxLv > 1"
                  class="nk-dsk__lvrange"
                  type="range"
                  min="1"
                  :max="maxLv"
                  :value="effLv"
                  :aria-label="t('skill.levelAria', { name: picked.name })"
                  :style="{ '--fill': fillPct + '%' }"
                  @input="onSlider"
                >
              </div>
            </div>

            <div class="nk-dcard nk-dcard--desc nk-dsk__prose-wrap">
              <p class="nk-dsk__prose" v-html="descHtml"></p>
              <p v-if="needHtml" class="nk-dsk__need">
                <span class="nk-dsk__need-k">{{ t('skill.consume') }}</span>
                <span class="nk-dsk__need-v" v-html="needHtml"></span>
              </p>
              <ul v-if="terms.length" class="nk-dsk__terms">
                <li v-for="term in terms" :key="term.name" class="nk-dsk__term">
                  <b>{{ term.name }}</b>{{ term.desc }}
                </li>
              </ul>
            </div>

            <dl v-if="metrics.length" class="nk-dcard nk-dcard--metrics nk-dsk__bar">
              <div v-for="m in metrics" :key="m.label + m.html" class="nk-dsk__cell">
                <dt>{{ m.label }}</dt>
                <dd>{{ m.html }}</dd>
              </div>
            </dl>
          </div>

          <div class="nk-dsk__data">
            <div class="nk-dsk__dtabs" role="tablist">
              <button
                v-for="dt in DATA_TABS"
                :key="dt"
                type="button"
                role="tab"
                class="nk-dsk__dtab"
                :class="{ 'is-on': dataTab === dt }"
                :aria-selected="dataTab === dt"
                :disabled="!dataTabAvailable(dt)"
                @click="dataTabAvailable(dt) && (dataTab = dt)"
              >
                {{ dataTabLabel[dt]() }} <em v-if="dataTabAvailable(dt) && dataTabCount(dt) != null">{{ dataTabCount(dt) }}</em>
              </button>
            </div>

            <transition name="nk-dsk-fade" mode="out-in">
              <section v-if="dataTab === 'links' && links.length" key="links" class="nk-dsk__panel" role="tabpanel">
                <ul class="nk-dsk__src">
                  <li v-for="l in links" :key="l.kind + l.num" class="nk-dsk__src-item">
                    <div class="nk-dsk__src-h">
                      <CdnImage v-if="l.icon" class="nk-dsk__src-ic" :src="iconUrl(l.icon)" alt="" />
                      <span class="nk-dsk__src-num">{{ l.kind === 'rank' ? l.num : t('char.deck.trace') }}</span>
                      <b class="nk-dsk__src-name">{{ l.name }}</b>
                    </div>
                    <p class="nk-dsk__src-d" v-html="l.descHtml"></p>
                  </li>
                </ul>
              </section>

              <section v-else-if="dataTab === 'table' && table" key="table" class="nk-dsk__panel" role="tabpanel">
                <div class="nk-dsk__tblwrap">
                  <table class="nk-dsk__tbl">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th v-for="c in table.cols" :key="c" scope="col">{{ c }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="row in table.rows" :key="row.lv" :class="{ 'is-on': row.lv === effLv }">
                        <th scope="row">Lv.{{ row.lv }}</th>
                        <td v-for="(cell, i) in row.cells" :key="i">{{ cell }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section v-else-if="dataTab === 'anim' && anims.length" key="anim" class="nk-dsk__panel" role="tabpanel">
                <div class="nk-dsk__anim">
                  <div v-if="anims.length > 1" class="nk-dsk__anim-tabs">
                    <button
                      v-for="(a, i) in anims"
                      :key="i"
                      type="button"
                      class="nk-dsk__anim-tab"
                      :class="{ 'is-on': animIdx === i }"
                      :aria-pressed="animIdx === i"
                      @click="animIdx = i"
                    >{{ a.title || i + 1 }}</button>
                  </div>
                  <div class="nk-dsk__anim-stage">
                    <img
                      v-if="curAnim"
                      class="nk-dsk__anim-img"
                      v-bind="imgAttrs(curAnim)"
                      :alt="t('skill.animAlt', { name: picked.name })"
                      loading="lazy"
                    >
                  </div>
                </div>
              </section>
              <p v-else key="empty" class="nk-dsk__empty">—</p>
            </transition>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>
