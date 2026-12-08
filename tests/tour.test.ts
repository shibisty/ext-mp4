// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang, useLang } from '../src/i18n';
import { startTour, tourActive } from '../src/viewer/tour';
import type { TourStep } from '../src/viewer/tour';
import { TOUR_STEPS } from '../src/viewer/tour-steps';
import { installDomStubs } from './helpers/dom';

const card = () => document.querySelector('.tour-card') as HTMLElement | null;
const title = () => card()?.querySelector('h2')?.textContent;
const key = (k: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
const tick = () => new Promise(r => setTimeout(r, 0));

const steps: TourStep[] = [
  { target: '#a', title: 'Open files', text: 'A' },
  { target: '#hidden', title: 'Sample file', text: 'hidden: skipped' },
  { target: '#missing', title: 'Summary', text: 'missing: skipped' },
  { target: '#b', title: 'Tour', text: 'B' },
];

beforeEach(() => {
  installDomStubs();
  document.body.innerHTML = '<button id="start">start</button><div id="a">A</div><div data-invisible><div id="hidden"></div></div><div id="b">B</div>';
});
afterEach(() => setLang('en'));

describe('tour engine', () => {
  it('shows a labelled modal card and skips hidden or missing targets', async () => {
    const tour = startTour(steps);
    await tick();
    expect(title()).toBe('Open files');
    expect(card()?.getAttribute('role')).toBe('dialog');
    expect(card()?.getAttribute('aria-modal')).toBe('true');
    expect(card()?.querySelector('.tour-count')?.textContent).toBe('Step 1 of 4');
    expect(document.activeElement?.textContent).toBe('Next');

    await tour.next();
    expect(title()).toBe('Tour');
    expect(tour.index).toBe(3);
    expect(document.activeElement?.textContent).toBe('Finish');

    await tour.back();
    expect(title()).toBe('Open files');
    tour.close();
  });

  it('keyboard: → next, ← back, Esc closes and gives focus back', async () => {
    const start = document.getElementById('start')!;
    start.focus();
    const tour = startTour(steps);
    await tick();
    key('ArrowRight');
    await tick();
    expect(title()).toBe('Tour');
    key('ArrowLeft');
    await tick();
    expect(title()).toBe('Open files');
    key('Escape');
    await tour.done;
    expect(card()).toBeNull();
    expect(tourActive()).toBe(false);
    expect(document.activeElement).toBe(start);
  });

  it('arrows are mirrored in right-to-left languages', async () => {
    document.documentElement.dir = 'rtl';
    try {
      const tour = startTour(steps);
      await tick();
      key('ArrowLeft');
      await tick();
      expect(title()).toBe('Tour');
      key('ArrowRight');
      await tick();
      expect(title()).toBe('Open files');
      tour.close();
    } finally {
      document.documentElement.dir = 'ltr';
    }
  });

  it('page keys do not leak while the tour is open', async () => {
    const pageKey = vi.fn();
    document.addEventListener('keydown', pageKey);
    const tour = startTour(steps);
    await tick();
    key('ArrowRight');
    expect(pageKey).not.toHaveBeenCalled();
    tour.close();
    key('ArrowRight');
    expect(pageKey).toHaveBeenCalledOnce();
    document.removeEventListener('keydown', pageKey);
  });

  it('Tab stays inside the card', async () => {
    const tour = startTour(steps);
    await tick();
    for (let i = 0; i < 5; i++) {
      key('Tab');
      expect(card()?.contains(document.activeElement)).toBe(true);
    }
    tour.close();
  });

  it('finishing on the last step closes the tour', async () => {
    const tour = startTour(steps);
    await tick();
    await tour.next();
    await tour.next();
    await tour.done;
    expect(tourActive()).toBe(false);
  });

  it('is translated', async () => {
    await useLang('ru');
    const tour = startTour(steps);
    await tick();
    expect(title()).toBe('Открыть файлы');
    expect(card()?.querySelector('.tour-count')?.textContent).toBe('Шаг 1 из 4');
    tour.close();
  });
});

describe('screen tour steps', () => {
  it('opens the sample before the result steps', async () => {
    const ensureSample = vi.fn(async () => {});
    const list = TOUR_STEPS({ ensureSample });
    expect(list).toHaveLength(10);
    expect(list.map(s => s.title)).toEqual([
      'Open files', 'Sample file', 'Summary', 'Tracks', 'Tags', 'Export', 'Full structure', 'Language', 'Accessibility', 'Tour',
    ]);
    await list[2].before?.();
    expect(ensureSample).toHaveBeenCalledOnce();
  });
});
