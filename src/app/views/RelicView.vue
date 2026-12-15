<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { useRelicStore } from '../stores/relic';
import { fmtDesc, itemIconUrl } from '../../lib/format';
import { cdnSrc, imgAttrs, swapImgOnError } from '../../lib/image';
import { SLOT_ICONS, SLOT_INDEX } from '../../lib/constants';
import { propLabel, relicSlotLabel } from '../../lib/enum-labels';
import type { LocalRelicPiece, RelicMainAffix, RelicSubAffix } from '../../services/types';
import { useDetailView } from '../composables/use-detail-view';
import '../../styles/relic-stage.css';
import { translate } from '../i18n';

const t = translate;

const relic = useRelicStore();

const { phase, showSkeleton, retry } = useDetailView({
  hasData: () => !!relic.data,
  error: () => relic.error,
  currentId: () => relic.relicId,
  load: (id) => relic.load(id),
});
const d = computed(() => relic.data);

const figureUrl = computed(() => (d.value ? itemIconUrl(d.value.icon) : ''));
const isCavern = computed(() => (d.value?.require_num || []).includes(4));
const setTypeLabel = computed(() => t(isCavern.value ? 'relic.setType.cavern' : 'relic.setType.planar'));

const setEffects = computed<{ num: number; html: string }[]>(() => {
  if (!d.value) return [];
  return (d.value.require_num || [])
    .slice()
    .sort((a, b) => a - b)
    .map((num) => ({
      num,
      html: fmtDesc(
        d.value!.descriptions[String(num)],
        (d.value!.param_list && d.value!.param_list[String(num)]) || [],
      ),
    }));
});

const pieces = computed<LocalRelicPiece[]>(() => d.value?.pieces || []);

const pieceNames = computed<Record<string, string>>(() => {
  if (!d.value) return {};
  const set = relic.stories[String(d.value.id)] || {};
  const out: Record<string, string> = {};
  for (const [type, story] of Object.entries(set)) out[type] = story.name;
  return out;
});

const tabs = computed(() => [
  { id: 'set', label: t('relic.sec.effect') },
  { id: 'main', label: t('relic.sec.main') },
  { id: 'sub', label: t('relic.sec.sub') },
  { id: 'story', label: t('relic.sec.story') },
]);

const activeTab = ref(0);

function onTabKey(e: KeyboardEvent): void {
  const last = tabs.value.length - 1;
  let next = -1;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = activeTab.value >= last ? 0 : activeTab.value + 1;
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = activeTab.value <= 0 ? last : activeTab.value - 1;
  else if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = last;
  if (next < 0) return;
  e.preventDefault();
  activeTab.value = next;
  void nextTick(() => document.getElementById(`nk-rtab-${tabs.value[next]!.id}`)?.focus());
}

const pickedPieceId = ref<number | null>(null);
const previewPieceId = ref<number | null>(null);
const found = (id: number | null): LocalRelicPiece | null =>
  pieces.value.find((p) => p.id === id) ?? pieces.value[0] ?? null;
const pickedPiece = computed<LocalRelicPiece | null>(() => found(pickedPieceId.value));
const activePiece = computed<LocalRelicPiece | null>(
  () => found(previewPieceId.value) ?? pickedPiece.value,
);

function pickPiece(p: LocalRelicPiece): void {
  pickedPieceId.value = p.id;
  previewPieceId.value = null;
}

function previewPiece(p: LocalRelicPiece): void {
  previewPieceId.value = p.id;
}

function clearPreview(): void {
  previewPieceId.value = null;
}

function isActivePiece(p: LocalRelicPiece): boolean {
  return activePiece.value?.id === p.id;
}

function pieceIconUrl(p: LocalRelicPiece): string {
  return cdnSrc('relicfigures', `IconRelic_${d.value!.id}_${SLOT_INDEX[p.type] ?? 1}.webp`);
}
function slotIconUrl(p: LocalRelicPiece): string {
  return cdnSrc('relicfigures', `${SLOT_ICONS[p.type] || 'IconRelicBody'}.webp`);
}
function onPieceImgError(p: LocalRelicPiece): (e: Event) => void {
  return swapImgOnError(slotIconUrl(p));
}

function fmtAffix(value: number, property: string, baseValue: number): string {
  if (baseValue > 0 && baseValue < 1) return `${(value * 100).toFixed(1)}%`;
  if (property === 'SpeedDelta') return value.toFixed(1);
  return String(Math.round(value));
}

interface PieceAffixGroup {
  piece: LocalRelicPiece;
  affixes: RelicMainAffix[];
}

const pieceAffixGroups = computed<PieceAffixGroup[]>(() =>
  pieces.value.map((piece) => ({
    piece,
    affixes: relic.mainAffixes.filter((a) => a.group_id === piece.main_affix_group),
  })),
);

function mainAffixMax(a: RelicMainAffix, maxLevel: number): number {
  return a.base_value + a.level_add * maxLevel;
}

interface MainAffixCell { piece: LocalRelicPiece; affix: RelicMainAffix | null }
interface MainAffixRow {
  property: string;
  name: string;
  cells: MainAffixCell[];
}

const mainAffixColumns = computed<LocalRelicPiece[]>(() => pieces.value);

const mainAffixRows = computed<MainAffixRow[]>(() => {
  const props: string[] = [];
  const seen = new Set<string>();
  const cellsByProp = new Map<string, Map<string, RelicMainAffix>>();
  for (const g of pieceAffixGroups.value) {
    for (const a of g.affixes) {
      if (!seen.has(a.property)) {
        seen.add(a.property);
        props.push(a.property);
        cellsByProp.set(a.property, new Map());
      }
      cellsByProp.get(a.property)!.set(String(g.piece.id), a);
    }
  }
  return props.map((prop) => ({
    property: prop,
    name: propLabel(prop),
    cells: mainAffixColumns.value.map((piece) => ({
      piece,
      affix: cellsByProp.get(prop)?.get(String(piece.id)) || null,
    })),
  }));
});

const subAffixList = computed<RelicSubAffix[]>(() => {
  const group = pieces.value[0]?.sub_affix_group;
  if (group == null) return [];
  return relic.subAffixes.filter((a) => a.group_id === group);
});

function subAffixTierCount(a: RelicSubAffix): number {
  return (a.step_num ?? 0) + 1;
}

function subAffixTiers(a: RelicSubAffix): number[] {
  const count = subAffixTierCount(a);
  return Array.from({ length: count }, (_, i) => a.base_value - a.step_value * (a.step_num - i));
}

const enhanceInfo = computed(() => {
  const maxLevel = pieces.value[0]?.max_level ?? 15;
  const rolls = Math.floor(maxLevel / 3);
  return { maxLevel, rolls, multiplier: 1 + rolls };
});

function subAffixMax(a: RelicSubAffix): number {
  return a.base_value * enhanceInfo.value.multiplier;
}

const enhanceStats = computed(() => {
  const first = subAffixList.value[0];
  if (!first) return [];
  return [
    { key: 'tier', value: String(subAffixTierCount(first)), label: t('relic.tier') },
    { key: 'level', value: `+${enhanceInfo.value.maxLevel}`, label: t('relic.maxLevel') },
    { key: 'rolls', value: String(enhanceInfo.value.rolls), label: t('relic.nextEnhance') },
    { key: 'mult', value: `×${enhanceInfo.value.multiplier}`, label: t('relic.maxMultiplier') },
  ];
});

const subAffixTierColumns = computed<number[]>(() => {
  const first = subAffixList.value[0];
  return first ? Array.from({ length: subAffixTierCount(first) }, (_, i) => i + 1) : [];
});

const setRarity = computed(() => pieces.value[0]?.rarity ?? 0);

interface PieceStoryItem {
  piece: LocalRelicPiece;
  name: string;
  descHtml: string;
  storyHtml: string;
}

function toStoryHtml(text: string): string {
  return text.replace(/\\n/g, '<br>');
}

const pieceStories = computed<PieceStoryItem[]>(() => {
  if (!d.value) return [];
  const setStories = relic.stories[String(d.value.id)] || {};
  const items: PieceStoryItem[] = [];
  for (const piece of pieces.value) {
    const s = setStories[piece.type];
    if (s && s.story) {
      items.push({
        piece,
        name: s.name,
        descHtml: s.desc ? toStoryHtml(s.desc) : '',
        storyHtml: toStoryHtml(s.story),
      });
    }
  }
  return items;
});

const activeStory = computed<PieceStoryItem | null>(() => {
  const piece = pickedPiece.value;
  if (!piece) return pieceStories.value[0] ?? null;
  return pieceStories.value.find((s) => s.piece.id === piece.id) ?? pieceStories.value[0] ?? null;
});

const maxLevelNote = computed(() => t('relic.affixNote', { n: pieces.value[0]?.max_level || 15 }));

onBeforeUnmount(() => {
  relic.reset();
});
</script>

<template>
  <main class="nk-page--detail nk-rpage" :aria-busy="phase === 'loading'">
    <div
      v-if="phase === 'loading' && showSkeleton"
      class="nk-skeleton nk-rskeleton"
      role="status"
      aria-live="polite"
      :aria-label="t('relic.loadingAria')"
    >
      <div class="nk-rskeleton__poster">
        <div class="nk-sk nk-sk--shimmer nk-rskeleton__kick"></div>
        <div class="nk-sk nk-sk--shimmer nk-rskeleton__art"></div>
        <div class="nk-sk nk-sk--shimmer nk-sk--title nk-rskeleton__name"></div>
        <div class="nk-sk nk-sk--shimmer nk-rskeleton__meta"></div>
        <div class="nk-rskeleton__cast">
          <div v-for="i in 4" :key="i" class="nk-sk nk-sk--shimmer nk-rskeleton__cast-item"></div>
        </div>
      </div>
      <div class="nk-rskeleton__desk">
        <div class="nk-rskeleton__rail">
          <div v-for="i in 4" :key="i" class="nk-sk nk-sk--shimmer nk-rskeleton__tab"></div>
        </div>
        <div class="nk-sk nk-sk--shimmer nk-sk--block-lg"></div>
        <div class="nk-sk nk-sk--shimmer nk-sk--block-md"></div>
      </div>
    </div>

    <div v-else-if="phase === 'error'" class="nk-error-state" role="alert">
      <div class="nk-error-state__icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <path d="M12 9v4" /><path d="M12 17h.01" />
        </svg>
      </div>
      <div class="nk-error-state__title">{{ t('relic.errorTitle') }}</div>
      <div v-if="relic.error" class="nk-error-state__detail">{{ relic.error }}</div>
      <button class="nk-error-state__retry" type="button" @click="retry">{{ t('common.retry') }}</button>
    </div>

    <div v-else-if="d" class="nk-rpage__grid">
      <aside class="nk-rposter">
        <header class="nk-rposter__kick">
          <span class="nk-rposter__type">{{ setTypeLabel }}</span>
          <span class="nk-relic-count">{{ t('relic.pieceCount', { n: pieces.length }) }}</span>
          <span v-if="d.release_version" class="nk-rposter__ver">v{{ d.release_version }}</span>
        </header>

        <div class="nk-rposter__art">
          <img v-bind="imgAttrs(figureUrl)" class="nk-rposter__fig" :alt="d.name" fetchpriority="high" decoding="async">
        </div>

        <h1 class="nk-rposter__name">{{ d.name }}</h1>

        <div class="nk-rposter__meta">
          <span v-if="setRarity" class="nk-rposter__stars" aria-hidden="true">{{ '★'.repeat(setRarity) }}</span>
        </div>

        <ul v-if="pieces.length" class="nk-rcast" :aria-label="t('relic.parts')">
          <li v-for="p in pieces" :key="p.id" class="nk-rcast__item">
            <button
              type="button"
              class="nk-rcast__btn"
              :class="{ 'is-on': isActivePiece(p) }"
              :aria-pressed="pickedPiece?.id === p.id"
              @click="pickPiece(p)"
            >
              <span class="nk-rcast__fig">
                <img v-bind="imgAttrs(pieceIconUrl(p))" alt="" @error="onPieceImgError(p)($event)">
              </span>
              <span class="nk-rcast__text">
                <span class="nk-relic-hero-piece__slot nk-rcast__slot">{{ relicSlotLabel(p) }}</span>
                <span v-if="pieceNames[p.type]" class="nk-rcast__name" :title="pieceNames[p.type]">
                  {{ pieceNames[p.type] }}
                </span>
              </span>
            </button>
          </li>
        </ul>
      </aside>

      <div class="nk-rdesk">
        <div class="nk-rrail" role="tablist" :aria-label="t('cwRole.navAria')" @keydown="onTabKey">
          <button
            v-for="(tab, i) in tabs"
            :id="`nk-rtab-${tab.id}`"
            :key="tab.id"
            type="button"
            class="nk-rrail__tab"
            :class="{ 'is-on': activeTab === i }"
            role="tab"
            :aria-selected="activeTab === i"
            :aria-controls="`nk-rpanel-${tab.id}`"
            :tabindex="activeTab === i ? 0 : -1"
            @click="activeTab = i"
          >
            <span class="nk-rrail__no" aria-hidden="true">{{ i + 1 }}</span>{{ tab.label }}
          </button>
        </div>

        <div class="nk-rpanels">
          <div
            v-show="activeTab === 0"
            id="nk-rpanel-set"
            class="nk-rpanel nk-rpanel--rest"
            role="tabpanel"
            aria-labelledby="nk-rtab-set"
            tabindex="0"
          >
            <h2 class="nk-sr-only">{{ t('relic.sec.effect') }}</h2>
            <div class="nk-rset">
              <article v-for="eff in setEffects" :key="eff.num" class="nk-rset__row">
                <span class="nk-rset__req">{{ t('relic.setPieces', { n: eff.num }) }}</span>
                <p class="nk-rset__desc" v-html="eff.html"></p>
              </article>
            </div>
          </div>

          <div
            v-show="activeTab === 1"
            id="nk-rpanel-main"
            class="nk-rpanel"
            role="tabpanel"
            aria-labelledby="nk-rtab-main"
            tabindex="0"
          >
            <h2 class="nk-sr-only">{{ t('relic.sec.main') }}</h2>
            <p class="nk-rnote">{{ maxLevelNote }}</p>
            <div
              class="nk-rtable-wrap"
              role="group"
              :aria-label="t('relic.sec.main')"
              tabindex="0"
              @mouseleave="clearPreview"
            >
              <table class="nk-rtable nk-relic-affix-table">
                <caption class="nk-sr-only">{{ t('relic.sec.main') }}</caption>
                <thead>
                  <tr>
                    <th class="nk-relic-affix-table__prop-h" scope="col">{{ t('relic.affixCol') }}</th>
                    <th
                      v-for="p in mainAffixColumns"
                      :key="p.id"
                      class="nk-rtable__slot-h"
                      :class="{ 'is-linked': isActivePiece(p) }"
                      scope="col"
                      @mouseenter="previewPiece(p)"
                      @focusin="previewPiece(p)"
                    >
                      <img class="nk-rtable__icon" v-bind="imgAttrs(pieceIconUrl(p))" alt="" @error="onPieceImgError(p)($event)">
                      <span class="nk-rtable__slot-name">{{ relicSlotLabel(p) }}</span>
                      <span v-if="pieceNames[p.type]" class="nk-rtable__slot-piece">{{ pieceNames[p.type] }}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in mainAffixRows" :key="row.property">
                    <th class="nk-rtable__prop" scope="row">{{ row.name }}</th>
                    <td
                      v-for="cell in row.cells"
                      :key="cell.piece.id"
                      class="nk-rtable__cell"
                      :class="{ 'is-linked': isActivePiece(cell.piece) }"
                      @mouseenter="previewPiece(cell.piece)"
                    >
                      <template v-if="cell.affix">
                        <span class="nk-rtable__from">{{ fmtAffix(cell.affix.base_value, row.property, cell.affix.base_value) }}</span>
                        <span class="nk-rtable__arrow" aria-hidden="true">→</span>
                        <span class="nk-rtable__to">{{ fmtAffix(mainAffixMax(cell.affix, cell.piece.max_level), row.property, cell.affix.base_value) }}</span>
                      </template>
                      <span v-else class="nk-rtable__none" :aria-label="t('relic.noAffixAria')">—</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div
            v-show="activeTab === 2"
            id="nk-rpanel-sub"
            class="nk-rpanel"
            role="tabpanel"
            aria-labelledby="nk-rtab-sub"
            tabindex="0"
          >
            <h2 class="nk-sr-only">{{ t('relic.sec.sub') }}</h2>
            <dl class="nk-rstats">
              <div v-for="stat in enhanceStats" :key="stat.key" class="nk-rstats__item">
                <dt class="nk-rstats__label">{{ stat.label }}</dt>
                <dd class="nk-rstats__val">{{ stat.value }}</dd>
              </div>
            </dl>
            <p class="nk-rnote">{{ t('relic.dropNote', { mult: enhanceInfo.multiplier }) }}</p>
            <div class="nk-rtable-wrap" role="group" :aria-label="t('relic.sec.sub')" tabindex="0">
              <table class="nk-rtable nk-relic-sub-table">
                <caption class="nk-sr-only">{{ t('relic.sec.sub') }}</caption>
                <thead>
                  <tr>
                    <th class="nk-rtable__stat-h" scope="col">{{ t('relic.affixCol') }}</th>
                    <th v-for="n in subAffixTierColumns" :key="n" class="nk-rtable__tier-h" scope="col">
                      {{ t('relic.tierTitle', { n }) }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="a in subAffixList" :key="a.affix_id">
                    <th class="nk-rtable__stat" scope="row">
                      <span class="nk-rtable__stat-in">
                        <span class="nk-relic-subcell__name">{{ propLabel(a.property) }}</span>
                        <span class="nk-relic-subcell__max">{{ t('relic.maxValue', { value: fmtAffix(subAffixMax(a), a.property, a.base_value) }) }}</span>
                      </span>
                    </th>
                    <td v-for="(v, n) in subAffixTiers(a)" :key="n" class="nk-rtable__tier">
                      {{ fmtAffix(v, a.property, a.base_value) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div
            v-show="activeTab === 3"
            id="nk-rpanel-story"
            class="nk-rpanel"
            role="tabpanel"
            aria-labelledby="nk-rtab-story"
            tabindex="0"
          >
            <h2 class="nk-sr-only">{{ t('relic.sec.story') }}</h2>
            <article v-if="activeStory" :key="activeStory.piece.id" class="nk-rsaga">
              <header class="nk-rsaga__head">
                <img class="nk-rsaga__fig" v-bind="imgAttrs(pieceIconUrl(activeStory.piece))" alt="" @error="onPieceImgError(activeStory.piece)($event)">
                <div class="nk-rsaga__id">
                  <h3 class="nk-rsaga__h">{{ activeStory.name }}</h3>
                  <p class="nk-rsaga__slot">{{ relicSlotLabel(activeStory.piece) }}</p>
                </div>
              </header>
              <p v-if="activeStory.descHtml" class="nk-rsaga__desc" v-html="activeStory.descHtml"></p>
              <div class="nk-rsaga__body" v-html="activeStory.storyHtml"></div>
            </article>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
