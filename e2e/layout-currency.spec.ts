import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { collectConsoleIssues, readJson, resolveTokenColor } from './helpers';
import { currentRoles, traitPath } from './routes.shared';
import { noUnknownOverflow } from './layout.shared';

test.describe('布局验收：货币战争主题', () => {
  const sample = currentRoles.find(role => role.avatar_id === 1224 && !role.equipment_id)
    ?? currentRoles.find(role => !role.equipment_id)!;
  const samplePath = '/currency/role/' + sample.id;
  const withCone = currentRoles.find(role => role.equipment_id)!;

  test('旧赛季偏好不影响图鉴、搜索和最近浏览', async ({ page }) => {
    const roles = readJson<{ season: { id: number }; roles: { id: number; name: string; season_ids: number[] }[] }>('public/data/cn/currency/role.json');
    const past = roles.roles.find(row => !row.season_ids.includes(roles.season.id))!;
    await page.addInitScript(({ id, season }) => {
      localStorage.setItem('HSR_WIKI_CW_SEASON', String(season));
      localStorage.setItem('HSR_WIKI_RECENT', JSON.stringify(['/currency/role/' + id]));
    }, { id: past.id, season: past.season_ids[0] });
    await page.goto('/currency/seasons');
    await expect(page).toHaveURL(/\/currency\/role$/);
    await expect(page.locator('.nk-cat-count')).toHaveText(currentRoles.length + ' / ' + currentRoles.length);
    await expect(page.locator('nav a[href="/currency/seasons"]')).toHaveCount(0);
    await page.locator('.ui-sidebar-search').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('还没有浏览记录');
    await dialog.getByRole('searchbox').fill(sample.name);
    await expect(dialog.locator('a[href="' + samplePath + '"]')).toBeVisible();
    await dialog.getByRole('searchbox').fill(past.name);
    await expect(dialog.locator('a[href="/currency/role/' + past.id + '"]')).toHaveCount(0);
  });

  test('往季专属角色和羁绊链接返回对应图鉴', async ({ page }) => {
    const roles = readJson<{ season: { id: number }; roles: { id: number; season_ids: number[] }[] }>('public/data/cn/currency/role.json');
    const traits = readJson<{ season: { id: number }; traits: { id: number; season_id: number }[] }>('public/data/cn/currency/traits.json');
    const role = roles.roles.find(row => !row.season_ids.includes(roles.season.id))!;
    const trait = traits.traits.find(row => row.season_id !== traits.season.id)!;
    await page.goto('/currency/role/' + role.id);
    await expect(page.locator('.nk-crole-grid')).toBeVisible();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/currency/role');
    await page.goto('/currency/trait/' + trait.id);
    await expect(page.locator('.nk-cw-trait-card').first()).toBeVisible();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/currency/trait');
  });

  test('/currency/settings：单一主题色通道（货币战争不再有自己的色板）', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/currency/settings');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'cw');
    await expect(page.locator('#season-title, .nk-season-options')).toHaveCount(0);
    await expect(page.locator('#cw-accent-title')).toHaveCount(0);
    await expect(page.getByRole('listbox', { name: '货币战争主题强调色' })).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-cw-accent');
    await expect(page.locator('#accent-title')).toBeVisible();
    await expect(page.getByRole('listbox', { name: '主题强调色' }).locator('button')).toHaveCount(5);
    const terracotta = await resolveTokenColor(page, '--primary', '.nk-settings');
    await page.getByRole('button', { name: /暮山紫/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'iris');
    const iris = await resolveTokenColor(page, '--primary', '.nk-settings');
    expect(iris).not.toBe(terracotta);
    await page.goto(samplePath);
    expect(await resolveTokenColor(page, '--primary', '.nk-crole')).toBe(iris);
    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('当季角色：名册扉页 Hero、星级切换、无溢出', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.route('**/data/cn/currency/prop_icons.json*', (route) =>
      route.fulfill({ contentType: 'application/json', body: readFileSync('public/data/cn/currency/prop_icons.json', 'utf8') }),
    );
    await page.goto(samplePath);
    await expect(page.locator('.nk-crole-hero__name')).toHaveText(sample.name);
    await expect(page.locator('.nk-crole-hero__id')).toHaveText(`NO.${sample.id}`);
    const labels = await page.locator('.nk-crole-bar .nk-secnav__btn').allTextContents();
    expect(labels.map((t) => t.replace(/\s+/g, ''))).toEqual(['成长总览', '技能详情', '后台星魂', '专属光锥', '推荐装备']);
    const portrait = await page.locator('.nk-crole-hero__portrait').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        w: Math.round(r.width),
        h: Math.round(r.height),
        radius: getComputedStyle(el).borderRadius,
      };
    });
    expect(portrait.w).toBe(portrait.h);
    expect(portrait.radius).toBe('0px');
    const pill = await page.locator('.nk-crole-gm-pill.is-active').first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color, radius: cs.borderRadius };
    });
    expect(pill.bg).toBe(await resolveTokenColor(page, '--crole-seg-bg', '.nk-crole-gm-pill.is-active'));
    expect(pill.color).toBe(await resolveTokenColor(page, '--crole-seg-text', '.nk-crole-gm-pill.is-active'));
    const starRadius = await page.locator('.nk-crole-skill__star').first()
      .evaluate((el) => getComputedStyle(el).borderRadius);
    expect(pill.radius, '同页方形控件圆角必须同档').toBe(starRadius);
    const pillBox = await page.locator('.nk-crole-gm-pill.is-active').first().boundingBox();
    expect(parseFloat(pill.radius)).toBeGreaterThan(0);
    expect(parseFloat(pill.radius)).toBeLessThan(pillBox!.height / 2);
    await expect(page.locator('.nk-crole-gm__table')).toBeVisible();
    await expect(page.locator('.nk-crole-skill').first()).toBeVisible();
    const icon = page.locator('.nk-crole-skill__icon').first();
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute('data-cdn-src', /\/skillicons\/SkillIcon_\d+_BP\.webp$/);
    const gmIcon = page.locator('.nk-crole-gm__label', { hasText: '基础前台强度' }).first().locator('.nk-crole-gm__icon');
    await expect(gmIcon).toBeVisible();
    await expect(gmIcon).toHaveAttribute('data-cdn-src', /\/uiart\/gridfight\/attributeicon\/normalicon\/IconFrontRow\.png$/);
    const rankIcon = page.locator('.nk-crole-timeline__icon img').first();
    await expect(rankIcon).toBeVisible();
    await expect(rankIcon).toHaveAttribute('data-cdn-src', new RegExp('/rank/' + sample.avatar_id + '/' + sample.avatar_id + '_Rank_1\\.webp$'));
    await expect(page.locator('[data-panel="cones"] .nk-slot-empty')).toHaveText('该角色没有专属光锥数据');
    const crole = page.locator('.nk-crole');
    await expect(crole).toHaveCSS('background-attachment', /fixed/);
    await expect(crole).toHaveCSS('background-image', /bgpic\/BgDataBank\.webp/);
    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('当季角色：专属光锥本体卡（EquipmentID → 常规光锥表）', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    const coneData = readJson<{ id: number; name: string; rarity: number; path: string }[]>(
      'public/data/cn/light_cones.json',
    ).find((c) => c.id === withCone.equipment_id);
    expect(coneData, `light_cones.json 应含光锥 ${withCone.equipment_id}`).toBeTruthy();
    const pathName = readJson<{ id: string; name: string }[]>('public/data/cn/paths.json')
      .find((p) => p.id === coneData!.path)?.name;
    await page.goto('/currency/role/' + withCone.id);
    await expect(page.locator('.nk-crole-hero__name')).toBeVisible();
    await page.locator('[data-panel="cones"]').scrollIntoViewIfNeeded();
    const cone = page.locator('.nk-crole-cone');
    await expect(cone).toBeVisible();
    await expect(cone.locator('.nk-crole-cone__name')).toHaveText(coneData!.name);
    await expect(cone.locator('.nk-crole-cone__rarity')).toHaveText('★'.repeat(coneData!.rarity));
    await expect(cone.locator('.nk-crole-cone__path')).toHaveText(pathName!);
    await expect(cone.locator('.nk-crole-cone__icon'))
      .toHaveAttribute('data-cdn-src', new RegExp(`/lightconemediumicon/${coneData!.id}\\.webp$`));
    await expect(page.locator('[data-panel="cones"] .nk-crole-equip')).toHaveCount(5);
    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('当季角色 手机断点：方块星级切换、矩阵横向滚动、无溢出', { tag: ['@visual-detail', '@viewport-pinned'] }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(samplePath);
    await expect(page.locator('.nk-crole-hero__name')).toBeVisible();
    await expect(page.locator('.nk-crole-hero__role .nk-crole-slot--role').first()).toHaveText('后台');
    const roleText = await page.locator('.nk-crole-hero__role').innerText();
    expect(roleText.trim()).toMatch(/^后台/);
    await expect(page.locator('[data-panel="stars"] .nk-crole-hero__role, [data-panel="stars"] .nk-crole-oneliner')).toHaveCount(0);
    const mobilePillRadius = await page.locator('.nk-crole-gm-pill').first()
      .evaluate((el) => getComputedStyle(el).borderRadius);
    const starBox = await page.locator('.nk-crole-skill__star.is-on').first().boundingBox();
    const star = await page.locator('.nk-crole-skill__star.is-on').first().evaluate((el) =>
      getComputedStyle(el).borderRadius,
    );
    expect(star, '同页方形控件圆角必须同档').toBe(mobilePillRadius);
    expect(parseFloat(star)).toBeGreaterThan(0);
    expect(parseFloat(star)).toBeLessThan(starBox!.height / 2);
    const colsBefore = await page.locator('.nk-crole-gm__table thead th').evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().width)),
    );
    await page.locator('.nk-crole-gm-pill', { hasText: '2★' }).click();
    await expect(page.locator('.nk-crole-gm-pill.is-active')).toHaveText('2★');
    const colsAfter = await page.locator('.nk-crole-gm__table thead th').evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().width)),
    );
    expect(colsAfter).toEqual(colsBefore);
    await expect(page.locator('.nk-crole-hero__role')).toHaveText(roleText);
    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('当季羁绊：正文阅读列宽 + 区块内容与标题同左缘', { tag: '@visual-detail' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto(traitPath);
    await expect(page.locator('.nk-ctrait-section').first()).toBeVisible();

    const proseMax = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--nk-prose-max').trim(),
    );
    expect(proseMax, '阅读列宽令牌必须按字号缩放（em）；px 定值会让每行字数随字号漂移').toMatch(/em$/);
    const firstLineEm = await page
      .locator('.nk-ctrait-desc, .nk-ctrait-layer__desc')
      .evaluateAll((els) =>
        els.map((el) => {
          const textNode = [...el.childNodes].find(
            (n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 30,
          );
          if (!textNode) return 0;
          const range = document.createRange();
          range.selectNodeContents(textNode);
          const rects = [...range.getClientRects()];
          if (!rects.length) return 0;
          return rects[0].width / parseFloat(getComputedStyle(el).fontSize);
        }),
      );
    expect(firstLineEm.length, '应有可测量的正文块').toBeGreaterThan(0);
    for (const em of firstLineEm) {
      expect(em, `羁绊正文每行不得超过令牌列宽（+2 容差）全角字，实测 ${em.toFixed(1)}`)
        .toBeLessThanOrEqual(parseFloat(proseMax) + 2);
    }

    const misaligned = await page.evaluate(() =>
      [...document.querySelectorAll('.nk-ctrait-section')]
        .map((section) => {
          const title = section.querySelector('.nk-ctrait-section__title');
          const first = title?.nextElementSibling;
          if (!title || !first) return null;
          return {
            title: (title.textContent ?? '').trim().slice(0, 10),
            delta: Math.round(first.getBoundingClientRect().left - title.getBoundingClientRect().left),
          };
        })
        .filter((row): row is { title: string; delta: number } => row !== null)
        .filter((row) => Math.abs(row.delta) > 1),
    );
    expect(misaligned, '区块内容必须与区块标题同左缘（内容块不得居中）').toEqual([]);

    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('/currency/trait：左索引右详情联动，页签与数据同源', { tag: '@viewport-pinned' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/currency/trait');
    await expect(page.locator('.nk-cat-search')).toHaveCount(0);
    await expect(page.locator('.nk-cat-masthead')).toHaveCount(0);
    await expect(page.locator('#nk-catalog-app > h1.nk-sr-only')).toHaveCount(1);
    const railTop = await page.locator('.nk-cat-split__rail').evaluate((el) => el.getBoundingClientRect().top - document.querySelector('#nk-catalog-app')!.getBoundingClientRect().top);
    expect(railTop, '无头部时索引栏应贴近视口顶部').toBeLessThanOrEqual(24);

    const db = readJson<{
      season?: { id: number | null };
      traits: {
        id: number; name: string; cat: string; season_id: number; layers: unknown[];
        special?: { kind: 'rules' | 'astropolis'; thresholds: unknown[]; rules?: { layers: unknown[] }[] } | null;
      }[];
    }>('public/data/cn/currency/traits.json');
    const seasonId = db.season?.id ?? null;
    const pool = db.traits.filter((trait) => trait.season_id === seasonId);
    const faction = pool.filter((trait) => trait.cat === 'faction');
    const combat = pool.filter((trait) => trait.cat === 'combat');

    const first = faction[0]!;
    const expectedTiers = first.special
      ? (first.special.kind === 'rules'
        ? (first.special.rules || []).reduce((sum, rule) => sum + rule.layers.length, 0)
        : first.special.thresholds.length)
      : first.layers.length;

    await expect(page.locator('.nk-cat-split__tab')).toHaveCount(3);
    await expect(page.locator('.nk-cat-split__tab.is-active')).toHaveText(/阵营/);
    await expect(page.locator('.nk-cw-trait-card')).toHaveCount(faction.length);
    await expect(page.locator('.nk-cwtp__name')).toContainText(first.name);
    await expect(page.locator('.nk-cwtp__tier')).toHaveCount(expectedTiers);
    await expect(page.locator('.nk-cw-trait-card.is-selected')).toHaveCount(1);

    await page.locator('.nk-cat-split__tab').filter({ hasText: '流派' }).click();
    await expect(page).toHaveURL(/cat=combat/);
    await expect(page.locator('.nk-cat-split__tab.is-active')).toHaveText(/流派/);
    await expect(page.locator('.nk-cw-trait-card')).toHaveCount(combat.length);

    const second = page.locator('.nk-cw-trait-card').nth(1);
    await expect(second).toHaveAttribute('href', `/currency/trait/${combat[1]!.id}`);
    await second.click();
    await expect(page.locator('.nk-cwtp__name')).toContainText(combat[1]!.name);
    await expect(second).toHaveClass(/is-selected/);

    await page.locator('.nk-cwtp__name a').click();
    await expect(page).toHaveURL(new RegExp(`/currency/trait/${combat[1]!.id}$`));
    await expect(page.locator('.nk-ctrait-hero__name')).toHaveText(combat[1]!.name);

    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('/currency/trait 手机断点：索引直达详情页', { tag: ['@visual-detail', '@viewport-pinned'] }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/currency/trait');
    await expect(page.locator('.nk-cat-split__main')).toBeHidden();

    const first = page.locator('.nk-cw-trait-card').first();
    const href = await first.getAttribute('href');
    expect(href).toMatch(/^\/currency\/trait\/\d+$/);
    await first.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator('.nk-ctrait-hero__name')).toBeVisible();

    await noUnknownOverflow(page);
    assertNoErrors();
  });
});
