export const LOCAL_DATA_BASE = `${import.meta.env.BASE_URL}data/cn`;

export const LOCAL_PACK_BASE = `${import.meta.env.BASE_URL}data/i18n`;

const revision = typeof __DATA_REVISION__ === 'undefined' ? '' : __DATA_REVISION__;

export function dataUrl(base: string, path: string): string {
  return `${base}/${path}${revision ? `?v=${revision}` : ''}`;
}
