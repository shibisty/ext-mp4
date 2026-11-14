import './style.css';
import { isLikelyMp4, parseFile } from '../parser';
import { el } from './dom';
import { renderNode, renderSummary, toJSON } from './render';

const out = document.getElementById('out') as HTMLElement;
const drop = document.getElementById('drop') as HTMLLabelElement;
const input = document.getElementById('file') as HTMLInputElement;

function download(name: string, data: string): void {
  const a = el('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: name });
  a.click();
}

export async function showFile(file: File): Promise<void> {
  const card = el('section', { class: 'card' }, el('h2', {}, file.name), el('p', { class: 'mut' }, 'Чтение…'));
  out.prepend(card);
  try {
    const nodes = await parseFile(file);
    if (!isLikelyMp4(nodes)) throw new Error('Это не похоже на MP4 / MOV: не найдено ни одного известного корневого бокса.');
    const tree = el('div', { id: 'tree' }, nodes.map(n => renderNode(n)));
    const json = toJSON(nodes);
    const setOpen = (open: boolean) => tree.querySelectorAll('details').forEach(x => (x.open = open));
    const btns = el('div', { class: 'btns' },
      el('button', { textContent: 'Развернуть всё', onclick: () => setOpen(true) }),
      el('button', { textContent: 'Свернуть всё', onclick: () => setOpen(false) }),
      el('button', {
        textContent: 'Копировать JSON',
        onclick: e => {
          void navigator.clipboard.writeText(json);
          (e.currentTarget as HTMLButtonElement).textContent = 'Скопировано';
        },
      }),
      el('button', { textContent: 'Скачать JSON', onclick: () => download(file.name + '.metadata.json', json) }),
    );
    card.replaceChildren(el('h2', {}, file.name), renderSummary(nodes, file), el('h3', {}, 'Полная структура (все боксы и поля)'), btns, tree);
  } catch (err) {
    card.replaceChildren(el('h2', {}, file.name), el('p', { class: 'err' }, 'Ошибка: ' + (err instanceof Error ? err.message : String(err))));
  }
}

function handleFiles(files: FileList | null | undefined): void {
  for (const f of Array.from(files ?? [])) void showFile(f);
}

input.addEventListener('change', () => { handleFiles(input.files); input.value = ''; });
document.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) drop.classList.remove('over'); });
document.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); handleFiles(e.dataTransfer?.files); });
