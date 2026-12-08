/*
 * Accessibility settings dialog. Opened by the "Aa" button, and once after installation
 * in welcome mode (own title and text, plus "Take the tour" / "Skip the tour").
 * Every change applies and is saved at once.
 */
import { LANGS, LANG_NAMES, N_, t } from '../i18n';
import type { LangPref } from '../i18n';
import { el } from './dom';
import { TEXT_SIZES, applySettings, defaultSettings, loadSettings, saveSettings, setOnboarded } from './settings';
import type { A11ySettings, Settings } from './settings';

export interface A11yDialogOptions {
  welcome?: boolean;
  /** Called after the dialog closes when the user chose to take the tour. */
  onTour?: () => void;
  /** Called after every change (for example to re-render in another language). */
  onChange?: (s: Settings, prev: Settings) => void;
}

type BoolKey = Exclude<keyof A11ySettings, 'textSize'>;

const CHECKS: ReadonlyArray<readonly [BoolKey, string, string]> = [
  ['contrast', N_('High contrast'), N_('Stronger colors and borders.')],
  ['readableFont', N_('Readable font'), N_('A plainer font with wider letter and line spacing.')],
  ['reduceMotion', N_('Reduce motion'), N_('No animations or smooth scrolling.')],
  ['focusRing', N_('Always show the focus outline'), N_('Also after mouse clicks, not only with the keyboard.')],
];

/** Open the dialog; resolves when it closes. */
export function openA11yDialog(opts: A11yDialogOptions = {}): Promise<void> {
  let dlg = document.getElementById('dlgA11y') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = el('dialog', { id: 'dlgA11y', attrs: { 'aria-labelledby': 'a11yTitle' } });
    document.body.append(dlg);
  }
  const dialog = dlg;
  let settings = loadSettings();
  let tour = false;

  const update = (patch: { lang?: LangPref; a11y?: Partial<A11ySettings> }) => {
    const prev = settings;
    settings = { ...settings, ...patch, a11y: { ...settings.a11y, ...patch.a11y } };
    saveSettings(settings);
    const applied = applySettings(settings);
    opts.onChange?.(settings, prev);
    // The dialog itself switches to the new language once its dictionary is loaded.
    if (settings.lang !== prev.lang) void applied.then(() => { build(); (dialog.querySelector('#a11yLang') as HTMLElement | null)?.focus(); });
    return applied;
  };

  function build(): void {
    const a = settings.a11y;
    const lang = el('select', { id: 'a11yLang' },
      el('option', { value: 'auto', selected: settings.lang === 'auto' }, t('Automatic (browser language)')),
      LANGS.map(l => el('option', { value: l, selected: settings.lang === l, lang: l }, LANG_NAMES[l])));
    lang.addEventListener('change', () => void update({ lang: lang.value as LangPref }));

    const size = el('select', { id: 'a11ySize' },
      TEXT_SIZES.map(v => el('option', { value: String(v), selected: a.textSize === v }, `${Math.round(v * 100)}%`)));
    size.addEventListener('change', () => void update({ a11y: { textSize: Number(size.value) } }));

    const checks = CHECKS.map(([key, label, hint]) => {
      const id = `a11y-${key}`;
      const box = el('input', { type: 'checkbox', id, checked: a[key], attrs: { 'aria-describedby': `${id}-hint` } });
      box.addEventListener('change', () => void update({ a11y: { [key]: box.checked } as Partial<A11ySettings> }));
      return el('div', { class: 'check' }, box,
        el('label', { htmlFor: id }, t(label)),
        el('p', { id: `${id}-hint`, class: 'hint' }, t(hint)));
    });

    const close = (withTour: boolean) => { tour = withTour; dialog.close(); };
    const reset = el('button', { type: 'button', textContent: t('Reset') });
    reset.addEventListener('click', () => {
      const d = defaultSettings();
      void update({ a11y: d.a11y });
      build();
      (dialog.querySelector('#a11ySize') as HTMLElement | null)?.focus();
    });
    const tourBtn = el('button', { type: 'button', textContent: opts.welcome ? t('Take the tour') : t('Start the tour') });
    tourBtn.addEventListener('click', () => close(true));
    const doneBtn = el('button', { type: 'button', class: 'primary', textContent: opts.welcome ? t('Skip the tour') : t('Done') });
    doneBtn.addEventListener('click', () => close(false));
    if (opts.welcome) { tourBtn.classList.add('primary'); doneBtn.classList.remove('primary'); }

    const intro = opts.welcome
      ? [el('p', { class: 'intro' }, t('Set up the viewer the way you like. You can change this later with the Aa button at the top.'))]
      : [];
    dialog.replaceChildren(
      el('h2', { id: 'a11yTitle' }, opts.welcome ? t('Welcome to MP4 Metadata Viewer') : t('Accessibility settings')),
      ...intro,
      el('div', { class: 'field' }, el('label', { htmlFor: 'a11yLang' }, t('Language')), lang),
      el('div', { class: 'field' }, el('label', { htmlFor: 'a11ySize' }, t('Text size')), size),
      el('fieldset', {}, el('legend', {}, t('Display')), checks),
      el('details', { class: 'keys' },
        el('summary', {}, t('Keyboard')),
        el('ul', {},
          el('li', {}, t('Tab / Shift+Tab: move between controls')),
          el('li', {}, t('Enter or Space: open a box in the structure tree')),
          el('li', {}, t('In the tour: → or Enter next, ← back, Esc leave')))),
      el('div', { class: 'dlg-btns' }, reset, el('span', { class: 'grow' }), tourBtn, doneBtn),
    );
  }

  build();
  return new Promise(resolveClosed => {
    dialog.addEventListener('close', () => {
      if (opts.welcome) setOnboarded();
      resolveClosed();
      if (tour) opts.onTour?.();
    }, { once: true });
    dialog.showModal();
    (dialog.querySelector(opts.welcome ? '#a11yLang' : '#a11ySize') as HTMLElement | null)?.focus();
  });
}
