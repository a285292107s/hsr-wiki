import { cachedLoad, fetchJSON, invalidateCachedValue } from '../cache';
import { dataUrl, LOCAL_PACK_BASE } from '../api/base';
import { activeLocale } from '../../lib/i18n/active';
import type { TextPack } from '../../lib/i18n/text-ref';

export function loadTextPack(group: string, locale: string = activeLocale(), stale?: TextPack): Promise<TextPack> {
  const url = dataUrl(LOCAL_PACK_BASE, `${locale}/${group}.json`);
  if (stale) invalidateCachedValue(url, stale);
  return cachedLoad(url, url, (path) => fetchJSON<TextPack>(path, stale ? 'reload' : undefined));
}
