import { cachedLoad, fetchJSON } from '../cache';
import { dataUrl, LOCAL_DATA_BASE } from './base';
import { activeLocale } from '../../lib/i18n/active';
import { packGroupOf } from '../../lib/i18n/pack-path';
import { hasTextToken, MissingTextTokenError, resolveTextTokens } from '../../lib/i18n/text-ref';
import { loadTextPack } from '../i18n/pack';
import { singletonOf } from './singleton';

export function localDataUrl(relPath: string): string {
  return dataUrl(LOCAL_DATA_BASE, relPath);
}

export function loadLocalJSON<T>(relPath: string, cacheKey: string): Promise<T> {
  const locale = activeLocale();
  return cachedLoad<T>(localDataUrl(relPath), `${cacheKey}@${locale}`, async (url) => {
    const raw = await fetchJSON<T>(url);
    if (!hasTextToken(raw)) return raw;
    const group = packGroupOf(relPath);
    const pack = await loadTextPack(group, locale);
    try {
      return resolveTextTokens(raw, pack);
    } catch (e) {
      if (!(e instanceof MissingTextTokenError)) throw e;
      const [fresh, freshPack] = await Promise.all([
        fetchJSON<T>(url, 'reload'),
        loadTextPack(group, locale, pack),
      ]);
      return resolveTextTokens(fresh, freshPack);
    }
  });
}

export function singletonLocalData<T>(relPath: string): () => Promise<T> {
  return singletonOf<T>(() => loadLocalJSON<T>(relPath, `local_${relPath}`), activeLocale);
}
