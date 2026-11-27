import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CHARACTER_STYLE_OPTIONS,
  DEFAULT_CHARACTER_STYLE,
  getSavedCharacterStyle,
  setCharacterStyle,
} from '../catalog-style';

const KEY = 'HSR_WIKI_CHARACTER_STYLE';

describe('catalog-style 偏好存储', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('无存储时返回默认值 card', () => {
    expect(DEFAULT_CHARACTER_STYLE).toBe('card');
    expect(getSavedCharacterStyle()).toBe('card');
  });

  it('写入后可读回，两种取值都保留', () => {
    setCharacterStyle('roster');
    expect(localStorage.getItem(KEY)).toBe('roster');
    expect(getSavedCharacterStyle()).toBe('roster');
    setCharacterStyle('card');
    expect(getSavedCharacterStyle()).toBe('card');
  });

  it('非法值回落默认 card', () => {
    localStorage.setItem(KEY, 'bogus');
    expect(getSavedCharacterStyle()).toBe('card');
  });

  it('选项清单两枚且首项为默认 card', () => {
    expect(CHARACTER_STYLE_OPTIONS.map((o) => o.key)).toEqual(['card', 'roster']);
    expect(CHARACTER_STYLE_OPTIONS[0].key).toBe(DEFAULT_CHARACTER_STYLE);
  });
});
