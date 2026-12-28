<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

const props = defineProps<{
  items: { id: string; label: string; note: string }[];
  label: string;
}>();

const compactNotes = computed(() => {
  const counts = new Map<string, number>();
  for (const { note } of props.items) counts.set(note, (counts.get(note) ?? 0) + 1);
  return new Set([...counts].filter(([note, count]) => note && count === 1).map(([note]) => note));
});

const strip = ref<HTMLElement>();
const singleRow = ref(false);
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry) singleRow.value = entry.contentRect.height <= 48;
  });
  if (strip.value) observer.observe(strip.value);
});
onUnmounted(() => observer?.disconnect());

function jump(id: string): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}
</script>

<template>
  <nav ref="strip" class="nk-idxstrip" :class="{ 'nk-idxstrip--single': singleRow }" :aria-label="label">
    <span class="nk-idxstrip__label">{{ label }}</span>
    <span class="nk-idxstrip__rule" aria-hidden="true"></span>
    <ul class="nk-idxstrip__list">
      <li v-for="it in items" :key="it.id">
        <button class="nk-idxstrip__item" type="button" :aria-label="[it.note, it.label].join(' ')" @click="jump(it.id)">
          <span v-if="it.note" class="nk-idxstrip__no">{{ it.note }}</span>
          <span :class="{ 'nk-idxstrip__detail': compactNotes.has(it.note) }">{{ it.label }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>
