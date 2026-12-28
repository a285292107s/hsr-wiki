
import type { SpinePlayerConfig, SpinePlayerCtor, SpinePlayerInstance, SpineRuntimeVersion } from './types';
import { disposeSpineEntry, registerSpineEntry } from './registry';
import { getSpineCtor } from './runtime';

export function pickAnimName(names: string[]): string {
  return names.find((n) => n === 'idle') || names.find((n) => /idle|standby|stand/i.test(n)) || names[0] || '';
}

export function playFirstAnimation(p: SpinePlayerInstance): boolean {
  try {
    const anims = (p.skeleton && p.skeleton.data && p.skeleton.data.animations) || [];
    const chosen = pickAnimName(anims.map((a) => a.name));
    if (!chosen) return false;
    p.setAnimation(chosen);
    p.play();
    return true;
  } catch (e) {
    console.warn('[nk-wiki] spine 动画选择失败:', e);
    return false;
  }
}

export function disposePlayer(p: SpinePlayerInstance): void {
  try {
    const gl = p.context && p.context.gl;
    if (gl && typeof gl.getExtension === 'function') gl.getExtension('WEBGL_lose_context')?.loseContext();
    p.dispose();
  } catch {
  }
}

export function applyQualityFixes(p: SpinePlayerInstance): void {
  try {
    const atlasUrl = (p.config && p.config.atlasUrl) || '';
    const atlas = p.assetManager && atlasUrl ? p.assetManager.require(atlasUrl) : null;
    const gl = p.context && p.context.gl;
    if (atlas && atlas.pages && gl) {
      for (const page of atlas.pages) {
        if (page.texture) {
          page.texture.bind();
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        }
      }
    }
  } catch {
  }
}

const PLAYER_SETTLE_TIMEOUT_MS = 20_000;

function hasVisibleFrame(canvas: HTMLCanvasElement): boolean {
  if (!canvas.width || !canvas.height) return false;
  const sample = document.createElement('canvas');
  sample.width = sample.height = 16;
  const ctx = sample.getContext('2d');
  if (!ctx) return false;
  ctx.drawImage(canvas, 0, 0, sample.width, sample.height);
  const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] > 0 && (pixels[i] || pixels[i + 1] || pixels[i + 2])) return true;
  }
  return false;
}

export function createSpinePlayer(
  container: HTMLElement,
  key: string,
  cfg: SpinePlayerConfig,
  runtimeVersion: SpineRuntimeVersion = '4.2',
  lifecycle?: { signal: AbortSignal; onError?: () => void },
): Promise<SpinePlayerInstance | null> {
  return new Promise((resolve) => {
    const signal = lifecycle?.signal;
    if (signal?.aborted) return resolve(null);
    const Ctor = getSpineCtor(runtimeVersion);
    if (!Ctor) return resolve(null);
    try {
      let created: SpinePlayerInstance | null = null;
      let settled = false;
      let playing = false;
      let ready = false;
      let nextSample = 0;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const settle = (p: SpinePlayerInstance | null): void => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', cancel);
        if (timer !== null) clearTimeout(timer);
        resolve(p);
      };
      function cancel(): void {
        if (settled) return;
        settle(null);
        if (created) disposePlayer(created);
      }

      const finalCfg = { ...cfg };
      if (runtimeVersion === '4.1') delete finalCfg.fit;
      const player = new Ctor(container, {
        ...finalCfg,
        alpha: true,
        backgroundColor: '00000000',
        premultipliedAlpha: false,
        showControls: false,
        showLoading: false,
        success(p) {
          if (settled) return;
          applyQualityFixes(p);
          playing = playFirstAnimation(p);
          if (!playing) {
            settle(null);
            disposePlayer(p);
          }
        },
        draw(p) {
          if (settled || !playing || !p.canvas || performance.now() < nextSample) return;
          nextSample = performance.now() + 250;
          try {
            if (!hasVisibleFrame(p.canvas)) return;
          } catch {
            settle(null);
            disposePlayer(p);
            return;
          }
          ready = true;
          registerSpineEntry(key, {
            dispose: () => {
              ready = false;
              disposePlayer(p);
            },
            gl: p.context?.gl ?? null,
          });
          settle(p);
        },
        error(_p, msg) {
          console.warn('[nk-wiki] spine-player 渲染失败:', msg);
          if (ready) {
            disposeSpineEntry(key);
            lifecycle?.onError?.();
          } else {
            cancel();
          }
        },
      });
      created = player;

      if (settled) return;
      signal?.addEventListener('abort', cancel, { once: true });
      timer = setTimeout(() => {
        console.warn('[nk-wiki] spine-player 渲染超时，已按失败结算');
        cancel();
      }, PLAYER_SETTLE_TIMEOUT_MS);
    } catch (e) {
      console.warn('[nk-wiki] spine 渲染创建失败:', e);
      resolve(null);
    }
  });
}

export interface PlayerOutcome {
  ok: boolean;
  err: string;
  player: SpinePlayerInstance | null;
  created: SpinePlayerInstance | null;
}

const SETTLE_TIMEOUT_MS = 30_000;

export function spawnPlayer(
  Ctor: SpinePlayerCtor,
  host: HTMLElement,
  cfg: SpinePlayerConfig,
  hooks?: { onSuccess?: (p: SpinePlayerInstance) => void; onDraw?: (p: SpinePlayerInstance) => void },
  timeoutMs = SETTLE_TIMEOUT_MS,
): Promise<PlayerOutcome> {
  return new Promise((resolve) => {
    let settled = false;
    let created: SpinePlayerInstance | null = null;
    const timer = setTimeout(() => {
      settle({ ok: false, err: `渲染超时（${Math.round(timeoutMs / 1000)}s）`, player: null });
    }, timeoutMs);
    const settle = (r: Omit<PlayerOutcome, 'created'>): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...r, created });
    };
    try {
      const player = new Ctor(host, {
        ...cfg,
        alpha: true,
        backgroundColor: '00000000',
        premultipliedAlpha: false,
        showControls: false,
        showLoading: false,
        success(p) {
          hooks?.onSuccess?.(p);
          settle({ ok: true, err: '', player: p });
        },
        error(_p, msg) {
          settle({ ok: false, err: String(msg), player: null });
        },
        draw(p) {
          hooks?.onDraw?.(p);
        },
      });
      created = player;
      if (!player) settle({ ok: false, err: 'player 实例创建失败', player: null });
    } catch (e) {
      settle({ ok: false, err: String(e), player: null });
    }
  });
}
