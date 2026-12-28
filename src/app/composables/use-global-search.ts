import { computed, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { cwCostKey, pathLabel } from '../../lib/enum-labels';
import { labelText as t } from '../../lib/messages';
import { getSavedTrailblazerGender } from '../../lib/trailblazer';
import type { CatalogItem } from '../catalog/types';
import { useAppStore } from '../stores/app';
import { useLoadGeneration } from './use-load-generation';

interface SearchEntry {
  to: string;
  name: string;
  category: string;
  cw: boolean;
}

const STORAGE_KEY = 'HSR_WIKI_RECENT';
const LIMIT = 12;

function entryCategory(category: string, id: string, item: CatalogItem): string {
  if (Number(item.variantCount) > 1) return `${category} · ${t('mob.badge.variant', { i: item.variantIndex, n: item.variantCount })}`;
  const cost = id === 'currency-role' && cwCostKey(String(item.rarity));
  if (cost) return `${category} · ${t(cost)}`;
  if (id === 'character' && item.path) return `${category} · ${pathLabel(String(item.path))}`;
  if (id === 'endgame') return `${category} · ${item.id}`;
  return category;
}

function readRecent(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(stored)) return stored.filter(path => typeof path === 'string').slice(0, LIMIT);
  } catch {}
  return [];
}

export function useGlobalSearch() {
  const app = useAppStore();
  const router = useRouter();
  const route = useRoute();
  const query = ref('');
  const loading = ref(false);
  const failed = ref(false);
  const recent = shallowRef(readRecent());
  const entries = shallowRef(new Map<string, SearchEntry>());
  const loadGen = useLoadGeneration();
  let indexedGender: ReturnType<typeof getSavedTrailblazerGender> | undefined;

  function saveRecent(paths: string[]) {
    recent.value = paths;
    try {
      if (paths.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(paths));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  watch(() => route.path, path => {
    if (!route.params.id) return;
    const canonical = path.replace(/\/$/, '');
    saveRecent([canonical, ...recent.value.filter(p => p !== canonical)].slice(0, LIMIT));
  }, { immediate: true });

  async function open() {
    query.value = '';
    const gender = getSavedTrailblazerGender();
    if (indexedGender === gender && !failed.value) return;
    indexedGender = gender;
    const gen = loadGen.begin();
    loading.value = true;
    failed.value = false;
    entries.value = new Map();
    try {
      const { CATALOG_PAGES } = await import('../catalog/pages');
      const batches = await Promise.allSettled(Object.values(CATALOG_PAGES).map(async page => {
        const catalog = router.resolve({ name: `catalog-${page.id}` });
        const items = await page.fetchData?.({ version: app.version }) ?? [];
        const args = Object.fromEntries(Object.entries(page.titleArgs ?? {}).map(([k, key]) => [k, t(key)]));
        const category = t(page.titleKey, args);
        return items.filter(item => item.name).map(item => ({
          to: item.href || `${catalog.path}?q=${encodeURIComponent(item.name)}`,
          name: item.name,
          category: entryCategory(category, page.id, item),
          cw: Boolean(catalog.meta.cw),
        }));
      }));
      if (!loadGen.isCurrent(gen)) return;
      const index = new Map<string, SearchEntry>();
      for (const batch of batches) {
        if (batch.status === 'rejected') failed.value = true;
        else for (const entry of batch.value) index.set(entry.to, entry);
      }
      entries.value = index;
    } catch {
      if (loadGen.isCurrent(gen)) failed.value = true;
    } finally {
      if (loadGen.isCurrent(gen)) loading.value = false;
    }
  }

  const results = computed(() => {
    const needle = query.value.trim().toLowerCase();
    if (!needle) return recent.value.flatMap(path => entries.value.get(path) ?? []);
    const cw = Boolean(route.meta.cw);
    const hits = [];
    for (const entry of entries.value.values()) {
      const name = entry.name.toLowerCase();
      const at = name.indexOf(needle);
      if (at >= 0) hits.push({ entry, other: Number(entry.cw !== cw), rank: name === needle ? -1 : at });
    }
    hits.sort((a, b) => a.other - b.other || a.rank - b.rank);
    return hits.slice(0, LIMIT).map(hit => hit.entry);
  });

  const hasHistory = computed(() => recent.value.length > 0);
  return { query, loading, failed, results, hasHistory, open, clearHistory: () => saveRecent([]) };
}
