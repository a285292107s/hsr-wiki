import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { collectConsoleIssues, waitForSettled } from './helpers';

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

  test('图签样式：七个分幕共用一个色场并跟随强调色，不再按元素取色', async ({ page }) => {
    const bandBgs = (): Promise<string[]> => page.evaluate(() => Array.from(
      document.querySelectorAll('.nk-roster-band'),
      (b) => getComputedStyle(b).backgroundColor,
    ));

    await gotoRoster(page);
    const olive = await bandBgs();
    expect(new Set(olive).size, '七个分幕必须共用同一色场（逐元素七色已退役）').toBe(1);

    await page.evaluate(() => localStorage.setItem('HSR_WIKI_ACCENT', 'terracotta'));
    await page.reload();
    await expect(page.locator('.nk-roster-band').first()).toBeVisible();
    const terracotta = await bandBgs();
    expect(new Set(terracotta).size, '换强调色后仍须共用一个色场').toBe(1);
    expect(terracotta[0], '分幕色场必须跟随强调色').not.toBe(olive[0]);
  });

  test('图签样式：属性条常驻可直跳分幕，命途可一键重置', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await gotoRoster(page);
    await expect(page.locator('.nk-roster-bar')).toBeVisible();
    await expect(page.locator('.nk-roster-toggle')).toHaveCount(0);
    await expect(page.locator('.nk-roster-elem')).toHaveCount(7);

    await page.locator('.nk-roster-elem').nth(1).click();
    await expect(page.locator('.nk-roster-elem').nth(1)).toHaveClass(/is-on/);

    const before = await page.locator('.nk-roster-band').count();
    await page.locator('.nk-roster-chip').nth(1).click();
    await expect(page.locator('.nk-roster-bar__reset')).toBeVisible();
    const after = await page.locator('.nk-roster-band').count();
    expect(after, '按单一命途筛选后分屏数不应增加').toBeLessThanOrEqual(before);

    await page.locator('.nk-roster-bar__reset').click();
    await expect(page.locator('.nk-roster-bar__reset')).toHaveCount(0);
    await expect(page.locator('.nk-roster-band')).toHaveCount(7);
    assertNoErrors();
  });
  test('图签样式移动端：属性条横置在顶栏下且无页面横向溢出', { tag: '@viewport-pinned' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoRoster(page);
    await expect(page.locator('.nk-roster-bar')).toBeInViewport();
    await expect(page.locator('.nk-roster-elem').first()).toBeInViewport();
    await expectNoPageOverflow(page);
    assertNoErrors();
  });

  test('图签样式：属性条与舞台分屏 WCAG 2.2 AA 零 serious/critical 违规且圆角走刻度', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await gotoRoster(page);
    await waitForSettled(page);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
      .analyze();
    const violations = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(
      violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
      '图签样式（属性条常驻态）WCAG 2.2 AA 不得有 serious/critical 违规',
    ).toEqual([]);

    const badRadius = await page.evaluate(() => {
      const allowed = new Set(['0px', '2px', '6px', '12px', '50%', '999px']);
      const bad = new Set<string>();
      const root = document.querySelector('.nk-roster');
      if (!root) return ['missing .nk-roster'];
      for (const el of root.querySelectorAll('*')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        for (const part of cs.borderRadius.split(/\s+/)) {
          if (part && !allowed.has(part)) bad.add(part);
        }
      }
      return [...bad];
    });
    expect(badRadius, '图签舞台圆角必须全部落在三档刻度或胶囊/圆形形态内').toEqual([]);
    assertNoErrors();
  });

  test('未设置偏好时 /character 仍渲染卡片网格', async ({ page }) => {
    await page.goto('/character');
    await expect(page.locator('.nk-idx-card').first()).toBeVisible();
    await expect(page.locator('.nk-roster')).toHaveCount(0);
  });

  test('图签样式：角色详情页沿用舞台头、章节条与图签版心', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.addInitScript((key) => {
      try { localStorage.setItem(key, 'roster'); } catch { /* storage 不可用即走默认 */ }
    }, ROSTER_KEY);
    await page.goto('/character/1005');

    await expect(page.locator('.nk-char-page')).toHaveAttribute('data-style', 'roster');
    await expect(page.locator('.nk-deck')).toBeVisible();
    await expect(page.locator('.nk-deck__scr')).toHaveCount(5);
    await expect(page.locator('.nk-deck__chip')).toHaveCount(5);
    const wide = (page.viewportSize()?.width ?? 1440) >= 1024;
    await expect(page.locator('.nk-char-page')).toHaveCSS('scroll-snap-type', wide ? 'y mandatory' : 'none');
    if (wide) await expect(page.locator('.nk-deck__scr').first()).toHaveCSS('scroll-snap-align', 'start');
    await expectNoPageOverflow(page);
    assertNoErrors();
  });

  test('未设置偏好时角色详情页仍走卡片式 hero', async ({ page }) => {
    await page.goto('/character/1005');
    await expect(page.locator('.nk-hero--char')).toBeVisible();
    await expect(page.locator('.nk-cstage')).toHaveCount(0);
    await expect(page.locator('.nk-char-page')).not.toHaveAttribute('data-style', 'roster');
  });

  test('图签样式：技能屏不再放大立绘，改出等级滑条与技能数据表', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.addInitScript((key) => {
      try { localStorage.setItem(key, 'roster'); } catch { /* storage 不可用即走默认 */ }
    }, ROSTER_KEY);
    await page.goto('/character/1005');
    await page.locator('.nk-deck__chip').nth(1).click();

    const skills = page.locator('.nk-deck__scr--skills');
    await expect(skills.locator('.nk-dsk__plate')).toHaveCount(0);
    const dataTab = (label: string) => skills.locator('.nk-dsk__dtab', { hasText: label });
    const tableTab = dataTab('技能数据');
    await expect(tableTab).toBeEnabled();

    const level = skills.locator('.nk-dsk__lvval');
    const prose = skills.locator('.nk-dsk__prose');
    await expect(level).toHaveText('Lv.6/10');
    const atSix = await prose.textContent();

    await skills.locator('.nk-dsk__lvrange').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(level).toHaveText('Lv.5/10');
    await tableTab.click();
    await expect(skills.locator('.nk-dsk__tbl tbody tr')).toHaveCount(10);
    await expect(skills.locator('.nk-dsk__tbl tbody tr.is-on th')).toHaveText('Lv.5');
    expect(await prose.textContent(), '调级后技能描述里的倍率必须跟着变').not.toBe(atSix);

    await skills.locator('.nk-dsk__row').nth(3).click();
    const srcTab = dataTab('强化来源');
    await srcTab.click();
    await expect(srcTab).toHaveClass(/is-on/);
    await expect(skills.locator('.nk-dsk__src-item')).not.toHaveCount(0);

    const animTab = dataTab('技能预览');
    await expect(animTab).toBeEnabled();
    await animTab.click();
    await expect(skills.locator('.nk-dsk__anim-img')).toHaveAttribute('src', /.+/);

    await expectNoPageOverflow(page);
    assertNoErrors();
  });

  test('图签样式：档案屏滚轮上滑不被内层滚动区吞掉、可回到上一屏 @viewport-pinned', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width: 1440, height: 620 });
    await page.addInitScript((key) => {
      try { localStorage.setItem(key, 'roster'); } catch { /* storage 不可用即走默认 */ }
    }, ROSTER_KEY);
    await page.goto('/character/1308');
    await expect(page.locator('.nk-deck__scr')).toHaveCount(5);

    const scrollerTop = () => page.evaluate(() => {
      let sc: HTMLElement | null = document.querySelector('.nk-deck');
      while (sc && !(sc.scrollHeight > sc.clientHeight + 8)) sc = sc.parentElement;
      return sc ? sc.scrollTop : -1;
    });

    await page.locator('.nk-deck__chip').last().click();
    let before = -1;
    for (let i = 0; i < 60; i++) {
      before = await scrollerTop();
      if (before > 400) break;
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(300);
    before = await scrollerTop();

    expect(before, '应停靠在最后一屏（档案屏）。').toBeGreaterThan(page.viewportSize()!.height - 40);

    const well = await page.evaluate(() => {
      const body = document.querySelector('.nk-darc__body') as HTMLElement;
      if (body) body.scrollTop = 0;
      const r = body.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + Math.min(40, r.height / 2) };
    });
    await page.mouse.move(well.x, well.y);
    await page.mouse.wheel(0, -900);
    await page.waitForTimeout(700);

    const after = await scrollerTop();
    expect(after, '鼠标悬于整页档案正文上、滚轮上滑必须能离开本屏（回到上一屏），不得被内层滚动区的 overscroll 边界吞掉').toBeLessThan(before - 50);
    assertNoErrors();
  });

  test('图签样式：技能屏左栏平铺子技能，等级随主技能', async ({ page }) => {
    await page.addInitScript((key) => {
      try { localStorage.setItem(key, 'roster'); } catch { /* storage 不可用即走默认 */ }
    }, ROSTER_KEY);
    await page.goto('/character/1213');
    await page.locator('.nk-deck__chip').nth(1).click();

    const skills = page.locator('.nk-deck__scr--skills');
    await expect(skills.locator('.nk-dsk__row')).toHaveCount(8);
    await expect(skills.locator('.nk-dsk__row--child')).toHaveCount(3);

    const mainName = skills.locator('.nk-dsk__row:not(.nk-dsk__row--child) .nk-dsk__rowname').first();
    const parentName = await mainName.textContent();
    await skills.locator('.nk-dsk__row--child').first().click();
    await expect(skills.locator('.nk-dsk__name')).not.toHaveText(parentName ?? '');

    const slider = skills.locator('.nk-dsk__lvrange');
    await expect(slider).toHaveAttribute('max', '10');
    await expect(skills.locator('.nk-dsk__lvval')).toHaveText('Lv.6/10');
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(skills.locator('.nk-dsk__lvval')).toHaveText('Lv.5/10');

    await expectNoPageOverflow(page);
  });

  test('图签样式：星魂屏含 EX 奇缘星魂条目，点选后展示描述与解锁素材', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.addInitScript((key) => {
      try { localStorage.setItem(key, 'roster'); } catch { /* storage 不可用即走默认 */ }
    }, ROSTER_KEY);
    await page.goto('/character/1204');
    await page.locator('.nk-deck__chip').nth(2).click();

    const screen = page.locator('.nk-deck__scr--eidolons');
    await expect(screen.locator('.nk-elist__item'), '六星魂 + EX 须各占一个条目').toHaveCount(7);
    const exItem = screen.locator('.nk-elist__item--ex');
    await expect(exItem).toHaveCount(1);
    await expect(exItem).toContainText('万钧入盏，风静灯明');

    await exItem.click();
    await expect(screen.locator('.nk-efeat__tag')).toHaveText('EX');
    await expect(screen.locator('.nk-efeat__name')).toHaveText('万钧入盏，风静灯明');
    await expect(screen.locator('.nk-efeat__d'), '描述里的 #n[i] 须按参数展开').toContainText('攻击段数上限提高20层');
    await expect(screen.locator('.nk-exrank__matname')).toHaveText('【景元】的奇缘星魂');
    await expect(screen.locator('.nk-exrank__matnum')).toHaveText('×1');

    await expectNoPageOverflow(page);
    assertNoErrors();
  });
});
