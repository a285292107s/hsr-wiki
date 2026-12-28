import { describe, it, expect } from 'vitest';
import { pageTitle } from '../seo';
import { SITE_NAME } from '../../lib/constants';

describe('页面标题', () => {
  it('详情标题包含游戏名和站点名', () => {
    expect(pageTitle('黄泉')).toBe(`黄泉 - 崩坏：星穹铁道 Wiki | ${SITE_NAME}`);
  });

  it('首页使用站点级标题', () => {
    expect(pageTitle()).toBe(`崩坏：星穹铁道 Wiki | ${SITE_NAME}`);
  });
});
