<script setup lang="ts">
import { ref, watch } from 'vue';
import type { FormCard, FormMode } from '../composables/use-enhanced-form';
import { labelText as t } from '../../lib/messages';


const props = defineProps<{
  forms: FormCard[];
  activeKey: string | null;
  mode: FormMode;
  changedCount: number;
  notes: string[];
}>();

const emit = defineEmits<{ pick: [mode: FormMode, key: string | null] }>();
const showNotes = ref(false);
watch([() => props.mode, () => props.activeKey], () => { showNotes.value = false; });

function selected(f: FormCard): boolean {
  return f.mode === props.mode && (f.mode !== 'enhanced' || f.key === props.activeKey);
}
</script>

<template>
  <section class="nk-forms" role="group" :aria-label="t('char.enhModeAria')">
    <button
      v-for="f in forms"
      :key="f.mode + (f.key || '')"
      class="nk-forms__card"
      :class="{ 'nk-forms__card--on': selected(f) }"
      type="button"
      :aria-pressed="selected(f)"
      @click="emit('pick', f.mode, f.key)"
    >
      <span class="nk-forms__note" :class="{ 'nk-forms__version': f.key && forms.length > 3 }">{{ f.note }}</span>
      <span class="nk-forms__label">{{ f.label }}</span>
      <span v-if="f.mode === 'compare' && changedCount" class="nk-forms__count">
        {{ t('char.changedCount', { n: changedCount }) }}
      </span>
    </button>
    <button
      v-if="notes.length" type="button" class="nk-forms__summary"
      :aria-expanded="showNotes" :aria-controls="mode !== 'base' || showNotes ? 'nk-form-notes' : undefined"
      @click="showNotes = !showNotes"
    >
      <span v-if="changedCount" class="nk-sr-only">{{ t('char.enhNotes') }}</span>
      {{ changedCount ? t('char.changedCount', { n: changedCount }) : t('char.enhNotes') }}
    </button>
    <ol
      v-if="notes.length && (mode !== 'base' || showNotes)" id="nk-form-notes"
      class="nk-forms__notes" :class="{ 'nk-forms__notes--open': showNotes, 'nk-forms__notes--base': mode === 'base' }"
      :aria-label="t('char.enhNotes')"
    >
      <li v-for="(n, i) in notes" :key="i" class="nk-forms__nt" v-html="n"></li>
    </ol>
  </section>
</template>
