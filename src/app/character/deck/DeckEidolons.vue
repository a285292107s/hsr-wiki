<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import CdnImage from '../../components/CdnImage.vue';
import { fmtDesc, itemIconUrl, itemName } from '../../../lib/format';
import { eidolonIconUrl } from '../../../lib/icons';
import { imgAttrs } from '../../../lib/image';
import { translate } from '../../i18n';
import type { ExRank, ItemDb, NameCache, Rank } from '../../../services/types';
import '../../../styles/character-deck-eidolons.css';
import '../../../styles/character-exrank.css';

const t = translate;

const props = defineProps<{
  ranks: Array<[string, Rank]>;
  charId: string;
  nameCache: NameCache;
  itemDb: ItemDb;
  exRank?: ExRank | null;
}>();

const rankPick = ref(0);

interface DeckEidolonCard {
  key: string;
  tag: string;
  name: string;
  descHtml: string;
  ex: boolean;
}

const cards = computed<DeckEidolonCard[]>(() => {
  const list = props.ranks.map(([num, rk]) => ({
    key: num,
    tag: `E${num}`,
    name: rk.name,
    descHtml: fmtDesc(rk.desc, rk.param_list || []),
    ex: false,
  }));
  const ex = props.exRank;
  if (ex) {
    list.push({
      key: 'ex',
      tag: 'EX',
      name: ex.name,
      descHtml: fmtDesc(ex.desc, ex.param_list),
      ex: true,
    });
  }
  return list;
});

const exMaterial = computed(() => {
  const mat = props.exRank && props.exRank.material;
  if (!mat || !mat.id) return null;
  const info = props.itemDb[String(mat.id)];
  return {
    icon: itemIconUrl(info && info.item_figure_icon_path),
    name: itemName(mat.id, props.nameCache, props.itemDb),
    num: mat.num || 1,
  };
});

const wallEl = ref<HTMLElement | null>(null);

type Fit = {
  cw: number;
  ch: number;
  mask: Uint8Array;
  bx0: number;
  by0: number;
  bx1: number;
  by1: number;
  tightAspect: number;
};

const GRID = 48;

function fitShard(img: HTMLImageElement): Fit | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;
  const cw = GRID;
  const ch = Math.max(1, Math.round((GRID * h) / w));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  try { ctx.drawImage(img, 0, 0, cw, ch); } catch { return null; }
  let data: Uint8ClampedArray;
  try { data = ctx.getImageData(0, 0, cw, ch).data; } catch { return null; }
  const mask = new Uint8Array(cw * ch);
  let bx0 = cw, by0 = ch, bx1 = -1, by1 = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (data[(y * cw + x) * 4 + 3] > 16) {
        mask[y * cw + x] = 1;
        if (x < bx0) bx0 = x;
        if (x > bx1) bx1 = x;
        if (y < by0) by0 = y;
        if (y > by1) by1 = y;
      }
    }
  }
  if (bx1 < 0) return null;
  const tightAspect = ((bx1 - bx0 + 1) / cw) / ((by1 - by0 + 1) / ch);
  return { cw, ch, mask, bx0, by0, bx1, by1, tightAspect };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

let resizeObs: ResizeObserver | null = null;

function clearLayout(shards: HTMLElement[]) {
  for (const sh of shards) {
    sh.style.removeProperty('--nk-x');
    sh.style.removeProperty('--nk-y');
    sh.style.removeProperty('--nk-w');
    sh.style.removeProperty('--nk-h');
    sh.style.removeProperty('--nk-cover-size');
  }
}

function layoutWall(): boolean {
  const wall = wallEl.value;
  if (!wall) return false;
  const shards = Array.from(wall.querySelectorAll<HTMLElement>('.nk-shard'));
  if (!shards.length) return false;
  if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
    clearLayout(shards);
    return true;
  }
  const fits = shards.map((sh) => {
    const img = sh.querySelector<HTMLImageElement>('img');
    if (!img || !img.naturalWidth) return null;
    if (!img.dataset.fitBound) {
      img.dataset.fitBound = '1';
      img.addEventListener('load', () => scheduleLayout());
    }
    return fitShard(img);
  });
  if (fits.some((f) => !f)) return false;
  const W = wall.clientWidth;
  const H = wall.clientHeight;
  if (W < 80 || H < 80) return false;

  const PAD = 10;
  const GAP = 16;
  const SAFE = 0.95;
  const n = shards.length;
  const perRow = Math.ceil(n / 2);
  const rows: number[][] = [];
  for (let r = 0; r * perRow < n; r++) {
    rows.push(Array.from({ length: Math.min(perRow, n - r * perRow) }, (_, k) => r * perRow + k));
  }
  const ar = fits.map((f) => clamp(f!.tightAspect, 0.4, 2.4));
  const innerW = (W - PAD * 2) * SAFE;
  const innerH = (H - PAD * 2) * SAFE;
  const availRowH = (innerH - GAP * (rows.length - 1)) / rows.length;
  const vJit = [[-6, 4, -4], [5, -5, 4]];

  rows.forEach((idxs, r) => {
    const order = r % 2 === 1 ? [...idxs].reverse() : idxs;
    const sumAr = idxs.reduce((s, i) => s + ar[i], 0);
    const usableW = innerW - GAP * (idxs.length - 1);
    const u = Math.min(usableW / sumAr, availRowH);
    let ws = idxs.map((i) => ar[i] * u);
    const sumW = ws.reduce((a, b) => a + b, 0);
    ws = ws.map((w) => (w * usableW) / sumW);
    const widthOf = new Map(idxs.map((i, k) => [i, ws[k]]));
    const hs = ws.map((w, k) => w / ar[idxs[k]]);
    const heightOf = new Map(idxs.map((i, k) => [i, hs[k]]));
    const maxH = Math.max(...hs);
    const rowTop = PAD + (H - PAD * 2 - innerH) / 2 + r * (availRowH + GAP);
    const baseY = rowTop + (availRowH - maxH) / 2;
    const rowW = ws.reduce((a, b) => a + b, 0) + GAP * (idxs.length - 1);
    let x = PAD + (W - PAD * 2 - rowW) / 2;
    order.forEach((di, k) => {
      const sh = shards[di];
      const w = widthOf.get(di)!;
      const h = heightOf.get(di)!;
      const y = clamp(baseY + (vJit[r]?.[k] || 0), PAD, H - PAD - h);
      const A = ar[di];
      sh.style.setProperty('--nk-x', x.toFixed(1) + 'px');
      sh.style.setProperty('--nk-y', y.toFixed(1) + 'px');
      sh.style.setProperty('--nk-w', w.toFixed(1) + 'px');
      sh.style.setProperty('--nk-h', h.toFixed(1) + 'px');
      sh.style.setProperty('--nk-ar', A.toFixed(3));
      sh.style.setProperty('--nk-cover-size', (w / Math.sqrt(0.8 * A)).toFixed(1) + 'px');
      x += w + GAP;
    });
  });
  return true;
}

function scheduleLayout(tries = 30) {
  setTimeout(() => {
    if (!layoutWall() && tries > 0) scheduleLayout(tries - 1);
  }, 30);
}

onMounted(() => {
  layoutWall();
  scheduleLayout();
  if (wallEl.value && typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(() => layoutWall());
    resizeObs.observe(wallEl.value);
  }
});

onBeforeUnmount(() => {
  resizeObs?.disconnect();
  resizeObs = null;
});

watch(() => props.ranks.map(([num]) => num).join(','), () => nextTick(() => scheduleLayout()));

watch(() => cards.value.length, (n) => {
  if (rankPick.value > n - 1) rankPick.value = Math.max(n - 1, 0);
});

const picked = computed(() => cards.value[rankPick.value] || null);

const descHtml = computed(() => {
  const hit = picked.value;
  return hit ? hit.descHtml : '';
});

const total = computed(() => String(cards.value.length).padStart(2, '0'));
</script>

<template>
  <section class="nk-deck__scr nk-deck__scr--eidolons">
    <aside class="nk-dside">
      <div class="nk-dside__h"><h2>{{ t('char.sec.eidolons') }}</h2><span>03</span></div>

      <div v-if="picked" class="nk-efeat">
        <div class="nk-efeat__top">
          <span class="nk-efeat__tag" :class="{ 'nk-efeat__tag--ex': picked.ex }">{{ picked.tag }}</span>
          <span class="nk-efeat__idx">{{ String(rankPick + 1).padStart(2, '0') }} / {{ total }}</span>
        </div>
        <h3 :key="picked.key" class="nk-efeat__name">{{ picked.name }}</h3>
        <p :key="picked.key" class="nk-efeat__d" v-html="descHtml"></p>
        <div v-if="picked.ex && exMaterial" class="nk-exrank__mat">
          <img class="nk-exrank__maticon" v-bind="imgAttrs(exMaterial.icon)" alt="" loading="lazy">
          <span class="nk-exrank__matname">{{ exMaterial.name }}</span>
          <span class="nk-exrank__matnum">×{{ exMaterial.num }}</span>
        </div>
      </div>

      <div class="nk-elist" role="group" :aria-label="t('char.sec.eidolons')">
        <button
          v-for="(c, i) in cards"
          :key="c.key"
          type="button"
          class="nk-elist__item"
          :class="{ 'is-hot': rankPick === i, 'nk-elist__item--ex': c.ex }"
          :aria-pressed="rankPick === i"
          @click="rankPick = i"
        >
          <span class="nk-elist__no">{{ c.tag }}</span>
          <span class="nk-elist__n">{{ c.name }}</span>
        </button>
      </div>
    </aside>

    <div class="nk-dwall">
      <div ref="wallEl" class="nk-eido" role="group" :aria-label="t('char.sec.eidolons')">
        <button
          v-for="([num, rk], i) in ranks"
          :key="num"
          type="button"
          class="nk-shard"
          :class="{ 'is-on': rankPick === i }"
          :aria-pressed="rankPick === i"
          @click="rankPick = i"
        >
          <span class="nk-shard__clip">
            <CdnImage class="nk-shard__art" :src="eidolonIconUrl(charId, num)" alt="" />
          </span>
          <span class="nk-shard__cap">
            <span class="nk-shard__badge">{{ num }}</span>
            <span class="nk-shard__name">{{ rk.name }}</span>
          </span>
        </button>
      </div>
    </div>
  </section>
</template>
