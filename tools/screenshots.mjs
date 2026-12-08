#!/usr/bin/env node
/*
 * Loads the built extension (dist/) into Chrome, checks the first-run flow, and saves
 * the README screenshots to docs/screenshots.
 *
 *   npm run build && npm run screenshots
 *
 * Environment:
 *   CHROME=<path>      Chrome for Testing or Chromium. Branded Google Chrome 137+ ignores
 *                      --load-extension, so it cannot be used here.
 *   PLAYWRIGHT=<path>  playwright's index.mjs when the package is not installed in this project.
 *   HEADED=1           show the browser window.
 *   ONLY=welcome,tour  take only some of the shots.
 */
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const outDir = resolve(process.argv[2] ?? join(root, 'docs', 'screenshots'));
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

const { chromium } = process.env.PLAYWRIGHT
  ? await import(pathToFileURL(process.env.PLAYWRIGHT).href)
  : await import('playwright');

const profile = await mkdtemp(join(tmpdir(), 'mp4mv-'));
await mkdir(outDir, { recursive: true });

const ctx = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROME || undefined,
  headless: !process.env.HEADED,
  viewport: { width: 1280, height: 820 },
  locale: 'en-US',
  colorScheme: 'light',
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--lang=en-US'],
});

const log = (...a) => console.log('•', ...a);
const problems = [];
const watch = page => {
  page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('pageerror', e => problems.push(`page error: ${e.message}`));
};
ctx.on('page', watch);
ctx.pages().forEach(watch);
async function shot(page, name, opts = {}) {
  if (only && !only.has(name)) return;
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(outDir, `${name}.png`), ...opts });
  log('saved', `${name}.png`);
}

try {
  // 1. Installation opens the welcome screen by itself.
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
  const id = new URL(sw.url()).host;
  const url = (q = '') => `chrome-extension://${id}/viewer.html${q}`;
  const welcome = ctx.pages().find(p => p.url().includes('viewer.html')) ?? (await ctx.waitForEvent('page', { predicate: p => p.url().includes('viewer.html') }));
  await welcome.waitForSelector('#dlgA11y[open]');
  assert.equal(await welcome.textContent('#dlgA11y h2'), 'Welcome to MP4 Metadata Viewer');
  assert.ok(!welcome.url().includes('welcome'), 'the ?welcome parameter is removed from the address');
  log('welcome opened after install');
  await shot(welcome, 'welcome');

  // 2. "Take the tour": the sample opens and every step points at something.
  await welcome.getByRole('button', { name: 'Take the tour' }).click();
  await welcome.waitForSelector('.tour-card');
  const titles = [];
  for (let i = 0; i < 20 && (await welcome.$('.tour-card')); i++) {
    titles.push(await welcome.textContent('.tour-card h2'));
    if (titles.length === 3) await shot(welcome, 'tour');
    await welcome.keyboard.press('ArrowRight');
    await welcome.waitForTimeout(450);
  }
  assert.equal(titles.length, 10, `tour steps: ${titles.join(' | ')}`);
  assert.equal(new Set(titles).size, 10);
  log('tour:', titles.join(' → '));

  // 3. The welcome is shown only once.
  await welcome.goto(url('?welcome'));
  await welcome.waitForSelector('#out', { state: 'attached' });
  await welcome.waitForTimeout(300);
  assert.equal(await welcome.$('#dlgA11y[open]'), null, 'no second welcome');
  await welcome.close();

  // 4. Results with the sample file.
  const page = await ctx.newPage();
  await page.goto(url('?sample'));
  await page.waitForSelector('#out .card .summary');
  await shot(page, 'summary', { fullPage: false });
  await page.locator('#out [data-sec="track"]').first().evaluate(n => n.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -12));
  await shot(page, 'tracks');
  await page.locator('#out [data-sec="tags"]').evaluate(n => n.scrollIntoView({ block: 'center' }));
  await shot(page, 'tags');
  await page.locator('#out .card .tree').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Expand all' }).click();
  await page.locator('.tree details:has(> summary code:text-is("avcC"))').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -160));
  await shot(page, 'structure');

  // 5. Accessibility settings: dialog, then large text + high contrast in the dark theme.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Accessibility settings' }).click();
  await page.waitForSelector('#dlgA11y[open]');
  await shot(page, 'a11y');
  await page.selectOption('#a11ySize', '1.3');
  await page.check('#a11y-contrast');
  await page.check('#a11y-focusRing');
  await page.getByRole('button', { name: 'Done' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.className.split(' ').sort().join(' ')), 'fr hc');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.focus('#pick');
  await shot(page, 'contrast');
  await page.reload();
  await page.waitForSelector('#out', { state: 'attached' });
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()), '1.3', 'settings persist');
  await page.getByRole('button', { name: 'Accessibility settings' }).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Done' }).click();

  // 6. Other languages and the dark theme.
  await page.goto(url('?sample'));
  await page.waitForSelector('#out .card .summary');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.selectOption('#lang', 'uk');
  await page.waitForFunction(() => document.querySelector('#out .card h3')?.textContent === 'Файл');
  await shot(page, 'ukrainian');
  await page.selectOption('#lang', 'ar');
  await page.waitForFunction(() => document.documentElement.dir === 'rtl' && document.querySelector('#out .card h3')?.textContent === 'الملف');
  await shot(page, 'arabic');

  // Every language loads its dictionary, sets <html lang dir> and translates the page.
  const langs = await page.$$eval('#lang option', os => os.map(o => o.value).filter(v => v !== 'auto'));
  assert.equal(langs.length, 54);
  for (const l of langs) {
    await page.selectOption('#lang', l);
    const tag = l === 'en' ? 'en-US' : l === 'no' ? 'nb-NO' : l.replace('_', '-');
    await page.waitForFunction(want => document.documentElement.lang === want, tag);
    const { dir, pick } = await page.evaluate(() => ({ dir: document.documentElement.dir, pick: document.querySelector('#pick')?.textContent }));
    assert.equal(dir, ['ar', 'fa', 'he'].includes(l) ? 'rtl' : 'ltr', `${l}: dir`);
    if (!l.startsWith('en')) assert.notEqual(pick, 'Choose files', `${l}: #pick is not translated`);
  }
  log('all', langs.length, 'languages load');

  await page.selectOption('#lang', 'ru');
  await page.waitForFunction(() => document.querySelector('#out .card h3')?.textContent === 'Файл' && document.documentElement.lang === 'ru');
  assert.equal(await page.textContent('#pick'), 'Выбрать файлы');
  await page.selectOption('#lang', 'en');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.querySelector('#pick')?.textContent === 'Choose files');
  await shot(page, 'dark');

  // No console errors or uncaught exceptions on the way.
  assert.deepEqual(problems, [], 'console errors');
  log('all checks passed');
} finally {
  await ctx.close();
  await rm(profile, { recursive: true, force: true });
}
