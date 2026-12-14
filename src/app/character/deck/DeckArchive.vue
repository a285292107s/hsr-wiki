<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { translate } from '../../i18n';
import type { CharStory, CharVoice } from '../sections-data';
import '../../../styles/character-deck-archive.css';

const t = translate;

const props = defineProps<{
  stories: CharStory[];
  voices: CharVoice[];
}>();

const active = ref(0);
const activeStory = computed<CharStory | null>(() => props.stories[active.value] ?? null);
const summaries = computed(() => props.stories.map((s) => firstSentence(s.html)));
const paragraphs = computed(() => splitParagraphs(activeStory.value?.html ?? ''));

watch(
  () => props.stories.map((s) => s.key).join('|'),
  () => {
    active.value = 0;
  },
);

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function cvLabel(lang: string): string {
  if (lang === 'zh') return t('char.cv.zh');
  if (lang === 'ja') return t('char.cv.ja');
  if (lang === 'ko') return t('char.cv.ko');
  return t('char.cv.en');
}

function plainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstSentence(html: string): string {
  const text = plainText(html);
  const end = text.search(/[。！？!?]/);
  return (end < 0 ? text : text.slice(0, end + 1)).slice(0, 90);
}

function splitParagraphs(html: string): string[] {
  const parts = html
    .split(/(?:<br\s*\/?>\s*){2,}/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length) return parts;
  return html.trim() ? [html.trim()] : [];
}

function isCite(html: string): boolean {
  return /^[—–-]{2}/.test(plainText(html));
}
</script>

<template>
  <section class="nk-deck__scr nk-deck__scr--archive">
    <aside class="nk-dside nk-darc__aside">
      <header class="nk-darc__aside-h">
        <h2>{{ t('char.sec.stories') }}</h2>
        <span>{{ pad(stories.length) }}</span>
      </header>

      <div class="nk-darc">
        <div class="nk-darc__list" role="group" :aria-label="t('char.sec.stories')">
          <button
            v-for="(s, i) in stories"
            :key="s.key"
            type="button"
            class="nk-darc__row"
            :class="{ 'is-hot': active === i }"
            :aria-pressed="active === i"
            @click="active = i"
          >
            <span class="nk-darc__no">{{ pad(s.idx) }}</span>
            <span class="nk-darc__t">{{ t('char.storyLabel', { idx: s.idx }) }}</span>
            <span class="nk-darc__s" :title="summaries[i]">{{ summaries[i] }}</span>
          </button>
        </div>

        <div v-if="voices.length" class="nk-darc__cv">
          <div class="nk-darc__cv-h">{{ t('char.sec.profile') }}</div>
          <div class="nk-dvoices">
            <div v-for="v in voices" :key="v.lang">
              <span>{{ cvLabel(v.lang) }}</span>
              <b>{{ v.name }}</b>
            </div>
          </div>
        </div>
      </div>
    </aside>

    <div class="nk-dwall">
      <div v-if="activeStory" :key="activeStory.key" class="nk-darc__mark" aria-hidden="true">
        {{ pad(activeStory.idx) }}
      </div>
      <template v-if="activeStory">
        <div class="nk-darc__kick">
          <span class="nk-darc__kick-no">{{ pad(activeStory.idx) }}</span>
          <h3 class="nk-darc__kick-t">{{ t('char.storyLabel', { idx: activeStory.idx }) }}</h3>
        </div>
        <div :key="activeStory.key" class="nk-darc__body" tabindex="0">
          <article class="nk-darc__prose">
            <p
              v-for="(p, i) in paragraphs"
              :key="i"
              :class="{ 'is-lead': i === 0, 'is-cite': isCite(p) }"
              v-html="p"
            ></p>
            <div class="nk-darc__foot">
              <span>{{ pad(activeStory.idx) }} / {{ pad(stories.length) }}</span>
            </div>
          </article>
        </div>
      </template>
    </div>
  </section>
</template>
