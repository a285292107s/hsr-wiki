import { expect, test, type Page } from '@playwright/test';
import { collectConsoleIssues } from './helpers';

async function expectPortrait(page: Page) {
  const bg = page.locator('.nk-hero__bg');
  await expect(bg).toHaveCSS('opacity', '1');
  await expect(page.locator('.nk-hero__spine')).toHaveCSS('opacity', '0');
  await expect(page.locator('.nk-hero__toggle')).toHaveAttribute('aria-pressed', 'false');
  const portrait = await bg.evaluate(async (el) => {
    const image = new Image();
    image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
    await image.decode();
    return { path: new URL(image.src).pathname, width: image.naturalWidth };
  });
  expect(portrait.path).toContain('/avatardrawcard/1212.webp');
  expect(portrait.width).toBeGreaterThan(0);
}

test('镜流没有 Spine 资源时保留本地立绘', async ({ page }) => {
  const { assertNoErrors } = collectConsoleIssues(page);
  await page.route('**/spine-manifest-*.json*', route => route.fulfill({ json: { entries: {} } }));
  await page.goto('/character/1212', { waitUntil: 'domcontentloaded' });
  await expectPortrait(page);
  await expect(page.locator('.nk-hero__toggle')).toBeHidden();
  assertNoErrors();
});

async function mountPlayer(page: Page) {
  const { assertNoErrors } = collectConsoleIssues(page);
  await page.route('**/vendor/spine/spine-player-*.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.spine = { SpinePlayer: class {
        constructor(host, config) {
          this.skeleton = { data: { animations: [{ name: 'idle' }] } };
          this.canvas = host.appendChild(document.createElement('canvas'));
          const ctx = this.canvas.getContext('2d');
          config.success(this);
          ctx.fillRect(0, 0, 300, 150);
          config.draw(this, 0);
          this.canvas.addEventListener('render-error', () => config.error(this, 'simulated failure'));
          this.canvas.addEventListener('paint', () => {
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, 300, 150);
            config.draw(this, 0);
          });
        }
        play() {}
        setAnimation() {}
        dispose() { this.canvas.remove(); }
      } };
    `,
  }));
  await page.goto('/character/1212', { waitUntil: 'domcontentloaded' });
  const canvas = page.locator('.nk-hero__spine canvas');
  const toggle = page.locator('.nk-hero__toggle');
  await page.locator('.nk-hero__bg').waitFor();
  await expect(canvas).toBeAttached({ timeout: 12000 });
  await expect(toggle).toBeHidden();
  await expectPortrait(page);
  await expect.poll(async () => {
    await canvas.dispatchEvent('paint');
    return toggle.getAttribute('aria-pressed');
  }).toBe('true');
  await expect(page.locator('.nk-hero__bg')).toHaveCSS('opacity', '0');
  return { canvas, toggle, assertNoErrors };
}

test('镜流首帧后渲染失败，移除画布并恢复立绘', async ({ page }) => {
  const { canvas, toggle, assertNoErrors } = await mountPlayer(page);
  await canvas.dispatchEvent('render-error');
  await expect(canvas).toHaveCount(0);
  await expectPortrait(page);
  await expect(toggle).toBeHidden();
  assertNoErrors();
});

test('镜流仅在画布有内容后隐藏立绘，关闭动画或丢失上下文时恢复', async ({ page }) => {
  const { canvas, toggle, assertNoErrors } = await mountPlayer(page);
  await toggle.click({ trial: true });
  const extent = await page.locator('.nk-hero__toggle').evaluate((btn) => {
    const b = btn.getBoundingClientRect();
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const hit = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y);
      return !!el && (el === btn || btn.contains(el));
    };
    const scan = (dx: number, dy: number) => {
      let d = 0;
      while (d < 120 && hit(cx + dx * (d + 1), cy + dy * (d + 1))) d++;
      return d;
    };
    const l = scan(-1, 0);
    const r = scan(1, 0);
    const u = scan(0, -1);
    const dn = scan(0, 1);
    return { w: l + r + 1, h: u + dn + 1 };
  });
  const MIN_TARGET = 44;
  expect(extent.w, '命中区宽度').toBeGreaterThanOrEqual(MIN_TARGET);
  expect(extent.h, '命中区高度').toBeGreaterThanOrEqual(MIN_TARGET);
  await toggle.click();
  await expectPortrait(page);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await canvas.dispatchEvent('webglcontextlost', { bubbles: false });
  await expectPortrait(page);
  await expect(toggle).toBeHidden();
  assertNoErrors();
});
