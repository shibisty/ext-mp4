/*
 * Screen tour: highlights one part of the page at a time and explains it in a card.
 *
 * - The highlight is a "hole" cut by a large box-shadow; the card sits next to it.
 * - Keys: → or Enter next, ← back (mirrored in right-to-left languages), Esc leave. Tab stays inside the card.
 * - Steps whose target is missing or hidden are skipped.
 */
import { t } from '../i18n';
import { announce, el } from './dom';
import { motionReduced } from './settings';

export interface TourStep {
  /** CSS selector or a function returning the element to highlight. */
  target: string | (() => Element | null);
  /** English source strings; translated when shown. */
  title: string;
  text: string;
  /** Runs before the step is shown, for example to open a file to point at. */
  before?: () => void | Promise<void>;
}

export interface TourHandle {
  /** Index of the visible step among all steps, or -1 when closed. */
  readonly index: number;
  next(): Promise<void>;
  back(): Promise<void>;
  close(): void;
  /** Resolves when the tour is closed by any means. */
  readonly done: Promise<void>;
}

const PAD = 6;

function resolve(target: TourStep['target']): HTMLElement | null {
  const n = typeof target === 'string' ? document.querySelector(target) : target();
  return n instanceof HTMLElement ? n : null;
}

/** Visible means: in the layout and not inside a closed <details> or a hidden element. */
export function isVisible(n: HTMLElement): boolean {
  if (n.closest('[hidden]')) return false;
  const r = n.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

let active: TourHandle | null = null;

export function tourActive(): boolean {
  return active !== null;
}

export function startTour(steps: readonly TourStep[]): TourHandle {
  active?.close();
  const restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const hole = el('div', { class: 'tour-hole', attrs: { 'aria-hidden': 'true' } });
  const title = el('h2', { id: 'tour-title' });
  const text = el('p', { id: 'tour-text' });
  const counter = el('p', { class: 'tour-count' });
  const btnBack = el('button', { type: 'button', textContent: t('Back') });
  const btnNext = el('button', { type: 'button', class: 'primary' });
  const btnClose = el('button', { type: 'button', class: 'tour-x', textContent: '×', attrs: { 'aria-label': t('Close the tour') } });
  const card = el('div', {
    class: 'tour-card',
    attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title', 'aria-describedby': 'tour-text' },
  }, btnClose, title, text, el('div', { class: 'tour-nav' }, counter, el('span', { class: 'grow' }), btnBack, btnNext));
  const layer = el('div', { class: 'tour', attrs: { 'data-tour': '' } }, hole, card);
  document.body.append(layer);
  document.documentElement.classList.add('touring');

  let index = -1;
  let target: HTMLElement | null = null;
  let closed = false;
  let finish!: () => void;
  const done = new Promise<void>(r => (finish = r));

  function place(): void {
    if (!target) return;
    const r = target.getBoundingClientRect();
    Object.assign(hole.style, {
      top: `${r.top - PAD}px`, left: `${r.left - PAD}px`, width: `${r.width + PAD * 2}px`, height: `${r.height + PAD * 2}px`,
    });
    // The card goes below the target when it fits, otherwise above, otherwise over the bottom of the screen.
    const cw = card.offsetWidth, ch = card.offsetHeight, vw = innerWidth, vh = innerHeight, gap = 14;
    let top = r.bottom + PAD + gap;
    if (top + ch > vh - 8) top = r.top - PAD - gap - ch;
    if (top < 8) top = Math.max(8, vh - ch - 8);
    const left = Math.min(Math.max(8, r.left), Math.max(8, vw - cw - 8));
    Object.assign(card.style, { top: `${top}px`, left: `${left}px` });
  }

  /** Show the next visible step from `from` in direction `dir`; close when there is none. */
  async function go(from: number, dir: 1 | -1): Promise<void> {
    for (let i = from; i >= 0 && i < steps.length; i += dir) {
      const step = steps[i];
      await step.before?.();
      if (closed) return;
      const n = resolve(step.target);
      if (!n || !isVisible(n)) continue;
      index = i;
      target = n;
      n.scrollIntoView({ block: 'center', behavior: motionReduced() ? 'auto' : 'smooth' });
      title.textContent = t(step.title);
      text.textContent = t(step.text);
      counter.textContent = t('Step {n} of {total}', { n: i + 1, total: steps.length });
      btnBack.disabled = i === 0;
      btnNext.textContent = i === steps.length - 1 ? t('Finish') : t('Next');
      place();
      // place() again after smooth scrolling has moved the target
      setTimeout(place, motionReduced() ? 0 : 400);
      btnNext.focus();
      announce(`${t(step.title)}. ${t(step.text)}`);
      return;
    }
    if (dir === 1 || index < 0) handle.close();
  }

  function onKey(e: KeyboardEvent): void {
    // Capture phase: the page's own keys do not run while the tour is open.
    // In right-to-left languages the arrows are mirrored: ← is "next".
    const rtl = document.documentElement.dir === 'rtl';
    const fwd = rtl ? 'ArrowLeft' : 'ArrowRight', bwd = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === 'Escape') { e.preventDefault(); handle.close(); }
    else if (e.key === fwd || (e.key === 'Enter' && e.target === btnNext)) { e.preventDefault(); void handle.next(); }
    else if (e.key === bwd) { e.preventDefault(); void handle.back(); }
    else if (e.key === 'Tab') {
      const items = [btnClose, btnBack, btnNext].filter(b => !b.disabled);
      const pos = items.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      items[(pos + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    } else return;
    e.stopPropagation();
  }
  const onResize = () => place();

  const handle: TourHandle = {
    get index() { return closed ? -1 : index; },
    next: () => go(index + 1, 1),
    back: () => go(index - 1, -1),
    close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      removeEventListener('resize', onResize);
      removeEventListener('scroll', onResize, true);
      layer.remove();
      document.documentElement.classList.remove('touring');
      if (active === handle) active = null;
      restoreFocus?.focus();
      finish();
    },
    done,
  };

  btnNext.addEventListener('click', () => void handle.next());
  btnBack.addEventListener('click', () => void handle.back());
  btnClose.addEventListener('click', () => handle.close());
  document.addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  addEventListener('scroll', onResize, true);
  active = handle;
  void go(0, 1);
  return handle;
}
