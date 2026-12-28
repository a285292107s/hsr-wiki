<script setup lang="ts">
import { labelText as t } from '../../lib/messages';

defineProps<{
  baseHtml: string;
  enhHtml: string;
  baseTag?: string;
  enhTag?: string;
}>();
</script>

<template>
  <div class="nk-cmp-pair">
    <div class="nk-cmp-row">
      <div class="nk-cmp-tag">
        {{ t('char.state.original') }}
        <span v-if="baseTag" class="nk-skill__tag">{{ baseTag }}</span>
      </div>
      <div class="nk-skill__desc nk-cmp__orig" v-html="baseHtml"></div>
    </div>
    <div class="nk-cmp-row nk-cmp-row--enh">
      <div class="nk-cmp-tag">
        {{ t('cmp.enhanced') }}
        <span v-if="enhTag" class="nk-skill__tag">{{ enhTag }}</span>
      </div>
      <div class="nk-skill__desc nk-cmp__enh" v-html="enhHtml"></div>
    </div>
  </div>
</template>
