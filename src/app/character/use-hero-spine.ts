import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { initSpineViewer } from './spine';

export function useHeroSpine(charId: () => string) {
  const spineReady = ref(false);
  const spineVisible = ref(false);
  let host: HTMLElement | null = null;
  let cleanup: (() => void) | null = null;

  function setSpineEl(el: unknown): void {
    host = (el as HTMLElement | null) ?? null;
  }

  function showStatic(): void {
    spineReady.value = false;
    spineVisible.value = false;
  }

  function start(id: string): void {
    cleanup?.();
    cleanup = null;
    showStatic();
    if (!id || !host) return;
    host.innerHTML = '';
    cleanup = initSpineViewer(host, id, () => {
      if (charId() !== id) return;
      spineReady.value = true;
      spineVisible.value = true;
    }, { onError: showStatic });
  }

  function toggle(): void {
    if (!spineReady.value) return;
    spineVisible.value = !spineVisible.value;
  }

  onMounted(async () => {
    await nextTick();
    start(charId());
  });

  watch(charId, async (id) => {
    await nextTick();
    start(id);
  });

  onBeforeUnmount(() => {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  });

  return { spineReady, spineVisible, toggle, setSpineEl, showStatic };
}
