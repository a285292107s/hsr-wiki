import { test, expect } from '@playwright/test';
import { readJson, waitForCatalogCards } from './helpers';
import { noUnknownOverflow } from './layout.shared';

for (const [entry, dest] of [['/', '/character'], ['/currency', '/currency/role']]) {
  test(entry + ' 进入本模式的角色图鉴', async ({ page }) => {
    await page.goto(entry);
    await waitForCatalogCards(page);
    await expect.poll(() => new URL(page.url()).pathname).toBe(dest);
    await expect(page.locator('.ui-sidebar-brand')).toHaveAttribute('href', dest);
    await expect(page.locator('.ui-top-nav__links [aria-current]')).toHaveAttribute('href', dest);
  });
}

test('跨模式搜索、键盘关闭和本地浏览记录', async ({ page }) => {
  await page.goto('/character');
  await waitForCatalogCards(page);
  const trigger = page.getByRole('button', { name: '站内搜索' });
  const dialog = page.getByRole('dialog', { name: '站内搜索' });
  const input = dialog.getByRole('searchbox');
  await trigger.click();
  await expect(input).toBeFocused();
  await expect(dialog).toContainText('还没有浏览记录');
  await input.fill('三月七');
  const first = dialog.getByRole('link').first();
  await expect(first).toHaveAttribute('href', /^\/character\/\d+$/);
  const destination = await first.getAttribute('href');
  await expect(dialog.locator('a[href="/character/1001"]')).toContainText('存护');
  await expect(dialog.locator('a[href="/character/1224"]')).toContainText('巡猎');
  await expect(dialog.locator('a[href^="/currency/role/"]').first()).toContainText('货币战争');
  await noUnknownOverflow(page);
  await input.press('Enter');
  await expect.poll(() => new URL(page.url()).pathname).toBe(destination);
  await page.goto('/currency/role');
  await waitForCatalogCards(page);
  await trigger.click();
  await expect(dialog.getByRole('link')).toHaveAttribute('href', destination!);
  await dialog.getByRole('button', { name: '清空记录' }).click();
  await expect(dialog).toContainText('还没有浏览记录');
  await input.fill('三月七');
  await expect(dialog.getByRole('link').first()).toContainText('货币战争');
  await input.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('无详情装备可在当前图鉴内定位', async ({ page }) => {
  await page.goto('/currency/item');
  const name = await page.locator('.nk-cw-equip-name').first().innerText();
  await page.locator('.ui-sidebar-search').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox').fill(name);
  await dialog.locator('a[href^="/currency/item?"]').first().click();
  await expect(page.locator('.nk-cat-search input')).toHaveValue(name);
  await expect(page.locator('.nk-cw-equip-name').first()).toHaveText(name);
});

test('图鉴版本标识与设置页同步信息同源', async ({ page }) => {
  const { version_label, synced_at } = readJson<{ version_label: string; synced_at: string }>('public/data/cn/version.json');
  for (const [path, file] of [['character', 'characters'], ['lightcone', 'light_cones'], ['relic', 'relics']]) {
    const rows = readJson<{ name: string; release_version: string }[]>('public/data/cn/' + file + '.json');
    const item = rows.find(row => row.release_version === version_label);
    if (!item) continue;
    await page.goto('/' + path + '?q=' + encodeURIComponent(item.name));
    const mark = page.locator('.nk-cat-release').first();
    await expect(mark).toBeVisible();
    await expect(mark).toHaveAttribute('title', version_label + ' 版本上新');
  }
  await page.goto('/settings');
  const footer = page.locator('footer.nk-settings__hint');
  await expect(footer).toContainText(version_label);
  await expect(footer).toContainText(synced_at);
});
