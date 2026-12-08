/*
 * Static markup translation. Elements carry their English source text in attributes:
 *   data-i18n="Choose files"              → textContent
 *   data-i18n-title="Accessibility"       → title
 *   data-i18n-aria-label="Language"       → aria-label
 */
import { t } from '../i18n';

const ATTRS = ['title', 'aria-label', 'placeholder'] as const;

export function localize(root: ParentNode = document): void {
  for (const n of root.querySelectorAll<HTMLElement>('[data-i18n]')) n.textContent = t(n.dataset.i18n ?? '');
  for (const attr of ATTRS) {
    for (const n of root.querySelectorAll<HTMLElement>(`[data-i18n-${attr}]`)) {
      n.setAttribute(attr, t(n.getAttribute(`data-i18n-${attr}`) ?? ''));
    }
  }
  if (typeof document !== 'undefined') document.title = t('MP4 Metadata Viewer');
}
