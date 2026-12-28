import { afterEach, describe, expect, it, vi } from 'vitest';

const { fakeCtor, failingCtor } = vi.hoisted(() => {
  class FakeCtor {
    static __tag = 'fake';
    constructor(_container: HTMLElement, _config: unknown) {
    }
    dispose(): void {
    }
  }
  class FailingCtor {
    constructor(_container: HTMLElement, config: { error?: (p: unknown, msg: string) => void }) {
      config.error?.(this, 'simulated failure');
    }
    dispose(): void {
    }
  }
  return { fakeCtor: FakeCtor, failingCtor: FailingCtor };
});

vi.mock('../runtime', () => ({
  getSpineCtor: (version: string) => (version === 'fail' ? failingCtor : fakeCtor),
}));

import { createSpinePlayer } from '../player';

afterEach(() => {
  vi.useRealTimers();
});

describe('createSpinePlayer 兜底结算', () => {
  it('等待首帧时取消，立即释放播放器且不再触发超时', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const dispose = vi.spyOn(fakeCtor.prototype, 'dispose');
    const result = createSpinePlayer(document.createElement('div'), 'player:1003',
      { skelUrl: 's.skel', atlasUrl: 's.atlas' }, '4.2', { signal: controller.signal });
    controller.abort();
    await expect(result).resolves.toBeNull();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    dispose.mockRestore();
  });

  it('资源加载挂起（success/error 均不触发）：20s 整体超时按失败结算返回 null', async () => {
    vi.useFakeTimers();
    const el = document.createElement('div');
    const p = createSpinePlayer(el, 'player:1001', { skelUrl: 'https://x/s.skel', atlasUrl: 'https://x/s.atlas' }, '4.2');
    await vi.advanceTimersByTimeAsync(20_000);
    await expect(p).resolves.toBeNull();
  });

  it('error 回调：立即按失败结算返回 null（不等超时）', async () => {
    const el = document.createElement('div');
    const p = createSpinePlayer(el, 'player:1002', { skelUrl: 'https://x/s.skel', atlasUrl: 'https://x/s.atlas' }, 'fail' as never);
    await expect(p).resolves.toBeNull();
  });
});
