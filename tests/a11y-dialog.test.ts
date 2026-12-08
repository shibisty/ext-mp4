// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLang, setLang } from '../src/i18n';
import { openA11yDialog } from '../src/viewer/a11y-dialog';
import { isOnboarded, loadSettings } from '../src/viewer/settings';
import { installDomStubs } from './helpers/dom';

const dlg = () => document.getElementById('dlgA11y') as HTMLDialogElement;
const button = (text: string) => [...dlg().querySelectorAll('button')].find(b => b.textContent === text)!;
const check = (key: string) => dlg().querySelector<HTMLInputElement>(`#a11y-${key}`)!;

beforeEach(() => {
  installDomStubs();
  localStorage.clear();
  document.body.replaceChildren();
});
afterEach(() => {
  setLang('en');
  document.documentElement.className = '';
});

describe('accessibility dialog', () => {
  it('opens modal with labelled controls', () => {
    void openA11yDialog();
    expect(dlg().open).toBe(true);
    expect(dlg().querySelector('h2')?.textContent).toBe('Accessibility settings');
    for (const c of dlg().querySelectorAll('select, input')) {
      expect(dlg().querySelector(`label[for="${c.id}"]`), c.id).toBeTruthy();
    }
    expect(document.activeElement?.id).toBe('a11ySize');
  });

  it('applies and saves every change at once', () => {
    void openA11yDialog();
    const size = dlg().querySelector<HTMLSelectElement>('#a11ySize')!;
    size.value = '1.3';
    size.dispatchEvent(new Event('change'));
    check('contrast').click();
    expect(document.documentElement.style.getPropertyValue('--fs')).toBe('1.3');
    expect(document.documentElement.classList.contains('hc')).toBe(true);
    expect(loadSettings().a11y).toMatchObject({ textSize: 1.3, contrast: true });
  });

  it('switching the language rebuilds the dialog in that language', async () => {
    void openA11yDialog();
    const lang = dlg().querySelector<HTMLSelectElement>('#a11yLang')!;
    lang.value = 'uk';
    lang.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(dlg().querySelector('h2')?.textContent).toBe('Налаштування доступності'));
    expect(getLang()).toBe('uk');
    expect(document.activeElement?.id).toBe('a11yLang');
    expect(loadSettings().lang).toBe('uk');
  });

  it('Reset brings back the defaults', () => {
    void openA11yDialog();
    check('readableFont').click();
    expect(loadSettings().a11y.readableFont).toBe(true);
    button('Reset').click();
    expect(loadSettings().a11y.readableFont).toBe(false);
    expect(check('readableFont').checked).toBe(false);
  });

  it('welcome mode: own title, marks onboarding done, "Take the tour" starts it', async () => {
    const onTour = vi.fn();
    const closed = openA11yDialog({ welcome: true, onTour });
    expect(dlg().querySelector('h2')?.textContent).toBe('Welcome to MP4 Metadata Viewer');
    expect(dlg().querySelector('.intro')).toBeTruthy();
    expect(document.activeElement?.id).toBe('a11yLang');
    button('Take the tour').click();
    await closed;
    expect(isOnboarded()).toBe(true);
    expect(onTour).toHaveBeenCalledOnce();
  });

  it('"Skip the tour" closes without the tour', async () => {
    const onTour = vi.fn();
    const closed = openA11yDialog({ welcome: true, onTour });
    button('Skip the tour').click();
    await closed;
    expect(isOnboarded()).toBe(true);
    expect(onTour).not.toHaveBeenCalled();
  });
});
