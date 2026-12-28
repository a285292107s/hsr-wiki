import { escHtml } from '../../../lib/format';
import { labelText as t } from '../../../lib/messages';
import { loadLocalVersion } from '../../../services/api';
import type { CatalogItem } from '../types';

const versions = new Intl.Collator('en', { numeric: true });

export function byReleaseDesc(a: CatalogItem, b: CatalogItem): number {
  return versions.compare(b.releaseVersion ?? '', a.releaseVersion ?? '');
}

export async function loadVersionLabel(): Promise<string> {
  const version = await loadLocalVersion().catch(() => null);
  return version?.version_label ?? '';
}

export function currentRelease(release: string | undefined, label: string): string | undefined {
  const target = label.trim();
  return target && release?.trim() === target ? target : undefined;
}

export function releaseMark(version?: string): string {
  if (!version) return '';
  const title = escHtml(t('home.releaseTitle', { version }));
  return `<span class="nk-cat-release" title="${title}"><span class="nk-sr-only">${title}</span><span aria-hidden="true">v${escHtml(version)}</span></span>`;
}

export const STAR_SVG =
  '<svg class="nk-cat-select__star" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.26L21.5 9.3l-4.75 4.4 1.15 6.8L12 17.3l-5.9 3.2 1.15-6.8L2.5 9.3l6.6-1.04z"/></svg>';

export const loadCwCatalogCss = (): Promise<unknown> => import('../../../../src/styles/currency-catalog.css');
export const loadCwTraitBrowserCss = (): Promise<unknown> => import('../../../../src/styles/currency-trait-browser.css');
