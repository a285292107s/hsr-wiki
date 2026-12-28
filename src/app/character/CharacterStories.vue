<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { labelText as t } from '../../lib/messages';
import SectionTitle from './SectionTitle.vue';

const props = defineProps<{ stories?: Record<string, string | null> }>();
const emit = defineEmits<{ change: [] }>();
const numeral = new Intl.NumberFormat('zh-CN-u-nu-hanidec');
const intro = computed(() => props.stories?.['0']?.replace(/\\n/g, '\n').trim());
const chapters = computed(() => Object.entries(props.stories ?? {})
  .filter(([key, text]) => key !== '0' && text?.trim())
  .sort(([a], [b]) => Number(a) - Number(b))
  .map(([key, text]) => ({
    key,
    idx: numeral.format(Number(key)),
    text: text!.replace(/\\n/g, '\n').trim(),
  })));
const current = ref(0);
const chapter = computed(() => chapters.value[current.value]);
const reader = ref<HTMLElement | null>(null);
const heading = ref<HTMLElement | null>(null);

async function selectChapter(index: number, fromPager = false): Promise<void> {
  if (!chapters.value[index]) return;
  current.value = index;
  await nextTick();
  emit('change');
  if (fromPager) heading.value?.focus({ preventScroll: true });
  reader.value?.scrollIntoView({ block: 'start', behavior: 'instant' });
}

function navigate(event: KeyboardEvent): void {
  const buttons = (event.currentTarget as HTMLElement).querySelectorAll('button');
  const position = Array.from(buttons).indexOf(event.target as HTMLButtonElement);
  const last = buttons.length - 1;
  const target: Record<string, number> = {
    ArrowLeft: position - 1, ArrowUp: position - 1, ArrowRight: position + 1, ArrowDown: position + 1,
    Home: 0, End: last,
  };
  const index = target[event.key];
  if (index == null) return;
  event.preventDefault();
  buttons[index]?.focus({ preventScroll: true });
  void selectChapter(index);
}
</script>

<template>
  <SectionTitle section="stories" />
  <div class="nk-stories">
    <p v-if="intro" class="nk-stories__intro">{{ intro }}</p>
    <div v-if="chapter" ref="reader" class="nk-stories__reader">
      <nav class="nk-stories__nav" :aria-label="t('char.storyIndex')" @keydown="navigate">
        <button
          v-for="(item, i) in chapters" :key="item.key" type="button"
          :aria-current="i === current ? 'step' : undefined" aria-controls="nk-story-body"
          @click="selectChapter(i)"
        >{{ t('char.storyTab', { idx: item.idx }) }}</button>
      </nav>
      <article id="nk-story-body" class="nk-story" aria-labelledby="nk-story-heading">
        <h3 id="nk-story-heading" ref="heading" tabindex="-1">{{ t('char.storyLabel', { idx: chapter.idx }) }}</h3>
        <div class="nk-story__text">{{ chapter.text }}</div>
        <div v-if="chapters.length > 1" class="nk-story__pager">
          <button type="button" :disabled="current === 0" @click="selectChapter(current - 1, true)">
            <span aria-hidden="true">←</span> {{ t('char.storyPrev') }}
          </button>
          <span>{{ String(current + 1).padStart(2, '0') }} / {{ String(chapters.length).padStart(2, '0') }}</span>
          <button type="button" :disabled="current === chapters.length - 1" @click="selectChapter(current + 1, true)">
            {{ t('char.storyNext') }} <span aria-hidden="true">→</span>
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
