import { test, expect } from '@playwright/test';
import { collectConsoleIssues, expectNoUnknownOverflow, readJson, waitForSettled, waitForTextReady } from './helpers';
import { characterPath, rolePath, smokePaths } from './routes.shared';

test('路由冒烟：中文页面内容、标题及横向溢出', { tag: '@viewport-independent' }, async ({ page }) => {
  test.setTimeout(120_000);
  const { assertNoErrors } = collectConsoleIssues(page);
  const packs: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/data/i18n/')) packs.push(request.url());
  });
  for (const path of smokePaths) {
    await page.goto(path);
    const detailed = path === '/' || path === characterPath;
    const min = detailed ? 201 : 152;
    expect(await waitForTextReady(page, min), `${path} 内容未就位`).toBeGreaterThanOrEqual(min);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page).toHaveTitle(/\S/);
    await expect(page).not.toHaveTitle(/\$t:/);
    await expect(page.locator('body')).not.toContainText('$t:');
    if (path === '/') {
      const dict = readJson<Record<string, string>>('src/lib/messages.json');
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', dict['meta.description']!);
    }
    if (detailed) {
      await waitForSettled(page);
      await expectNoUnknownOverflow(page);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} 整页横向溢出 ${overflow}px`).toBeLessThanOrEqual(1);
  }
  expect(packs).toEqual([]);
  assertNoErrors();
});

test('设置页只保留主题色、开拓者形态和赛季', async ({ page }) => {
  const dict = readJson<Record<string, string>>('src/lib/messages.json');
  const titles = ['accent', 'trailblazer', 'season'].map((key) => dict[`settings.${key}Title`]!);
  await page.goto('/settings');
  const sections = page.locator('.nk-settings__section h2');
  await expect(sections).toContainText(titles);
  await expect(sections).toHaveCount(titles.length);
  await expect(sections.locator('.nk-title__idx')).toHaveText(['01', '02', '03']);
});

test('路由冒烟：货币战争角色属性名及描述正常显示', { tag: '@viewport-independent' }, async ({ page }) => {
  await page.goto(rolePath);
  const names = page.locator('.nk-crole-layer__pname');
  await expect(names.first()).toBeVisible({ timeout: 20_000 });
  for (const name of await names.allTextContents()) expect(name.trim()).toMatch(/[\u4e00-\u9fff]/);
  await expect(page.locator('body')).not.toContainText('{PROP:');
});

test('路由冒烟：角色目录卡直达中文角色详情', { tag: '@viewport-independent' }, async ({ page }) => {
  await page.goto('/character');
  const card = page.locator('a.nk-idx-card').first();
  await expect(card).toHaveAttribute('href', /^\/character\/\d+$/);
  const href = await card.getAttribute('href');
  await card.click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(href);
});
