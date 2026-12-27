// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';

const DATA = '/data/cn/characters.json';
const PACK_CN = '/data/i18n/cn/characters.index.json';
const PACK_EN = '/data/i18n/en/characters.index.json';
const DETAIL_GROUP = `characters.${1001 % 32}`;
const PACK_DETAIL_CN = `/data/i18n/cn/${DETAIL_GROUP}.json`;

function routedFetch(routes: Record<string, unknown>) {
  return vi.fn(async (url: string) => {
    const hit = Object.keys(routes).find((k) => url.includes(k));
    if (!hit) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => JSON.stringify(routes[hit]) };
  });
}

async function fresh() {
  vi.resetModules();
  const local = await import('../api/local');
  const active = await import('../../lib/i18n/active');
  active.resetActiveLocale();
  return { local, active };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loadLocalJSON：未令牌化结构层（迁移期 / 语言无关数据）', () => {
  it('原样返回且不发语言包请求', async () => {
    const { local } = await fresh();
    const body = { name: '三月七', tags: ['冰'], n: 1 };
    const fetchMock = routedFetch({ [DATA]: body });
    vi.stubGlobal('fetch', fetchMock);

    await expect(local.loadLocalJSON(DATA.replace('/data/cn/', ''), 'char_1001')).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(DATA);
  });
});

describe('loadLocalJSON：已令牌化结构层', () => {
  it('结构、当前语言包和本地 Spine 清单使用同一构建版本', async () => {
    vi.stubGlobal('__DATA_REVISION__', 'deadbeef');
    const { local, active } = await fresh();
    active.setActiveLocale('en');
    const spine = await import('../api/spine');
    const manifest = '/data/cn/spine-manifest-official.json';
    const fetchMock = routedFetch({
      [DATA]: { name: '$t:111' }, [PACK_EN]: { '111': 'March 7th' }, [manifest]: {},
    });
    vi.stubGlobal('fetch', fetchMock);
    await local.loadLocalJSON('characters.json', 'list');
    await spine.loadSpineOfficialManifest();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(
      [DATA, PACK_EN, manifest].map((url) => `${url}?v=deadbeef`),
    );
  });

  it('缺键时仅重取一次同组的结构和语言包，后续请求复用新包', async () => {
    const { local } = await fresh();
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = url === DATA ? { name: '$t:2' }
        : init.cache === 'reload' ? { '2': 'new' } : { '1': 'old' };
      return { ok: true, text: async () => JSON.stringify(body) };
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(local.loadLocalJSON('characters.json', 'a')).resolves.toEqual({ name: 'new' });
    await expect(local.loadLocalJSON('characters.json', 'b')).resolves.toEqual({ name: 'new' });
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.cache])).toEqual([
      [DATA, undefined], [PACK_CN, undefined], [DATA, 'reload'], [PACK_CN, 'reload'], [DATA, undefined],
    ]);
  });

  it('取当前语言的语言包并解析令牌', async () => {
    const { local } = await fresh();
    const fetchMock = routedFetch({
      [DATA]: { name: '$t:111', tags: ['$t:222', 'plain'] },
      [PACK_CN]: { '111': '三月七', '222': '冰' },
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(local.loadLocalJSON(DATA.replace('/data/cn/', ''), 'char_1001')).resolves.toEqual({
      name: '三月七',
      tags: ['冰', 'plain'],
    });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([DATA, PACK_CN]);
  });

  it('按当前语言取对应语言包（切换语言即换路径）', async () => {
    const { local, active } = await fresh();
    const fetchMock = routedFetch({
      [DATA]: { name: '$t:111' },
      [PACK_EN]: { '111': 'March 7th' },
    });
    vi.stubGlobal('fetch', fetchMock);
    active.setActiveLocale('en');

    await expect(local.loadLocalJSON(DATA.replace('/data/cn/', ''), 'char_1001')).resolves.toEqual({
      name: 'March 7th',
    });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([DATA, PACK_EN]);
  });

  it('语言包缺键 → NkError（不静默漏字）', async () => {
    const { local } = await fresh();
    const fetchMock = routedFetch({
      [DATA]: { name: '$t:999' },
      [PACK_CN]: { '111': '三月七' },
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(local.loadLocalJSON(DATA.replace('/data/cn/', ''), 'char_1001')).rejects.toMatchObject({
      name: 'NkError',
      message: expect.stringContaining('999'),
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('同一 (语言, 分组) 的包只取一次（同分片多文件共享）', async () => {
    const { local } = await fresh();
    const fetchMock = routedFetch({
      '/data/cn/characters/1001.json': { name: '$t:111' },
      '/data/cn/characters/1033.json': { name: '$t:222' },
      [PACK_DETAIL_CN]: { '111': '三月七', '222': '丹恒' },
    });
    vi.stubGlobal('fetch', fetchMock);

    await local.loadLocalJSON('characters/1001.json', 'char_1001');
    await local.loadLocalJSON('characters/1033.json', 'char_1033');
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes('/i18n/'))).toHaveLength(1);
  });

  it('顶层索引与详情目录取不同分组包（索引包不背详情正文）', async () => {
    const { local } = await fresh();
    const fetchMock = routedFetch({
      [DATA]: { name: '$t:111' },
      '/data/cn/characters/1001.json': { name: '$t:222' },
      [PACK_CN]: { '111': '三月七' },
      [PACK_DETAIL_CN]: { '222': '丹恒' },
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(local.loadLocalJSON('characters.json', 'list')).resolves.toEqual({ name: '三月七' });
    await expect(local.loadLocalJSON('characters/1001.json', 'char_1001')).resolves.toEqual({ name: '丹恒' });
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toEqual([
      DATA, PACK_CN, '/data/cn/characters/1001.json', PACK_DETAIL_CN,
    ]);
  });
});

describe('singletonLocalData', () => {
  it('上一语言的迟到失败不能清空下一语言的单例', async () => {
    const { singletonOf } = await import('../api/singleton');
    let lang = 'cn';
    let reject!: (error: Error) => void;
    const loader = vi.fn(() => lang === 'cn'
      ? new Promise<string>((_, fail) => { reject = fail; })
      : Promise.resolve(lang));
    const get = singletonOf(loader, () => lang);
    const first = get();
    lang = 'en';
    const second = get();
    reject(new Error('late'));
    await expect(first).rejects.toThrow('late');
    await expect(second).resolves.toBe('en');
    expect(get()).toBe(second);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('并发/重复调用只请求一次', async () => {
    const { local } = await fresh();
    const body = [{ id: 1001, name: '$t:111' }];
    const fetchMock = routedFetch({
      [DATA]: body,
      [PACK_CN]: { '111': '三月七' },
    });
    vi.stubGlobal('fetch', fetchMock);

    const load = local.singletonLocalData<unknown>('characters.json');
    const [a, b] = await Promise.all([load(), load()]);
    await load();
    expect(a).toEqual([{ id: 1001, name: '三月七' }]);
    expect(b).toEqual(a);
    expect(fetchMock.mock.calls.filter((c) => String(c[0]) === DATA)).toHaveLength(1);
  });

  it('切换语言后槽位重建（不返回上一语言的数据）', async () => {
    const { local, active } = await fresh();
    const fetchMock = routedFetch({
      [DATA]: { name: '$t:111' },
      [PACK_CN]: { '111': '三月七' },
      [PACK_EN]: { '111': 'March 7th' },
    });
    vi.stubGlobal('fetch', fetchMock);

    const load = local.singletonLocalData<{ name: string }>('characters.json');
    await expect(load()).resolves.toEqual({ name: '三月七' });
    active.setActiveLocale('en');
    await expect(load()).resolves.toEqual({ name: 'March 7th' });
  });
});
