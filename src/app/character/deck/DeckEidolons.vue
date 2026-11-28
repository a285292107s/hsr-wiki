<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CdnImage from '../../components/CdnImage.vue';
import { fmtDesc } from '../../../lib/format';
import { eidolonIconUrl } from '../../../lib/icons';
import { translate } from '../../i18n';
import type { Rank } from '../../../services/types';
import '../../../styles/character-deck-eidolons.css';

const t = translate;

const props = defineProps<{
  ranks: Array<[string, Rank]>;
  charId: string;
}>();

const rankPick = ref(0);

watch(() => props.ranks.length, (n) => {
  if (rankPick.value > n - 1) rankPick.value = Math.max(n - 1, 0);
});

const picked = computed(() => props.ranks[rankPick.value] || null);

const descHtml = computed(() => {
  const hit = picked.value;
  return hit ? fmtDesc(hit[1].desc, hit[1].param_list || []) : '';
});

const total = computed(() => String(props.ranks.length).padStart(2, '0'));
</script>

<template>
  <section class="nk-deck__scr nk-deck__scr--eidolons">
    <aside class="nk-dside">
      <div class="nk-dside__h"><h2>{{ t('char.sec.eidolons') }}</h2><span>03</span></div>

      <div v-if="picked" class="nk-efeat">
        <div class="nk-efeat__top">
          <span class="nk-efeat__tag">E{{ picked[0] }}</span>
          <span class="nk-efeat__idx">{{ String(rankPick + 1).padStart(2, '0') }} / {{ total }}</span>
        </div>
        <h3 :key="picked[0]" class="nk-efeat__name">{{ picked[1].name }}</h3>
        <p :key="picked[0]" class="nk-efeat__d" v-html="descHtml"></p>
      </div>

      <div class="nk-elist" role="group" :aria-label="t('char.sec.eidolons')">
        <button
          v-for="([num, rk], i) in ranks"
          :key="num"
          type="button"
          class="nk-elist__item"
          :class="{ 'is-hot': rankPick === i }"
          :aria-pressed="rankPick === i"
          @click="rankPick = i"
        >
          <span class="nk-elist__no">E{{ num }}</span>
          <span class="nk-elist__n">{{ rk.name }}</span>
        </button>
      </div>
    </aside>

    <div class="nk-dwall">
      <div class="nk-dsub nk-eido__kick">{{ t('char.sec.eidolons') }}<em>{{ total }} / {{ total }}</em></div>

      <div class="nk-eido" role="group" :aria-label="t('char.sec.eidolons')">
        <button
          v-for="([num, rk], i) in ranks"
          :key="num"
          type="button"
          class="nk-shard"
          :class="{ 'is-on': rankPick === i }"
          :aria-pressed="rankPick === i"
          @click="rankPick = i"
        >
          <CdnImage class="nk-shard__art" :src="eidolonIconUrl(charId, num)" alt="" />
          <span class="nk-shard__cap">
            <span class="nk-shard__badge">{{ num }}</span>
            <span class="nk-shard__name">{{ rk.name }}</span>
          </span>
        </button>
      </div>
    </div>
  </section>
</template>
