<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  loadLocalCharacterList,
  loadLocalElements,
  loadLocalPaths,
} from '../../services/api';
import { activeHref } from '../../lib/i18n/active';
import { getSavedTrailblazerGender, isTrailblazerId, trailblazerGenderOfId } from '../../lib/trailblazer';
import { elemLabel, pathLabel } from '../../lib/enum-labels';
import { avatarDrawCardUrl, avatarShopIconUrl, elementIconUrl, pathIconUrl } from '../../lib/icons';
import CdnImage from '../components/CdnImage.vue';
import '../../styles/roster-stage.css';

const { t } = useI18n();

const ELEMENT_ORDER = ['Physical', 'Fire', 'Ice', 'Thunder', 'Wind', 'Quantum', 'Imaginary'];
const PATH_ORDER = ['Warrior', 'Rogue', 'Mage', 'Shaman', 'Warlock', 'Knight', 'Priest', 'Memory', 'Elation'];
const ELEMENT_TINT: Record<string, number> = {
  Physical: 16, Fire: 30, Ice: 24, Thunder: 32, Wind: 20, Quantum: 46, Imaginary: 28,
};

interface RosterChar {
  id: string;
  name: string;
  rarity: number;
  element: string;
  path: string;
  avatar: string;
  art: string;
  stars: string;
}

interface RosterBand {
  id: string;
  name: string;
  color: string;
  tint: number;
  chars: RosterChar[];
}

interface PathChip {
  id: string;
  name: string;
  icon: string;
}

type Phase = 'loading' | 'ready' | 'error';

const phase = ref<Phase>('loading');
const errorMsg = ref('');
const bands = ref<RosterBand[]>([]);
const pathChips = ref<PathChip[]>([]);

const query = ref('');
const pathFilter = ref('');
const railOpen = ref(false);
const railTab = ref<'element' | 'path'>('element');
const activeEl = ref('');
const selected = ref<Record<string, string>>({});

const deckRef = ref<HTMLElement | null>(null);
const searchRef = ref<HTMLInputElement | null>(null);

const visibleBands = computed<RosterBand[]>(() => {
  const q = query.value.trim().toLocaleLowerCase();
  const p = pathFilter.value;
  const out: RosterBand[] = [];
  for (const band of bands.value) {
    const chars = band.chars.filter((c) => {
      if (p && c.path !== p) return false;
      if (q && !c.name.toLocaleLowerCase().includes(q)) return false;
      return true;
    });
    if (chars.length) out.push({ ...band, chars });
  }
  return out;
});

const total = computed(() => visibleBands.value.reduce((n, b) => n + b.chars.length, 0));
const hasFilter = computed(() => query.value.trim().length > 0 || pathFilter.value.length > 0);
const activeBand = computed(() => bands.value.find((b) => b.id === activeEl.value) || bands.value[0]);

function leadOf(band: RosterBand): RosterChar {
  return band.chars.find((c) => c.rarity === 5 && Number(c.id) < 8000) || band.chars[0];
}

function selectedOf(band: RosterBand): RosterChar {
  const id = selected.value[band.id];
  return band.chars.find((c) => c.id === id) || leadOf(band);
}

function showChar(bandId: string, char: RosterChar): void {
  if (selected.value[bandId] === char.id) return;
  selected.value = { ...selected.value, [bandId]: char.id };
}

function elementName(id: string): string {
  return elemLabel(id);
}

async function load(): Promise<void> {
  phase.value = 'loading';
  errorMsg.value = '';
  try {
    const [list, elements, paths] = await Promise.all([
      loadLocalCharacterList(),
      loadLocalElements(),
      loadLocalPaths(),
    ]);
    const colorOf = new Map<string, string>();
    for (const e of elements as Array<{ id: string; color?: string }>) {
      if (e.color) colorOf.set(e.id, e.color);
    }
    const pathNameOf = new Map<string, string>();
    const pathIconOf = new Map<string, string>();
    for (const p of paths) {
      if (!p.id) continue;
      pathNameOf.set(p.id, p.name);
      pathIconOf.set(p.id, pathIconUrl(p.id.toLowerCase()));
    }

    const gender = getSavedTrailblazerGender();
    const chars: RosterChar[] = [];
    for (const info of list) {
      if (!info.name) continue;
      if (isTrailblazerId(info.id) && trailblazerGenderOfId(info.id) !== gender) continue;
      const id = String(info.id);
      chars.push({
        id,
        name: info.name,
        rarity: Number(info.rarity) || 5,
        element: info.element,
        path: info.path,
        avatar: avatarShopIconUrl(id),
        art: avatarDrawCardUrl(id),
        stars: '★'.repeat(Number(info.rarity) || 5),
      });
    }
    chars.sort((a, b) => Number(b.id) - Number(a.id));

    const present = new Set(chars.map((c) => c.element));
    const built: RosterBand[] = [];
    for (const el of ELEMENT_ORDER) {
      if (!present.has(el)) continue;
      built.push({
        id: el,
        name: elementName(el),
        color: colorOf.get(el) || 'var(--text2)',
        tint: ELEMENT_TINT[el] ?? 24,
        chars: chars.filter((c) => c.element === el),
      });
    }
    bands.value = built;

    const pathPresent = new Set(chars.map((c) => c.path));
    pathChips.value = PATH_ORDER.filter((p) => pathPresent.has(p)).map((p) => ({
      id: p,
      name: pathNameOf.get(p) || pathLabel(p),
      icon: pathIconOf.get(p) || pathIconUrl(p.toLowerCase()),
    }));

    activeEl.value = built[0]?.id ?? '';
    phase.value = 'ready';
    await nextTick();
    scrollToBand(built[0]?.id, false);
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e);
    phase.value = 'error';
  }
}

function deckEl(): HTMLElement | null {
  return deckRef.value;
}

function scrollToBand(el: string | undefined, animate = true): void {
  const deck = deckEl();
  if (!deck || !el) return;
  const target = deck.querySelector<HTMLElement>(`.nk-roster-band[data-el="${el}"]`);
  if (!target) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  deck.scrollTo({
    top: deck.scrollTop + target.getBoundingClientRect().top - deck.getBoundingClientRect().top,
    behavior: animate && !reduce ? 'smooth' : 'auto',
  });
}

function markBand(el: string): void {
  if (activeEl.value === el) return;
  activeEl.value = el;
}

function onAnchorClick(el: string): void {
  railTab.value = 'element';
  scrollToBand(el);
  closeRail();
}

function choosePath(id: string): void {
  pathFilter.value = id;
  railTab.value = 'path';
}

function filteredFirstEl(): string {
  return visibleBands.value[0]?.id ?? '';
}

watch([query, pathFilter], () => {
  const visible = new Set(visibleBands.value.map((b) => b.id));
  if (!visible.has(activeEl.value)) activeEl.value = filteredFirstEl();
});

function resetFilters(): void {
  query.value = '';
  pathFilter.value = '';
}

function openRail(): void {
  railOpen.value = true;
  void nextTick(() => searchRef.value?.focus({ preventScroll: true }));
}

function closeRail(): void {
  railOpen.value = false;
}

function onRailKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') closeRail();
}

let snapObserver: ((e: Event) => void) | null = null;
let scrollIdle: ReturnType<typeof setTimeout> | null = null;
let lastWheel = -Infinity;
let wheelDistance = 0;
let wheelConsumed = false;

function onDeckScroll(): void {
  const deck = deckEl();
  if (!deck) return;
  if (scrollIdle !== null) clearTimeout(scrollIdle);
  scrollIdle = setTimeout(() => {
    const top = deck.getBoundingClientRect().top;
    let best: HTMLElement | null = null;
    let bestDist = Infinity;
    for (const band of deck.querySelectorAll<HTMLElement>('.nk-roster-band')) {
      const d = Math.abs(band.getBoundingClientRect().top - top);
      if (d < bestDist) { bestDist = d; best = band; }
    }
    if (best?.dataset.el) markBand(best.dataset.el);
  }, 90);
}

function stepVisible(dir: number): void {
  const list = visibleBands.value;
  const idx = list.findIndex((b) => b.id === activeEl.value);
  const next = list[idx + dir];
  if (next) scrollToBand(next.id);
}

function onDeckWheel(e: WheelEvent): void {
  if (e.ctrlKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  if (window.matchMedia('(max-width: 860px)').matches) return;
  e.preventDefault();
  const now = performance.now();
  if (now - lastWheel > 160) { wheelDistance = 0; wheelConsumed = false; }
  lastWheel = now;
  if (wheelConsumed) return;
  wheelDistance += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (deckEl()?.clientHeight ?? 1) : 1);
  if (Math.abs(wheelDistance) >= 8) {
    wheelConsumed = true;
    stepVisible(Math.sign(wheelDistance));
  }
}

function onDeckKeydown(e: KeyboardEvent): void {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const dir = ({ ArrowUp: -1, PageUp: -1, ArrowDown: 1, PageDown: 1 } as Record<string, number>)[e.key];
  if (!dir && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  deckEl()?.focus({ preventScroll: true });
  if (dir) stepVisible(dir);
  else scrollToBand(e.key === 'Home' ? visibleBands.value[0]?.id : visibleBands.value[visibleBands.value.length - 1]?.id);
}

function attachDeck(el: HTMLElement): void {
  el.addEventListener('wheel', onDeckWheel, { passive: false });
  if ('onscrollsnapchange' in el) {
    snapObserver = (e: Event): void => {
      const target = (e as unknown as { snapTargetBlock?: HTMLElement }).snapTargetBlock;
      if (target?.dataset.el) markBand(target.dataset.el);
    };
    el.addEventListener('scrollsnapchange', snapObserver);
  } else {
    el.addEventListener('scroll', onDeckScroll);
  }
}

function detachDeck(el: HTMLElement): void {
  el.removeEventListener('wheel', onDeckWheel);
  if (snapObserver) {
    el.removeEventListener('scrollsnapchange', snapObserver);
    snapObserver = null;
  } else {
    el.removeEventListener('scroll', onDeckScroll);
  }
}

watch(deckRef, (el, prev) => {
  if (prev) detachDeck(prev);
  if (el) attachDeck(el);
}, { flush: 'post' });

onMounted(() => {
  void load();
});

onBeforeUnmount(() => {
  const deck = deckEl();
  if (deck) detachDeck(deck);
  if (scrollIdle !== null) clearTimeout(scrollIdle);
});
</script>

<template>
  <div class="nk-roster">
    <button
      class="nk-roster-toggle"
      type="button"
      :aria-expanded="railOpen"
      aria-controls="nk-roster-rail"
      @click="openRail"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M4 6h16M4 12h10M4 18h13" stroke-linecap="round" />
      </svg>
      {{ t('catalog.roster.filter') }}
    </button>
    <div class="nk-roster-scrim" :class="{ 'is-on': railOpen }" @click="closeRail"></div>

    <aside
      id="nk-roster-rail"
      class="nk-roster-rail"
      :class="{ 'is-open': railOpen }"
      :aria-label="t('catalog.roster.railLabel')"
      @keydown="onRailKeydown"
    >
      <header class="nk-roster-rail__head">
        <h1 class="nk-roster-rail__title">{{ t('catalog.character.title') }}</h1>
        <span class="nk-roster-rail__count">{{ total }} {{ t('catalog.roster.countUnit') }}</span>
      </header>
      <label class="nk-roster-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" stroke-linecap="round" />
        </svg>
        <span class="nk-sr-only">{{ t('catalog.roster.search') }}</span>
        <input ref="searchRef" v-model="query" type="text" :placeholder="t('catalog.character.search')" />
      </label>
      <div class="nk-roster-tabs" role="tablist" :aria-label="t('catalog.roster.railLabel')">
        <button
          type="button"
          role="tab"
          class="nk-roster-tab"
          :class="{ 'is-on': railTab === 'element' }"
          :aria-selected="railTab === 'element'"
          @click="railTab = 'element'"
        >{{ t('catalog.roster.tabElement') }}</button>
        <button
          type="button"
          role="tab"
          class="nk-roster-tab"
          :class="{ 'is-on': railTab === 'path' }"
          :aria-selected="railTab === 'path'"
          @click="railTab = 'path'"
        >{{ t('catalog.roster.tabPath') }}</button>
      </div>

      <nav v-show="railTab === 'element'" class="nk-roster-elems" :aria-label="t('catalog.roster.elemNavAria')">
        <a
          v-for="band in visibleBands"
          :key="band.id"
          class="nk-roster-elem"
          :class="{ 'is-on': band.id === activeBand?.id }"
          :href="`#band-${band.id}`"
          :style="{ '--c': band.color }"
          @click.prevent="onAnchorClick(band.id)"
        >
          <CdnImage :src="elementIconUrl(band.id)" alt="" />
          {{ band.name }}
          <b>{{ band.chars.length }}</b>
        </a>
      </nav>

      <div v-show="railTab === 'path'" class="nk-roster-chips">
        <button
          type="button"
          class="nk-roster-chip"
          :class="{ 'is-on': pathFilter === '' }"
          @click="choosePath('')"
        >{{ t('catalog.roster.allPaths') }}</button>
        <button
          v-for="p in pathChips"
          :key="p.id"
          type="button"
          class="nk-roster-chip"
          :class="{ 'is-on': pathFilter === p.id }"
          @click="choosePath(p.id)"
        >
          <CdnImage :src="p.icon" alt="" />{{ p.name }}
        </button>
      </div>
    </aside>

    <div
      v-if="phase === 'error'"
      class="nk-roster-error"
      role="status"
    >
      <p class="nk-roster-error__title">{{ t('catalog.loadError') }}</p>
      <p v-if="errorMsg" class="nk-roster-error__detail">{{ errorMsg }}</p>
      <button type="button" class="nk-roster-error__retry" @click="load">RETRY</button>
    </div>

    <div
      v-else
      ref="deckRef"
      class="nk-roster-deck"
      role="region"
      :aria-label="t('catalog.roster.deckLabel')"
      tabindex="0"
      @keydown="onDeckKeydown"
    >
      <section
        v-for="band in visibleBands"
        :key="band.id"
        class="nk-roster-band"
        :id="`band-${band.id}`"
        :data-el="band.id"
        :style="{ '--c': band.color, '--p': `${band.tint}%` }"
      >
        <span class="nk-roster-ghost" aria-hidden="true">{{ band.name }}</span>
        <div class="nk-roster-stage">
          <div class="nk-roster-stage__top">
            <CdnImage class="nk-roster-stage__glyph" :src="elementIconUrl(band.id)" alt="" />
            <h2 class="nk-roster-stage__el">{{ band.name }}</h2>
            <span class="nk-roster-stage__n">{{ band.chars.length }} {{ t('catalog.roster.countUnit') }}</span>
          </div>
          <div class="nk-roster-stage__art">
            <Transition name="nk-roster-swap" mode="out-in">
              <CdnImage
                :key="selectedOf(band).id"
                :src="selectedOf(band).art"
                :alt="selectedOf(band).name"
                loading="lazy"
              />
            </Transition>
          </div>
          <div class="nk-roster-stage__cap">
            <div class="nk-roster-stage__name">{{ selectedOf(band).name }}</div>
            <div class="nk-roster-stage__meta">
              <CdnImage :src="pathIconUrl(selectedOf(band).path.toLowerCase())" alt="" />
              <span>{{ pathLabel(selectedOf(band).path) }}</span>
              <span class="nk-roster-stars" :class="{ 'nk-roster-stars--4': selectedOf(band).rarity === 4 }">{{ selectedOf(band).stars }}</span>
            </div>
          </div>
        </div>
        <div class="nk-roster-tiles" :style="{ '--count': band.chars.length }">
          <a
            v-for="c in band.chars"
            :key="c.id"
            class="nk-roster-tile"
            :class="{ 'is-hot': selectedOf(band).id === c.id }"
            :href="activeHref(`/character/${c.id}`)"
            :aria-pressed="selectedOf(band).id === c.id"
            @mouseenter="showChar(band.id, c)"
            @focus="showChar(band.id, c)"
            @click="showChar(band.id, c)"
          >
            <span class="nk-roster-tile__fig">
              <CdnImage :src="c.avatar" alt="" loading="lazy" />
            </span>
            <span class="nk-roster-tile__r" :class="{ 'nk-roster-tile__r--4': c.rarity === 4 }">★{{ c.rarity }}</span>
            <span class="nk-roster-tile__bar">
              <span class="nk-roster-tile__name">{{ c.name }}</span>
              <CdnImage :src="pathIconUrl(c.path.toLowerCase())" alt="" />
            </span>
          </a>
        </div>
      </section>

      <div v-if="phase === 'ready' && !visibleBands.length" class="nk-roster-empty" role="status">
        <p class="nk-roster-empty__text">{{ t('catalog.roster.empty') }}</p>
        <button v-if="hasFilter" type="button" class="nk-roster-empty__reset" @click="resetFilters">
          {{ t('catalog.clearFilters') }}
        </button>
      </div>
    </div>
  </div>
</template>
