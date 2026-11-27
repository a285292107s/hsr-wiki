import { test, expect, type Page } from '@playwright/test';
import { collectConsoleIssues } from './helpers';

const ROSTER_KEY = 'HSR_WIKI_CHARACTER_STYLE';

async function gotoRoster(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    try { localStorage.setItem(key, 'roster'); } catch { /* storage 不可用即走默认 */ }
  }, ROSTER_KEY);
  await page.goto('/character');
  await expect(page.locator('.nk-roster')).toBeVisible();
  await expect(page.locator('.nk-roster-band').first()).toBeVisible();
}

// 图签舞台有 by-design 的属性巨型水印字（被 band 的 overflow:clip 裁切），逐元素 rect 扫描会把它的瞬态捕获成假阳性；
// 页面级真实判据是 documentElement 无横向滚动、#app 不越界。
async function expectNoPageOverflow(page: Page): Promise<void> {
  const r = await page.evaluate(() => {
    const de = document.documentElement;
    const app = document.getElementById('app');
    const b = app?.getBoundingClientRect();
    return { sw: de.scrollWidth, cw: de.clientWidth, vw: window.innerWidth, app: b ? { left: b.left, right: b.right } : null };
  });
  expect(r.sw, 'documentElement 不应产生横向滚动').toBeLessThanOrEqual(r.cw + 1);
  if (r.app) {
    expect(r.app.left, '#app 左边界不应越界').toBeGreaterThanOrEqual(-1);
    expect(r.app.right, '#app 右边界不应越界').toBeLessThanOrEqual(r.vw + 1);
  }
}

test.describe('布局验收：角色图鉴 · 图签舞台样式', () => {
  test('/character 开启图签样式后渲染舞台分屏而非卡片网格', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await gotoRoster(page);
    await expect(page.locator('.nk-idx-card')).toHaveCount(0);
    await expect(page.locator('.nk-roster-band')).toHaveCount(7);
    await expect(page.locator('.nk-roster-stage__art img').first()).toBeVisible();
    await expect(page.locator('.nk-roster-tile').first()).toBeVisible();
    await expectNoPageOverflow(page);
    assertNoErrors();
  });

  test('图签样式：抽屉可开合并按命途筛选', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await gotoRoster(page);
    await page.locator('.nk-roster-toggle').click();
    await expect(page.locator('.nk-roster-rail')).toHaveClass(/is-open/);
    await page.locator('.nk-roster-tab').nth(1).click();
    const before = await page.locator('.nk-roster-band').count();
    await page.locator('.nk-roster-chip').nth(1).click();
    await expect(page.locator('.nk-roster-band').first()).toBeVisible();
    const after = await page.locator('.nk-roster-band').count();
    expect(after, '按单一命途筛选后分屏数不应增加').toBeLessThanOrEqual(before);
    assertNoErrors();
  });

  test('图签样式移动端：筛选按钮在屏内且无页面横向溢出', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoRoster(page);
    await expect(page.locator('.nk-roster-toggle')).toBeInViewport();
    await expectNoPageOverflow(page);
    assertNoErrors();
  });

  test('未设置偏好时 /character 仍渲染卡片网格', async ({ page }) => {
    await page.goto('/character');
    await expect(page.locator('.nk-idx-card').first()).toBeVisible();
    await expect(page.locator('.nk-roster')).toHaveCount(0);
  });
});
