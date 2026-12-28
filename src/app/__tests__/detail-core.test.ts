import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { createDetailCore } from '../stores/detail-core';
import { useLightconeStore } from '../stores/lightcone';
import { useAppStore } from '../stores/app';
import { useCharacterStore } from '../stores/character';
import { loadLocalBuildNames, loadLocalCharacter, loadLocalLightConeDetail } from '../../services/api';
import type { LightConeDetail, NameCache } from '../../services/types';

vi.mock('../../services/api', () => ({
  loadLocalLightConeDetail: vi.fn(),
  loadLocalCharacter: vi.fn(),
  loadLocalBuildNames: vi.fn(),
  loadLocalItemDb: async () => ({}),
  loadManifest: async () => ({}),
  resolveVersion: () => '',
}));
vi.mock('../seo', () => ({ pageTitle: (name: string) => name }));

afterEach(() => {
  document.title = '';
  vi.resetAllMocks();
});

describe('详情加载生命周期', () => {
  it('reset 后迟到的结果不能写回数据和页面标题', async () => {
    const core = createDetailCore<string>();
    const request = core.load('a', async () => 'A', { title: (d) => d });
    core.reset();
    document.title = 'B';
    await request;
    expect(core.id.value).toBe('');
    expect(core.data.value).toBeNull();
    expect(core.loading.value).toBe(false);
    expect(core.error.value).toBeNull();
    expect(document.title).toBe('B');
  });

  it('切换条目后旧请求显式 submit 和异常都不能污染新一代', async () => {
    const core = createDetailCore<string>();
    const old = core.load('a', async ({ submit }) => {
      await Promise.resolve();
      submit('A');
      throw new Error('late');
    }, { title: (d) => d });
    let finish!: (d: string) => void;
    const current = core.load('b', () => new Promise((resolve) => { finish = resolve; }), { title: (d) => d });
    await old;
    expect(core.data.value).toBeNull();
    expect(core.error.value).toBeNull();
    expect(core.loading.value).toBe(true);
    expect(document.title).toBe('');
    finish('B');
    await current;
    expect(core.data.value).toBe('B');
    expect(document.title).toBe('B');
  });

  it('作用域释放后不接受分段加载的后续写入', async () => {
    const scope = effectScope();
    const core = scope.run(() => createDetailCore<string>())!;
    let current = true;
    const request = core.load('a', async ({ isCurrent, submit }) => {
      submit('first');
      await Promise.resolve();
      current = isCurrent();
      submit('late');
      return 'late';
    });
    expect(core.data.value).toBe('first');
    scope.stop();
    await request;
    expect(current).toBe(false);
    expect(core.data.value).toBe('first');
  });

  it('切换角色后旧配装名称迟到不能覆盖当前名称', async () => {
    setActivePinia(createPinia());
    const app = useAppStore();
    const store = useCharacterStore();
    vi.mocked(loadLocalCharacter).mockImplementation(async (name) => ({
      name, stats: {}, skills: {}, ranks: {}, skill_trees: {},
      rarity: '5', damage_type: 'Ice', base_type: 'Warrior',
    }));
    let finish!: (names: NameCache) => void;
    vi.mocked(loadLocalBuildNames)
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
      .mockResolvedValueOnce({ '1313': 'B' });
    const old = store.load('a');
    await vi.waitFor(() => expect(loadLocalBuildNames).toHaveBeenCalledOnce());
    await store.load('b');
    finish({ '1313': 'A' });
    await old;
    expect(app.nameCache).toEqual({ '1313': 'B' });
  });

  it('过期的光锥请求不重置当前叠影等级', async () => {
    setActivePinia(createPinia());
    const store = useLightconeStore();
    let finish!: (d: LightConeDetail) => void;
    vi.mocked(loadLocalLightConeDetail)
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
      .mockResolvedValueOnce({ name: 'B', skill: {} } as LightConeDetail);
    const old = store.load('a');
    await store.load('b');
    store.setRank(4);
    finish({ name: 'A', skill: {} } as LightConeDetail);
    await old;
    expect(store.rank).toBe(4);
    expect(store.data?.name).toBe('B');
    expect(document.title).toBe('B');
  });
});
