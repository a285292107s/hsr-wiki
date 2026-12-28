// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';

const DATA = '/data/cn/characters.json';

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
  return { local };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loadLocalJSON：直接读取中文 JSON', () => {
  it('原样返回且只发一次请求', async () => {
    const { local } = await fresh();
    const body = { name: '三月七', tags: ['冰'], n: 1 };
    const fetchMock = routedFetch({ [DATA]: body });
    vi.stubGlobal('fetch', fetchMock);

    await expect(local.loadLocalJSON(DATA.replace('/data/cn/', ''), 'char_1001')).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(DATA);
  });
  it('单例并发复用，失败后允许重试', async () => {
    const { local } = await fresh();
    const fetchMock = routedFetch({ [DATA]: [{ name: '三月七' }] });
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    const load = local.singletonLocalData('characters.json');
    await expect(load()).rejects.toThrow('offline');
    const [a, b] = await Promise.all([load(), load()]);
    expect(a).toEqual([{ name: '三月七' }]);
    expect(b).toBe(a);
    expect(await load()).toBe(a);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
