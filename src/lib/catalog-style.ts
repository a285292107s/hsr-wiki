export type CharacterCatalogStyle = 'card' | 'roster';

export interface CatalogStyleOption {
  key: CharacterCatalogStyle;
  labelKey: string;
}

const STORAGE_KEY = 'HSR_WIKI_CHARACTER_STYLE';

export const DEFAULT_CHARACTER_STYLE: CharacterCatalogStyle = 'card';

export const CHARACTER_STYLE_OPTIONS: CatalogStyleOption[] = [
  { key: 'card', labelKey: 'settings.styleCard' },
  { key: 'roster', labelKey: 'settings.styleRoster' },
];

function isCharacterStyle(v: unknown): v is CharacterCatalogStyle {
  return v === 'card' || v === 'roster';
}

export function getSavedCharacterStyle(): CharacterCatalogStyle {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isCharacterStyle(v) ? v : DEFAULT_CHARACTER_STYLE;
  } catch {
    return DEFAULT_CHARACTER_STYLE;
  }
}

export function setCharacterStyle(style: CharacterCatalogStyle): void {
  try {
    localStorage.setItem(STORAGE_KEY, style);
  } catch {
  }
}
