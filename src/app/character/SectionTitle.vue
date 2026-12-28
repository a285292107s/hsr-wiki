<script setup lang="ts">
import { SECTION_IDX, SECTIONS, type SectionId } from './sections';

defineProps<{ section: SectionId }>();
</script>

<template>
  <h2 class="nk-title">
    <span class="nk-title__idx">{{ SECTION_IDX[section] }}</span>
    <span>{{ SECTIONS[section].label }}</span>
    <span class="nk-title__en" lang="en">{{ SECTIONS[section].en }}</span>
    <slot />
  </h2>
</template>
