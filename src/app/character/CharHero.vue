<script setup lang="ts">
import { computed, ref } from 'vue';
import { elemLabel, pathLabel } from '../../lib/enum-labels';
import { useParallax } from '../composables/use-parallax';
import { useHeroSpine } from './use-hero-spine';
import { avatarDrawCardUrl, elementIconUrl, escHtml, pathIconUrl } from '../../lib/format';
import { bgStyle, imgAttrsWith } from '../../lib/image';
import { characterBlurb } from '../../lib/character-blurb';
import type { CharacterData } from '../../services/types';

import { labelText as t } from '../../lib/messages';

const props = defineProps<{
  d: CharacterData;
  charId: string;
}>();

const heroBg = computed(() => avatarDrawCardUrl(props.charId));
const stars = computed(() =>
  '★'.repeat(parseInt(props.d.rarity.replace(/\D/g, ''), 10) || 5),
);

function badgeIconAttrs(kind: 'element' | 'pathicon', key: string): Record<string, string | undefined> {
  const url = kind === 'element' ? elementIconUrl(key) : pathIconUrl(key);
  if (!url) return {};
  return imgAttrsWith(url, { alt: '' });
}

const heroDesc = computed(() => escHtml(characterBlurb(props.d.chara_info?.stories)));

const heroRef = ref<HTMLElement | null>(null);
const heroBgRef = ref<HTMLElement | null>(null);
const { spineReady, spineVisible, toggle, setSpineEl, showStatic } = useHeroSpine(() => props.charId);
const { onMove: onHeroMove, onLeave: onHeroLeave, reset: resetParallax } = useParallax(
  heroRef, heroBgRef, { enabled: () => !spineVisible.value },
);

function toggleSpine(): void {
  toggle();
  if (spineVisible.value) resetParallax();
}

</script>

<template>
  <div ref="heroRef" class="nk-hero nk-hero--char" @mousemove="onHeroMove" @mouseleave="onHeroLeave">
    <div class="nk-hero__visual">
      <div
        ref="heroBgRef"
        class="nk-hero__bg"
        :class="{ 'nk-dim': spineVisible }"
        :style="bgStyle(heroBg)"
      ></div>
      <div
        :ref="setSpineEl"
        class="nk-hero__spine"
        :class="{ 'nk-ready': spineVisible }"
        @webglcontextlost.capture="showStatic"
      ></div>
      <button
        v-show="spineReady"
        class="nk-hero__toggle"
        :class="{ off: !spineVisible, 'has-anim': spineReady }"
        :aria-pressed="spineVisible"
        :aria-disabled="!spineReady"
        type="button"
        @click="toggleSpine"
      >
        <span class="dot"></span>{{ t('char.animation') }}
      </button>
    </div>
    <div class="nk-hero__panel">
      <header class="nk-hero__head">
        <div class="nk-hero__rubric">
          <span class="nk-hero__archive">ARCHIVE · <span class="nk-hero__archive-no">№ {{ charId }}</span></span>
          <span class="nk-hero__rubric-rule" aria-hidden="true"></span>
          <span v-if="d.chara_info && d.chara_info.camp" class="nk-hero__camp">{{ d.chara_info.camp }}</span>
        </div>
        <div class="nk-hero__meta-row">
          <span class="nk-hero__stars">{{ stars }}</span>
          <span class="nk-hero__badge">
            <img v-bind="badgeIconAttrs('element', d.damage_type)">
            <span>{{ elemLabel(d.damage_type) }}</span>
          </span>
          <span class="nk-hero__badge">
            <img v-bind="badgeIconAttrs('pathicon', d.base_type)">
            <span>{{ pathLabel(d.base_type) }}</span>
          </span>
        </div>
        <div class="nk-hero__title">
          <span class="nk-hero__name-slot">
            <h1 class="nk-hero__name" :data-len="[...(d.name || '')].length">{{ d.name }}</h1>
          </span>
        </div>
      </header>

      <div v-if="heroDesc" class="nk-hero__desc" v-html="heroDesc"></div>
    </div>
  </div>
</template>
