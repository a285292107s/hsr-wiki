import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, reactive } from 'vue';
import { setTrailblazerGender } from '../../../lib/trailblazer';
import { useGlobalSearch } from '../use-global-search';

const route = reactive({ path: '/character', params: { id: '' }, meta: { cw: false } });
const loadCharacters = vi.fn(async () => [
  { name: 'Alpha Prime', href: '/character/1' },
  { name: 'Alpha', href: '/character/2' },
]);

vi.mock('../../stores/app', () => ({ useAppStore: () => ({ version: '' }) }));
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({
    resolve: ({ name }: { name: string }) => ({ path: '/currency/item', meta: { cw: name.startsWith('catalog-currency') } }),
  }),
}));
vi.mock('../../catalog/pages', () => ({
  CATALOG_PAGES: {
    character: { id: 'character', titleKey: 'catalog.character.title', fetchData: loadCharacters },
    equipment: {
      id: 'currency-equipment',
      titleKey: 'nav.cwEquipment',
      fetchData: async () => [{ name: 'Alpha & 1' }],
    },
  },
}));

let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  localStorage.clear();
  route.path = '/character';
  route.params.id = '';
  route.meta.cw = false;
  scope = effectScope();
  loadCharacters.mockClear();
});
afterEach(() => {
  scope.stop();
  localStorage.clear();
});

describe('全局搜索', () => {
  it('按需索引，当前模式优先，精确名称在前，开拓者性别变更后重建索引', async () => {
    const search = scope.run(useGlobalSearch)!;
    expect(loadCharacters).not.toHaveBeenCalled();
    await search.open();
    search.query.value = '  alpha ';
    expect(search.results.value.map(r => r.name)).toEqual(['Alpha', 'Alpha Prime', 'Alpha & 1']);
    route.meta.cw = true;
    expect(search.results.value[0].to).toBe('/currency/item?q=Alpha%20%26%201');
    await search.open();
    expect(loadCharacters).toHaveBeenCalledTimes(1);
    setTrailblazerGender('male');
    await search.open();
    expect(loadCharacters).toHaveBeenCalledTimes(2);
  });

  it('直达详情即记录，重复查阅置顶，重建后可清空，忽略失效路径', async () => {
    localStorage.setItem('HSR_WIKI_RECENT', JSON.stringify(['/character/999', '/character/2']));
    route.params.id = '1';
    route.path = '/character/1/';
    const search = scope.run(useGlobalSearch)!;
    await search.open();
    expect(search.results.value.map(r => r.to)).toEqual(['/character/1', '/character/2']);
    route.path = '/character/2';
    await nextTick();
    route.params.id = '';
    route.path = '/character';
    await nextTick();
    const restored = scope.run(useGlobalSearch)!;
    await restored.open();
    expect(restored.results.value.map(r => r.to)).toEqual(['/character/2', '/character/1']);
    restored.clearHistory();
    expect(restored.results.value).toEqual([]);
    expect(localStorage.getItem('HSR_WIKI_RECENT')).toBeNull();
  });

  it('部分目录失败保留可用结果，下次打开重试', async () => {
    loadCharacters.mockRejectedValueOnce(new Error());
    const search = scope.run(useGlobalSearch)!;
    await search.open();
    search.query.value = 'Alpha';
    expect(search.failed.value).toBe(true);
    expect(search.results.value.map(r => r.name)).toEqual(['Alpha & 1']);
    await search.open();
    expect(search.failed.value).toBe(false);
    expect(search.loading.value).toBe(false);
  });
});
