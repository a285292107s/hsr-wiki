import { test, expect } from '@playwright/test';
import { collectConsoleIssues } from './helpers';
import { scanDefectsStable, settleForMeasurement } from './overflow.shared';
import { overflowPaths } from './routes.shared';

for (const [width, height] of [[390, 844], [1280, 900]] as const) {
  test(`布局验收：${width}px 长文案无裁切、外溢或截断`, { tag: '@viewport-pinned' }, async ({ page }) => {
    test.setTimeout(180_000);
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width, height });
    const failures: string[] = [];
    for (const path of overflowPaths) {
      await page.goto(path);
      await settleForMeasurement(page);
      const d = await scanDefectsStable(page);
      if (d.pageOverflow > 1) failures.push(`${path}: 整页横向溢出 ${d.pageOverflow}px`);
      for (const x of d.hardClipX) failures.push(`${path} 横向硬裁切 ${x}`);
      for (const x of d.spillX) failures.push(`${path} 横向外溢 ${x}`);
      if (width === 1280) {
        for (const x of d.hardClipY) failures.push(`${path} 纵向硬裁切 ${x}`);
      }
      for (const x of d.navClipped) failures.push(`${path} 导航被截断 ${x}`);
    }
    expect(failures).toEqual([]);
    assertNoErrors();
  });
}
