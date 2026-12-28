import { test, expect } from '@playwright/test';
import { collectConsoleIssues, computedNumber, readJson, resolveTokenColor, settleAnimations } from './helpers';
import {
  charFamilyIds,
  charSkillNames,
  expectNoSkillsOverflow,
  noUnknownOverflow,
  pseudoBox,
  skillRailX,
  tableBoxWithinCard,
} from './layout.shared';

test.describe('布局验收：角色详情页', () => {

  test('/character/1309：角色资料在手机端上下排列，配音和歌唱署名分行', async ({ page, isMobile }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1309', { waitUntil: 'domcontentloaded' });
    const profile = page.locator('.nk-profile');
    await expect(profile.getByRole('heading')).toHaveText(['基本资料', '配音演员']);
    await expect(profile.locator('dt')).toHaveText(['阵营', '命途', '战斗属性', '稀有度', '中文', '日语', '韩语', '英语']);
    const [basic, cast] = await profile.locator('dl').evaluateAll(lists =>
      lists.map(el => el.getBoundingClientRect().toJSON()));
    if (isMobile) expect(cast.top).toBeGreaterThan(basic.bottom);
    else expect(cast.left).toBeGreaterThan(basic.right);
    const credits = profile.locator('dd').last().locator('span');
    await expect(credits).toHaveText(['Alice Himora', 'Song vocals: Chevy']);
    expect(await credits.evaluateAll(([a, b]) =>
      b!.getBoundingClientRect().top >= a!.getBoundingClientRect().bottom)).toBe(true);
    expect(await profile.locator('dd').evaluateAll(rows =>
      rows.every(row => row.scrollWidth <= row.clientWidth + 1))).toBe(true);
    assertNoErrors();
  });

  test('/character/1212：角色故事保留简介和换行，目录切换与翻篇同步', async ({ page, isMobile }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    const data = readJson<{ chara_info: { stories: Record<string, string> } }>('public/data/cn/characters/1212.json');
    const original = (n: number) => data.chara_info.stories[n]!.replace(/\\n/g, '\n').trim();
    await page.goto('/character/1212', { waitUntil: 'domcontentloaded' });
    const reader = page.locator('.nk-stories');
    await reader.waitFor();
    expect(await reader.locator('.nk-stories__intro').textContent()).toBe(original(0));
    const buttons = reader.getByRole('navigation', { name: '故事目录' }).getByRole('button');
    await expect(buttons).toHaveText(['故事一', '故事二', '故事三', '故事四']);
    const text = reader.locator('.nk-story__text');
    expect(await text.textContent()).toBe(original(1));
    const prev = reader.getByRole('button', { name: '上一篇' });
    const next = reader.getByRole('button', { name: '下一篇' });
    await expect(prev).toBeDisabled();
    const boxes = await buttons.evaluateAll(items => items.map(el => el.getBoundingClientRect().toJSON()));
    expect(boxes.every(box => box.width >= 44 && box.height >= 44)).toBe(true);
    expect(new Set(boxes.map(box => box.left)).size).toBe(isMobile ? 4 : 1);
    if (isMobile) await buttons.nth(1).tap();
    else await buttons.first().press('ArrowDown');
    await expect(buttons.nth(1)).toHaveAttribute('aria-current', 'step');
    expect(await reader.locator('button').evaluateAll(items =>
      items.every(el => getComputedStyle(el).borderStyle === 'none'),
    )).toBe(true);
    expect(await text.textContent()).toBe(original(2));
    await next.click();
    const title = reader.getByRole('heading', { level: 3 });
    await expect(title).toHaveText('角色故事 · 三');
    await expect(title).toBeFocused();
    await expect(reader.locator('.nk-story__pager')).toContainText('03 / 04');
    const gap = await title.evaluate(el => el.getBoundingClientRect().top -
      document.querySelector('.nk-enh-bar')!.getBoundingClientRect().bottom);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(120);
    await buttons.nth(2).press('End');
    await expect(next).toBeDisabled();
    expect(await text.textContent()).toBe(original(4));
    await prev.click();
    await expect(buttons.nth(2)).toHaveAttribute('aria-current', 'step');
    expect(await text.textContent()).toBe(original(3));
    expect(await reader.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.locator('.nk-build__lineup a').first().click();
    await expect(page.getByRole('heading', { level: 1, name: '星期日' })).toBeVisible();
    await expect(buttons.first()).toHaveAttribute('aria-current', 'step');
    assertNoErrors();
  });

  test('/character/8007：没有故事时隐藏故事区和章节入口', { tag: '@viewport-independent' }, async ({ page }) => {
    await page.goto('/character/8007', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.nk-stats__stat');
    await expect(page.locator('[data-panel="stories"]')).toHaveCount(0);
    await expect(page.locator('.nk-secnav__btn').filter({ hasText: '角色故事' })).toHaveCount(0);
    await expect(page.locator('.nk-profile h3')).toHaveText(['基本资料']);
    await expect(page.locator('.nk-profile dt')).toHaveText(['命途', '战斗属性', '稀有度']);
  });

  test('/character/1001：00 属性为规格铭牌（两层各自等分 / 无行索引 / 区块内恰 1 条发丝线）', { tag: '@visual-detail' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1001');
    await page.waitForSelector('.nk-stats__stat');

    const panel = page.locator('.nk-stats__tier--panel .nk-stats__stat');
    const param = page.locator('.nk-stats__tier--param .nk-stats__stat');
    await expect(panel, '面板层 = 随等级线性成长的三项').toHaveCount(3);
    await expect(param, '参数层 = 满级即定值的五项').toHaveCount(5);

    await expect(page.locator('.nk-stats__idx')).toHaveCount(0);
    const text = await page.locator('[data-panel="stats"] .nk-stats').innerText();
    expect(text, '属性面板不得再出现 `00-N` 行索引').not.toMatch(/\d\d-\d/);

    const hairlines = await page.evaluate(() => {
      const sides = ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'] as const;
      const styles = ['borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle'] as const;
      let n = 0;
      document.querySelectorAll('.nk-stats__tier, .nk-stats__tier *').forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        sides.forEach((w, i) => {
          const v = parseFloat(cs[w]);
          if (v > 0 && v <= 1.5 && cs[styles[i]] !== 'none') n++;
        });
        const r = el.getBoundingClientRect();
        if (r.width > 12 && r.height <= 2 && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') n++;
      });
      return n;
    });
    expect(hairlines, '区块体内只允许 1 条结构性发丝线（两层分界）').toBe(1);
    const rule = await page.locator('.nk-stats__tier--param').evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        w: parseFloat(cs.borderTopWidth), style: cs.borderTopStyle, color: cs.borderTopColor,
        others: [cs.borderBottomWidth, cs.borderLeftWidth, cs.borderRightWidth],
      };
    });
    expect(rule.style, '分界线须为实线（本页唯一线语言）').toBe('solid');
    expect(rule.w, '分界线须为发丝线').toBeLessThanOrEqual(1);
    expect(rule.others, '分界只走一条上边线，不得四面加框').toEqual(['0px', '0px', '0px']); // e2e-literal-ok: 0px 在这里是「不得加框」的定义性契约值（语义即值），不是可漂移的设计值
    expect(rule.color, '分界线须为发丝线令牌色').not.toBe('rgba(0, 0, 0, 0)');

    const cols = await page.evaluate(() => {
      const g = (s: string) => getComputedStyle(document.querySelector(s) as Element)
        .gridTemplateColumns.split(/\s+/).map(parseFloat);
      const tok = (n: string) => parseFloat(
        getComputedStyle(document.querySelector('.nk-stats') as Element).getPropertyValue(n),
      );
      const note = document.querySelector('.nk-stats__note') as Element;
      const param = document.querySelector('.nk-stats__tier--param') as Element;
      return {
        panelToken: tok('--nk-stats-panel-cols'),
        paramToken: tok('--nk-stats-cols'),
        panelItems: document.querySelectorAll('.nk-stats__tier--panel .nk-stats__stat').length,
        panel: g('.nk-stats__tier--panel'),
        param: g('.nk-stats__tier--param'),
        noteAfterStats: note.getBoundingClientRect().top >= param.getBoundingClientRect().bottom,
        primarySize: parseFloat(getComputedStyle(document.querySelector('.nk-stats__tier--panel .nk-stats__val')!).fontSize),
        secondarySize: parseFloat(getComputedStyle(param.querySelector('.nk-stats__val')!).fontSize),
      };
    });
    expect(cols.panelToken, '面板层列轴档位').toBeGreaterThanOrEqual(2);
    expect(cols.paramToken, '参数层列轴档位').toBeGreaterThanOrEqual(2);
    expect(cols.panel, '面板层列数 = 令牌档位').toHaveLength(cols.panelToken);
    expect(cols.param, '参数层列数 = 令牌档位').toHaveLength(cols.paramToken);
    expect(cols.panel, '面板层三列无空位')
      .toHaveLength(Math.min(cols.panelItems, cols.panelToken));
    const spread = (a: number[]): number => Math.max(...a) - Math.min(...a);
    expect(spread(cols.panel), '面板层各列等宽').toBeLessThanOrEqual(1);
    expect(spread(cols.param), '参数层各列等宽').toBeLessThanOrEqual(1);
    expect(cols.panelToken, '三项主属性始终同行').toBe(3);
    expect(cols.noteAfterStats, '口径说明在所有属性下方').toBe(true);
    expect(cols.primarySize).toBeGreaterThan(cols.secondarySize);

    const rows = page.locator('.nk-stats__stat');
    const props = await rows.evaluateAll((els) => els.map((el) => el.getAttribute('data-prop')));
    expect(new Set(props).size, '属性键不得重复').toBe(8);
    for (let i = 0; i < props.length; i++) {
      const actual = await rows.nth(i).evaluate((el) => getComputedStyle(el.querySelector('.nk-stats__mark') as Element).backgroundColor);
      expect(actual, `第 ${i + 1} 项色标须等于 --prop-${props[i]}`).toBe(
        await resolveTokenColor(page, `--prop-${props[i]}`, '.nk-char-page'),
      );
    }

    const offsets = await rows.evaluateAll((els) => els.map((el) => {
      const label = el.querySelector('.nk-stats__label')!.getBoundingClientRect();
      const val = el.querySelector('.nk-stats__val')!.getBoundingClientRect();
      return Math.abs(val.left - label.left);
    }));
    expect(offsets.every((d) => d <= 1), `取值与标签左缘须共线（实测偏差 ${offsets.join(' / ')}）`).toBe(true);

    const st = readJson<{ stats: Record<string, { hp_add: number; attack_add: number; defence_add: number }> }>(
      'public/data/cn/characters/1001.json',
    ).stats;
    const last = st[String(Math.max(...Object.keys(st).map(Number)))];
    const adds = await panel.locator('.nk-stats__add').allInnerTexts();
    expect(adds, '面板三项各带一条成长注记').toHaveLength(3);
    for (const t of adds) expect(t, '注记格式 = 「每级 +数值」').toMatch(/^每级 \+\d/);
    expect(
      adds.map((t) => Number(t.replace(/^每级 \+/, ''))),
      '成长注记须等于数据里的每级增量（生命 / 攻击 / 防御）',
    ).toEqual([last.hp_add, last.attack_add, last.defence_add]);
    await expect(param.locator('.nk-stats__add'), '参数层满级即定值，不得出现成长注记').toHaveCount(0);

    const slider = page.locator('.nk-stats__level input[type=range]');
    await expect(slider, '滑条须存在且默认满级（= 自身上限）').toHaveValue(String(await slider.getAttribute('max')));
    await expect(page.locator('.nk-stats__level-val')).toHaveText(/^Lv\.\d+\/\d+$/);
    await expect(page.locator('.nk-stats__level-stage')).toHaveText(/^突破 \d$/);
    await expect(page.locator('.nk-stats__level-rule, .nk-stats__level-fill, .nk-stats__level-track')).toHaveCount(0);

    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('/character/1001：等级滑条按档位口径驱动面板层（参数层不动 / 键盘可达）', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1001');
    await page.waitForSelector('.nk-stats__stat');

    const slider = page.locator('.nk-stats__level input[type=range]');
    await expect(slider, '滑条范围 = 1…满级').toHaveAttribute('min', '1');
    const maxLv = Number(await slider.getAttribute('max'));
    expect(maxLv, '滑条上限 = 角色满级').toBeGreaterThan(1);
    await expect(slider, '默认满级').toHaveValue(String(maxLv));

    const stats = readJson<{ stats: Record<string, Record<string, number>> }>(
      'public/data/cn/characters/1001.json',
    ).stats;
    const readVals = () => page.locator('.nk-stats__val').allInnerTexts();
    const grow = (base: number, add: number, lv: number) => Math.round(base + add * (lv - 1)).toLocaleString('en-US');
    const panelAt = (stage: string, lv: number) =>
      [['hp_base', 'hp_add'], ['attack_base', 'attack_add'], ['defence_base', 'defence_add']]
        .map(([b, a]) => grow(stats[stage][b], stats[stage][a], lv));
    const setLevel = async (lv: number) => {
      await slider.evaluate((el, v) => {
        (el as HTMLInputElement).value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, lv);
    };

    const at80 = await readVals();
    expect(at80.slice(0, 3), '默认 = 满级档曲线在满级').toEqual(panelAt('6', maxLv));

    await setLevel(25);
    const at25 = await readVals();
    expect(at25.slice(0, 3), 'Lv.25 = 档位 1 曲线').toEqual(panelAt('1', 25));
    expect(at25.slice(3), '参数层不随等级变化').toEqual(at80.slice(3));
    await expect(page.locator('.nk-stats__level-val')).toHaveText('Lv.25/80');
    await expect(page.locator('.nk-stats__level-stage')).toHaveText('突破 1');

    await setLevel(30);
    expect((await readVals()).slice(0, 3), 'Lv.30 = 档位 2 曲线').toEqual(panelAt('2', 30));
    await expect(page.locator('.nk-stats__level-stage')).toHaveText('突破 2');

    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(slider, '方向键 = 步进 1').toHaveValue('31');
    await expect(page.locator('.nk-stats__level-val')).toHaveText('Lv.31/80');
    await expect(
      (await readVals()).slice(0, 3),
      'Lv.31 = 档位 2 曲线',
    ).toEqual(panelAt('2', 31));

    assertNoErrors();
  });

  test('/character/1208 窄档（320 / 375）：列轴降档正确且文本不侵入相邻列', { tag: ['@visual-detail', '@viewport-pinned'] }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    for (const [w, wantCols] of [[320, 2], [375, 3]] as const) {
      await page.setViewportSize({ width: w, height: 700 });
      await page.goto('/character/1208');
      await settleAnimations(page);
      await page.waitForSelector('.nk-stats__stat');
      const r = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.nk-stats__stat')];
        const collide: string[] = [];
        rows.forEach((st, i) => {
          const sb = st.getBoundingClientRect();
          const next = rows[i + 1]?.getBoundingClientRect();
          st.querySelectorAll('.nk-stats__label, .nk-stats__val, .nk-stats__add').forEach((el) => {
            const rg = document.createRange();
            rg.selectNodeContents(el);
            const eb = rg.getBoundingClientRect();
            if (next && Math.abs(next.top - sb.top) < 2 && eb.right > next.left - 1) {
              collide.push(`${(el as HTMLElement).className}=${el.textContent}`);
            }
          });
        });
        return {
          cols: parseFloat(
            getComputedStyle(document.querySelector('.nk-stats') as Element).getPropertyValue('--nk-stats-cols'),
          ),
          panelCols: parseFloat(
            getComputedStyle(document.querySelector('.nk-stats') as Element).getPropertyValue('--nk-stats-panel-cols'),
          ),
          collide,
          spill: [...document.querySelectorAll('.nk-stats, .nk-stats *')]
            .filter((el) => {
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden') return false;
              const b = el.getBoundingClientRect();
              return b.width > 0 && (b.right > document.documentElement.clientWidth + 1 || b.left < -1);
            })
            .map((el) => `${(el as HTMLElement).className}`),
        };
      });
      expect(r.cols, `${w}px 参数层档列轴`).toBe(wantCols);
      expect(r.panelCols, `${w}px 面板层档列轴`).toBe(3);
      expect(r.collide, `${w}px：文本不得侵入同一行的相邻列`).toEqual([]);
      expect(r.spill, `${w}px：区块不得横向越出视口`).toEqual([]);
    }
    assertNoErrors();
  });

  test('/character/1212：行迹加成保留单位，附加能力与星魂在窄屏下图文分行', async ({ page, isMobile }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1212', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.nk-bonus__val')).toHaveText(['+37.3%', '+9', '+10%']);
    await expect(page.locator('h4 .nk-ability__num')).toHaveText(['01', '02', '03']);
    await expect(page.locator('h3 .nk-eidolon__num')).toHaveText(['E1', 'E2', 'E3', 'E4', 'E5', 'E6']);
    await settleAnimations(page);
    const rows = await page.locator('.nk-ability, .nk-eidolon__head').evaluateAll(items =>
      items.map(item => {
        const art = item.querySelector('img')!.getBoundingClientRect();
        const title = item.querySelector('h3, h4')!.getBoundingClientRect();
        const desc = item.querySelector('.nk-skill__desc')!.getBoundingClientRect();
        return {
          titleBesideArt: title.left >= art.right && title.top < art.bottom && title.bottom > art.top,
          descBelow: desc.top >= art.bottom && Math.abs(desc.left - art.left) < 1,
          descBeside: desc.left >= art.right && Math.abs(desc.left - title.left) < 1,
        };
      }),
    );
    for (const row of rows) {
      expect(row).toEqual({ titleBesideArt: true, descBelow: isMobile, descBeside: !isMobile });
    }
    assertNoErrors();
  });

  test('/character/1204：奇缘星魂（EX）展示名称 / 参数展开 / 解锁素材，无该系统的角色不出现', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1204');
    await page.waitForSelector('.nk-stats__stat');

    const panel = page.locator('.nk-panel[data-panel="eidolons"]');
    const ex = panel.locator('.nk-eidolon--ex');
    await expect(ex, '持有奇缘星魂的角色须渲染 EX 卡').toHaveCount(1);
    await expect(ex.locator('.nk-exrank__kicker')).toHaveText('奇缘星魂');
    await expect(ex.locator('.nk-eidolon__name')).toHaveText('万钧入盏，风静灯明');
    await expect(ex.locator('.nk-exrank__tag')).toHaveText('强化');

    const desc = ex.locator('.nk-skill__desc');
    await expect(desc, '描述里的 #n[i] 须按参数展开').toContainText('攻击段数上限提高20层');
    await expect(desc, '百分比参数须按比例换算').toContainText('240%');
    await expect(desc, '多段占位符须按顺序展开').toContainText('6/12段');

    const mat = ex.locator('.nk-exrank__mat');
    await expect(mat.locator('.nk-exrank__matname')).toHaveText('【景元】的奇缘星魂');
    await expect(mat.locator('.nk-exrank__matnum')).toHaveText('×1');

    await expect(ex, 'EX 卡须排在六星魂之前').toHaveJSProperty('id', 'nk-exrank');
    await expect(panel.locator('.nk-idxstrip__item'), '星魂索引只列 E1–E6').toHaveCount(6);
    await expect(panel.locator('.nk-idxstrip__item').first()).toContainText('E1');

    await page.goto('/character/1005');
    await page.waitForSelector('.nk-stats__stat');
    await expect(page.locator('.nk-eidolon--ex'), '未持有奇缘星魂的角色不得出现 EX 卡').toHaveCount(0);
    assertNoErrors();
  });

  test('/character/1204：区块章标压过正文且横线为实心发丝线', { tag: '@visual-detail' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1204');
    await page.waitForSelector('.nk-stats__stat');
    const m = await page.evaluate(() => {
      const px = (s: string) => {
        const el = document.querySelector(s) as HTMLElement | null;
        return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
      };
      const title = document.querySelector('[data-panel="stats"] .nk-title') as HTMLElement;
      const after = getComputedStyle(title, '::after');
      return {
        label: parseFloat(getComputedStyle(title).fontSize),
        idx: px('[data-panel="stats"] .nk-title__idx'),
        contentMax: Math.max(
          px('[data-panel="stats"] .nk-stats__tier--param .nk-stats__val'),
          px('.nk-skill__content .nk-skill__name'),
          px('[data-panel="eidolons"] .nk-eidolon__name'),
          px('.nk-build__team-name'),
        ),
        afterBgImage: after.backgroundImage,
        afterBgColor: after.backgroundColor,
      };
    });
    expect(m.idx, '章标索引须大于章标标签（档案索引刻度位）').toBeGreaterThan(m.label);
    expect(m.label, '章标须压过它统领的正文（页内正文最大 16px）').toBeGreaterThan(m.contentMax);
    expect(m.afterBgImage, '章标横线不得用渐变（本页统一实心发丝线）').toBe('none');
    expect(m.afterBgColor, '章标横线须为发丝线令牌色').not.toBe('rgba(0, 0, 0, 0)');

    assertNoErrors();
  });

  test('/character/1204：页面圆角只走刻度三档（+ 直角与圆形）', { tag: '@visual-detail' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1204');
    await page.waitForSelector('.nk-stats__stat');
    const tiers = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const px = (name: string) => parseFloat(root.getPropertyValue(name));
      const pageTok = getComputedStyle(document.querySelector('.nk-char-page') as Element)
        .getPropertyValue('--nk-char-radius-card')
        .trim();
      return { one: px('--nk-radius-1'), two: px('--nk-radius-2'), three: px('--nk-radius-3'), raw: pageTok };
    });
    expect(tiers.raw, '容器圆角档须来自页面令牌（缺失即回到字面量时代）').not.toBe('');
    expect(tiers.three, '刻度三档必须存在且为数值').toBeGreaterThan(0);
    const containerNum = parseFloat(tiers.raw);

    const hits = await page.evaluate((t) => {
      const allowed = new Set([0, t.one, t.two, t.three]);
      const out: string[] = [];
      document.querySelectorAll('.nk-char-page *').forEach((el) => {
        const r = getComputedStyle(el).borderTopLeftRadius;
        if (!r || r === '0px') return;
        if (r.endsWith('%')) return;
        const n = parseFloat(r);
        if (allowed.has(n)) return;
        if (n <= t.one) return;
        out.push(`${(el as HTMLElement).className}`.slice(0, 40) + ' = ' + r);
      });
      return Array.from(new Set(out)).slice(0, 8);
    }, tiers);
    expect(hits, '页面圆角出现了刻度三档之外的档位（含胶囊回潮）').toEqual([]);
    expect(containerNum).toBe(tiers.three);
    assertNoErrors();
  });

  test('/character/1001：技能卡折叠开关为可点外观（浅底 + 发丝描边 + 6px 圆角）且文案成对', { tag: '@visual-detail' }, async ({ page }) => {    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1001');
    const toggles = page.locator('.nk-skill__toggle');
    await expect(toggles.first()).toBeVisible();
    await expect.poll(() => toggles.count()).toBeGreaterThanOrEqual(3);
    await expect(toggles.first()).toHaveCSS('border-top-style', 'solid');
    const toggleBorder = await computedNumber(toggles.first(), 'border-top-width');
    expect(toggleBorder).toBeGreaterThan(0);
    expect(toggleBorder, '描边必须是发丝线，不得变成粗边').toBeLessThanOrEqual(1);
    const toggleRadius = await computedNumber(toggles.first(), 'border-top-left-radius');
    const toggleBox = await toggles.first().boundingBox();
    expect(toggleRadius).toBeGreaterThan(0);
    expect(toggleRadius, '圆角不得退化成胶囊（999px）').toBeLessThan(toggleBox!.height / 2);
    const bg = await toggles.first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).not.toBe('rgba(0, 0, 0, 0)');
    expect(await toggles.evaluateAll(els => els.every(el =>
      el.closest('.nk-skill__actions') && el.getBoundingClientRect().height >= 44,
    )), '扩展入口集中在操作行且命中高度至少 44px').toBe(true);
    await expect(page.getByRole('button', { name: '强化来源' }).first()).toHaveAttribute('aria-expanded', 'false');
    const dataBtn = page.getByRole('button', { name: '技能数据' }).first();
    const closed = await dataBtn.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { color: cs.color, border: cs.borderTopColor };
    });
    await dataBtn.click();
    const openedBtn = page.getByRole('button', { name: '收起技能数据' }).first();
    await expect(openedBtn).toHaveAttribute('aria-expanded', 'true');
    const opened = await openedBtn.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { color: cs.color, border: cs.borderTopColor };
    });
    expect(opened).not.toEqual(closed);
    const animBtn = page.getByRole('button', { name: '技能预览' }).first();
    await animBtn.click();
    await expect(page.getByRole('button', { name: '收起技能预览' }).first()).toHaveAttribute('aria-expanded', 'true');
    const linksBtn = page.getByRole('button', { name: '强化来源' }).first();
    await linksBtn.click();
    await expect(page.getByRole('button', { name: '收起强化来源' }).first()).toHaveAttribute('aria-expanded', 'true');
    await noUnknownOverflow(page);
    assertNoErrors();
  });

  test('/character/1212：遗器套装效果分组、完整主词条和详情跳转', async ({ page, isMobile }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1212', { waitUntil: 'domcontentloaded' });
    const panel = page.locator('.nk-build__relics');
    await panel.waitFor();
    await expect(panel.locator('h3')).toHaveText(['主词条', '推荐副词条', '四件套', '两件套']);
    const groups = panel.locator('.nk-build__sets');
    const sets = groups.first().getByRole('link');
    await expect(sets).toHaveCount(3);
    await expect(sets.locator('.nk-build__set-pieces')).toHaveText(['2件套', '4件套', '2件套', '4件套', '2件套', '4件套']);
    await expect(groups.last().locator('.nk-build__set-pieces')).toHaveText(['2件套', '2件套', '2件套']);
    const scholar = panel.getByRole('link', { name: '识海迷坠的学者' });
    await expect(scholar.locator('.nk-build__set-desc')).toHaveText([/暴击率提高8%/, /提高20%.*提高25%/]);
    await expect(panel.locator('dt')).toHaveText(['躯干', '脚部', '位面球', '连结绳']);
    const choices = await panel.locator('.nk-relic-slot').evaluateAll(slots =>
      slots.map(slot => Array.from(slot.querySelectorAll('dd'), el => el.textContent)),
    );
    expect(choices).toEqual([
      ['生命值百分比', '暴击伤害'], ['速度', '生命值百分比'], ['冰属性伤害提高'], ['能量恢复效率', '生命值百分比'],
    ]);
    await expect(panel.locator('li')).toHaveText(['暴击率', '暴击伤害', '生命值百分比', '速度']);
    await settleAnimations(page);
    const columns = await panel.locator('.nk-build__sets, .nk-relic-slots').evaluateAll(grids =>
      grids.map(grid => new Set(Array.from(grid.children, el => el.getBoundingClientRect().left)).size),
    );
    expect(columns).toEqual(isMobile ? [2, 1, 1] : [2, 3, 3]);
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    if (isMobile) await scholar.tap();
    else await scholar.click();
    await expect(page).toHaveURL(/\/relic\/122$/);
    await expect(page.getByRole('heading', { level: 1, name: '识海迷坠的学者' })).toBeVisible();
    assertNoErrors();
  });

  test('/character/1001：四人阵容同行，整队展开即显示全部替补且可跳转', async ({ page, isMobile }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1001', { waitUntil: 'domcontentloaded' });
    const teams = page.locator('.nk-build__team');
    await expect(teams).toHaveCount(2);
    const second = teams.nth(1);
    const slots = second.locator('.nk-build__team-slot');
    await expect(slots).toHaveCount(4);
    await expect(second.locator('.nk-build__lineup a')).toHaveCount(3);
    await expect(second.locator('.nk-build__team-name')).toHaveText(['三月七', '姬子•启行', '千冶•刃', '缇宝']);
    const tops = await slots.evaluateAll(items => items.map(el => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    const details = second.locator('.nk-build__backups');
    const toggle = second.getByRole('button', { name: '可替换角色' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toContainText('19');
    await toggle.click();
    const group = details.getByRole('group', { name: '千冶•刃' });
    await expect(details.locator('button')).toHaveCount(0);
    await expect(group.getByRole('link')).toHaveCount(10);
    await expect(details.getByRole('group', { name: '缇宝' }).getByRole('link')).toHaveCount(9);
    const aligned = await second.evaluate(team => {
      const slots = team.querySelectorAll('.nk-build__team-slot');
      return Array.from(team.querySelectorAll('.nk-build__team-alt'), (column, index) => {
        const slot = slots[index + 2]!.getBoundingClientRect();
        const links = Array.from(column.children, el => el.getBoundingClientRect());
        return links.every((r, i) =>
          Math.abs(r.left + r.width / 2 - slot.left - slot.width / 2) < 1 &&
          r.top >= (i ? links[i - 1]!.bottom : slot.bottom));
      });
    });
    expect(aligned).toEqual([true, true]);
    await expect(teams.first().locator('.nk-build__team-toggle')).toHaveAttribute('aria-expanded', 'false');
    const targets = second.locator('a:visible, button');
    expect(await targets.evaluateAll(items => items.every(el => {
      const r = el.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth;
    }))).toBe(true);
    await toggle.click();
    await expect(details.getByRole('link')).toHaveCount(0);
    await toggle.click();
    await expect(details.getByRole('link')).toHaveCount(19);
    const last = group.getByRole('link').last();
    const name = await last.innerText();
    if (isMobile) await last.tap();
    else await last.click();
    await expect(page.getByRole('heading', { name, level: 1, exact: true })).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(1);
    assertNoErrors();
  });

  test('/character/1001 手机断点：配队标头渲染、队间距 16px、无溢出', { tag: ['@visual-detail', '@viewport-pinned'] }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    const teams = readJson<{ teams: unknown[] }>('public/data/cn/characters/1001.json').teams;
    expect(teams.length, '1001 应为多队样本（否则标头不渲染）').toBeGreaterThan(1);
    const no = String(teams.length).padStart(2, '0');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/character/1001');
    const desktopGap = await page.locator('.nk-build__teams').evaluate(
      (el) => parseFloat(getComputedStyle(el).rowGap),
    );
    expect(desktopGap).toBeGreaterThan(0);
    await page.setViewportSize({ width: 390, height: 844 });
    const heads = page.locator('.nk-build__team-head');
    await expect(heads).toHaveCount(teams.length);
    await expect(heads.first()).toContainText('配队 01');
    await expect(heads.last()).toContainText(`配队 ${no}`);
    await expect(heads.last()).toContainText(`/ ${no}`);
    const gap = await page.locator('.nk-build__teams').evaluate(
      (el) => parseFloat(getComputedStyle(el).rowGap),
    );
    expect(gap, `手机档队间距 ${gap} 不得小于桌面档 ${desktopGap}`).toBeGreaterThanOrEqual(desktopGap);
    await noUnknownOverflow(page);
    assertNoErrors();
  });
});
