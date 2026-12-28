import { cachedFetch } from '../cache';
import { dataUrl, LOCAL_DATA_BASE } from './base';
import { singletonOf } from './singleton';

export function localDataUrl(relPath: string): string {
  return dataUrl(LOCAL_DATA_BASE, relPath);
}

export function loadLocalJSON<T>(relPath: string, cacheKey: string): Promise<T> {
  return cachedFetch<T>(localDataUrl(relPath), cacheKey);
}

export function singletonLocalData<T>(relPath: string): () => Promise<T> {
  return singletonOf<T>(() => loadLocalJSON<T>(relPath, `local_${relPath}`));
}
