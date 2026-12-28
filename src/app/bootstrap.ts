import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { labelText as t } from '../lib/messages';
import { createNkRouter } from './router';
import { installCdnImgFallback, installImageGate, startCdnHealthProbe, subscribeCdnHealth } from '../services/cdn';
import { useAppStore } from './stores/app';
import { initAccent } from '../lib/theme';
import '../styles/tokens.css';
import '../styles/catalog.css';
import '../styles/fonts.css';

export async function bootstrap(): Promise<void> {
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'));

  initAccent();
  const app = createApp(App);
  const router = createNkRouter();
  app.use(createPinia());
  app.use(router);
  installImageGate();
  app.mount('#app');
  installCdnImgFallback();
  startCdnHealthProbe();
  subscribeCdnHealth((down) => {
    const store = useAppStore();
    if (down) store.toast('warn', t('toast.cdnDown'), 5000);
    else store.toast('success', t('toast.cdnUp'));
  });
  await router.isReady();
}
