import { SITE_NAME } from '../lib/constants';
import { labelText as t } from '../lib/messages';

export function pageTitle(name?: string): string {
  const game = `${t('meta.gameName')} Wiki`;
  return name ? `${name} - ${game} | ${SITE_NAME}` : `${game} | ${SITE_NAME}`;
}
