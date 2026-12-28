<script setup lang="ts">
import { ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { labelText as t } from '../../lib/messages';
import { useGlobalSearch } from '../composables/use-global-search';

const emit = defineEmits<{ open: [] }>();
const route = useRoute();
const router = useRouter();
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const { query, results, loading, failed, hasHistory, open, clearHistory } = useGlobalSearch();

function show(): void {
  emit('open');
  open();
  dialog.value?.showModal();
  input.value?.focus();
}

function close(): void {
  dialog.value?.close();
}

function submit(event: KeyboardEvent): void {
  if (event.isComposing || !query.value.trim() || loading.value || !results.value.length) return;
  close();
  void router.push(results.value[0].to);
}

watch(() => route.fullPath, close);
</script>

<template>
  <button type="button" class="ui-sidebar-link ui-sidebar-search" aria-haspopup="dialog"
    :title="t('home.searchAria')" :aria-label="t('home.searchAria')" @click="show">
    <span class="ui-sidebar-link__icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
      </svg>
    </span>
  </button>
  <Teleport to="body">
    <dialog ref="dialog" class="ui-search" :aria-label="t('home.searchAria')" @click.self="close">
      <div class="ui-search__bar">
        <input ref="input" v-model="query" type="search" autofocus autocomplete="off"
          :placeholder="t('search.prompt')" :aria-label="t('home.searchAria')" @keydown.enter="submit" @keydown.esc.prevent="close" />
        <button type="button" class="ui-sidebar-link" :aria-label="t('toast.close')" @click="close">
          <span class="ui-sidebar-link__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="m6 6 12 12M6 18 18 6" />
            </svg>
          </span>
        </button>
      </div>
      <div class="ui-search__body">
        <div v-if="!query.trim()" class="ui-search__recent">
          <strong>{{ t('search.recent') }}</strong>
          <button v-if="hasHistory" type="button" class="ui-sidebar-link" @click="clearHistory(); input?.focus()">
            {{ t('search.clear') }}
          </button>
        </div>
        <div role="status">
          <p v-if="loading">{{ t('search.loading') }}</p>
          <p v-else-if="failed">{{ t('search.failed') }}</p>
          <p v-else-if="!results.length">{{ t(query.trim() ? 'home.searchEmpty' : 'search.noHistory') }}</p>
        </div>
        <RouterLink v-for="entry in results" :key="entry.to" class="ui-search__result" :to="entry.to" @click="close">
          <span>{{ entry.name }}</span>
          <small>{{ entry.category }}</small>
        </RouterLink>
      </div>
    </dialog>
  </Teleport>
</template>
