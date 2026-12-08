import './style.css';
import { LANGS, LANG_NAMES, onLangChange, t } from '../i18n';
import type { LangPref } from '../i18n';
import { isLikelyMp4, parseFile } from '../parser';
import { sampleFile } from '../sample/demo';
import { openA11yDialog } from './a11y-dialog';
import { announce, el } from './dom';
import { localize } from './localize';
import { renderNode, renderSummary, toJSON } from './render';
import { applySettings, isOnboarded, loadSettings, saveSettings } from './settings';
import { TOUR_STEPS } from './tour-steps';
import { startTour, tourActive } from './tour';

// Settings first, so the page is drawn in the right language, size and colors.
await applySettings(loadSettings());

const out = document.getElementById('out') as HTMLElement;
const drop = document.getElementById('drop') as HTMLElement;
const input = document.getElementById('file') as HTMLInputElement;
const langSel = document.getElementById('lang') as HTMLSelectElement;

/** Files in the order they were opened; re-rendered when the language changes. */
const opened: File[] = [];

function download(name: string, data: string): void {
  const a = el('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: name });
  a.click();
}

/** Parse a file and put its card at the top of the results. */
async function render(file: File): Promise<HTMLElement> {
  const heading = () => el('h2', {}, file.name);
  const card = el('section', { class: 'card', attrs: { 'aria-busy': 'true' } }, heading(), el('p', { class: 'mut' }, t('Reading…')));
  out.prepend(card);
  try {
    const nodes = await parseFile(file);
    if (!isLikelyMp4(nodes)) throw new Error(t('This does not look like MP4 / MOV: no known root box was found.'));
    const tree = el('div', { class: 'tree' }, nodes.map(n => renderNode(n)));
    const json = toJSON(nodes);
    const setOpen = (open: boolean) => tree.querySelectorAll('details').forEach(x => (x.open = open));
    const copy = el('button', { type: 'button', textContent: t('Copy JSON') });
    copy.addEventListener('click', () => {
      void navigator.clipboard.writeText(json).then(() => {
        copy.textContent = t('Copied');
        announce(t('JSON copied to the clipboard'));
      });
    });
    const btns = el('div', { class: 'btns', attrs: { role: 'group', 'aria-label': t('Structure') } },
      el('button', { type: 'button', textContent: t('Expand all'), onclick: () => setOpen(true) }),
      el('button', { type: 'button', textContent: t('Collapse all'), onclick: () => setOpen(false) }),
      copy,
      el('button', { type: 'button', textContent: t('Download JSON'), onclick: () => download(file.name + '.metadata.json', json) }),
    );
    card.replaceChildren(heading(), renderSummary(nodes, file), el('h3', {}, t('Full structure (all boxes and fields)')), btns, tree);
    announce(t('{name}: read, {n} root boxes', { name: file.name, n: nodes.length }));
  } catch (err) {
    const msg = t('Error: {message}', { message: err instanceof Error ? err.message : String(err) });
    card.replaceChildren(heading(), el('p', { class: 'err', attrs: { role: 'alert' } }, msg));
  }
  card.removeAttribute('aria-busy');
  return card;
}

export async function openFiles(files: Iterable<File>): Promise<void> {
  for (const f of files) {
    opened.push(f);
    await render(f);
  }
}

async function rerenderAll(): Promise<void> {
  out.replaceChildren();
  for (const f of opened) await render(f);
}

function fillLangSelect(): void {
  const pref = loadSettings().lang;
  langSel.replaceChildren(
    el('option', { value: 'auto', selected: pref === 'auto' }, t('Auto')),
    ...LANGS.map(l => el('option', { value: l, selected: pref === l, lang: l }, LANG_NAMES[l])),
  );
}

function tour(): void {
  if (tourActive()) return;
  startTour(TOUR_STEPS({ ensureSample: async () => { if (!out.querySelector('.card .summary')) await openFiles([sampleFile()]); } }));
}

/* ---------- wiring ---------- */
localize();
fillLangSelect();
onLangChange(() => { localize(); fillLangSelect(); void rerenderAll(); });

langSel.addEventListener('change', () => {
  const s = loadSettings();
  const next = { ...s, lang: langSel.value as LangPref };
  saveSettings(next);
  void applySettings(next);
});
document.getElementById('btnA11y')!.addEventListener('click', () => void openA11yDialog({ onTour: tour }));
document.getElementById('btnTour')!.addEventListener('click', tour);
document.getElementById('pick')!.addEventListener('click', () => input.click());
document.getElementById('sample')!.addEventListener('click', () => void openFiles([sampleFile()]));

input.addEventListener('change', () => { void openFiles(Array.from(input.files ?? [])); input.value = ''; });
document.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) drop.classList.remove('over'); });
document.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); void openFiles(Array.from(e.dataTransfer?.files ?? [])); });

// First start: the background script opens viewer.html?welcome after installation.
const params = new URLSearchParams(location.search);
if (params.has('welcome')) {
  history.replaceState(null, '', location.pathname);
  if (!isOnboarded()) void openA11yDialog({ welcome: true, onTour: tour });
}
// Screenshots and tests: viewer.html?sample opens the sample file.
if (params.has('sample')) void openFiles([sampleFile()]);
