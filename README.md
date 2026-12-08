# MP4 Metadata Viewer

A Chrome extension (Manifest V3) that reads **all** metadata of MP4, MOV, M4A and 3GP files (ISO base media format) and shows it in a readable form. Files are read **locally in your browser** and never uploaded.

![Summary of a file](docs/screenshots/summary.png)

## Features

- **Summary:**
  - the file and the container: brands, duration, dates;
  - every track: codec, resolution, frame rate, key frames, color space, HDR levels, sample rate, bitrate;
  - tags: iTunes `ilst`, QuickTime `keys` (iPhone GPS, make, model), 3GPP `udta`, `loci`, cover art, XMP.
- **Full structure:**
  - every box in a collapsible tree, with its offset, size and decoded fields;
  - export the tree as JSON, by copying it or saving a file.
- **Large files are fine:**
  - the file is read box by box;
  - `mdat` (the frames) is skipped, so a 10 GB video is not loaded into memory.
- **Fragmented MP4** (`moof`), 64-bit box sizes, truncated and damaged files.
- **Accessibility:** text size, high contrast, a readable font, reduced motion and an always-visible focus outline. Full keyboard use and screen reader labels. See [Accessibility](#accessibility).
- **Welcome screen and a tour:** after installation the extension opens its accessibility settings, then offers a short tour of the screen.
- **Languages:** English, Ukrainian and Russian. Auto follows the browser.
- **Sample file:** "Open a sample" shows what the viewer can read when no video is at hand. It is generated in memory; no media file ships with the extension.

## Screenshots

| | |
|---|---|
| ![Welcome screen after installation](docs/screenshots/welcome.png) <br> **Welcome** after installation: language and accessibility | ![Tour of the screen](docs/screenshots/tour.png) <br> **Tour**: one part of the screen at a time |
| ![Track details](docs/screenshots/tracks.png) <br> **Tracks**: codec, resolution, frame rate, color, bitrate | ![Tags with cover art](docs/screenshots/tags.png) <br> **Tags**: title, artist, GPS, cover art |
| ![Box tree](docs/screenshots/structure.png) <br> **Full structure**: every box and field | ![Accessibility settings](docs/screenshots/a11y.png) <br> **Accessibility settings** (the Aa button) |
| ![High contrast, 130% text, dark theme](docs/screenshots/contrast.png) <br> **High contrast** at 130% text, dark theme | ![Ukrainian interface](docs/screenshots/ukrainian.png) <br> **Ukrainian** interface |
| ![Dark theme](docs/screenshots/dark.png) <br> **Dark theme** (follows the system) | |

## Install

Build it from source (see [Development](#development)), then:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `dist` folder.
3. The welcome screen opens by itself. Later, open the viewer with the extension's toolbar button.

## Use

- Drop files on the page, or click **Choose files**. Several files can be opened at once; each gets its own card.
- The card starts with the summary. Below it is the full box tree: click a box, or press Enter / Space on it, to open it.
- **Expand all**, **Collapse all**, **Copy JSON** and **Download JSON** work on the whole tree.
- The language menu, **Aa** (accessibility) and **?** (tour) are in the top right corner.

## Accessibility

The settings open automatically after installation, and later with the **Aa** button. Changes apply at once and are remembered.

| Setting | What it does |
|---|---|
| Language | Auto (browser language), English, Українська, Русский |
| Text size | 100%, 115%, 130%, 150%, 175%; the whole layout scales with it |
| High contrast | Black on white, or white and yellow on black in the dark theme; thicker borders |
| Readable font | A plainer font with wider letter, word and line spacing |
| Reduce motion | No transitions or smooth scrolling. It is also on when the system asks for reduced motion |
| Always show the focus outline | Also after mouse clicks, not only with the keyboard |

High contrast and reduced motion start switched on when the system asks for them (`prefers-contrast`, `forced-colors`, `prefers-reduced-motion`).

**For keyboard and screen reader users:**

- A "Skip to results" link comes first on the page.
- Every control has a label.
- Each summary block is a labelled region with a heading.
- Table keys are row headers.
- Cover art has alt text.
- Reading results, errors and "copied" are announced through a live region.

**Keyboard:**

| Keys | Action |
|---|---|
| Tab / Shift+Tab | Move between controls |
| Enter / Space | Open or close a box in the tree |
| → or Enter, ← , Esc | Tour: next, back, leave. Focus stays in the tour card |

## Languages

The interface uses gettext-style strings: the English text is the key, `t('Width')`. Translations are in `src/i18n/ru.ts` and `src/i18n/uk.ts`, and a string missing from a dictionary falls back to English. The extension name and description for the Chrome Web Store are in `public/_locales`.

`tests/i18n.test.ts` checks the following:

- It finds every source string: `t()` and `N_()` calls, `data-i18n` attributes in `viewer.html`, and the lookup tables.
- Every source string is translated in each language.
- No dictionary key is stale.
- Placeholders such as `{n}` match the source.

To add a language:

1. Add the code to `LANGS` and `LANG_NAMES` in `src/i18n/index.ts`.
2. Create its dictionary next to `ru.ts` and add it to `DICTS`.
3. Add `public/_locales/<code>/messages.json`.

The Ukrainian and Russian texts were written by Claude (AI) and have not been reviewed by a native speaker.

## Development

```bash
npm install
npm run build        # typecheck + build into dist/
npm run dev          # rebuild on changes (source maps, no minification)
npm test             # unit tests (Vitest)
npm run coverage     # tests + coverage report in coverage/
npm run check        # typecheck + tests + build
npm run screenshots  # load dist/ into Chrome, check the first run, save docs/screenshots
```

`npm run screenshots` needs Playwright and a Chrome that can load unpacked extensions. Branded Google Chrome 137+ ignores `--load-extension`, so use **Chrome for Testing** or **Chromium**:

```powershell
# PowerShell
$env:CHROME = "C:\path\to\chrome-for-testing\chrome.exe"
$env:PLAYWRIGHT = "C:\path\to\node_modules\playwright\index.mjs"   # only if playwright is not installed in this project
npm run screenshots
```

Chrome for Testing can be downloaded with `npx @puppeteer/browsers install chrome@stable`.

The script also checks the first run:

- installation opens the welcome screen;
- the tour has 10 distinct steps;
- the welcome is shown only once;
- settings are applied and kept after a reload;
- switching the language re-renders the results.

`HEADED=1` shows the browser; `ONLY=welcome,tour` takes only some of the shots.

### Layout

```
public/manifest.json        copied to dist as is
public/_locales/            store name and description (en, ru, uk)
viewer.html                 the viewer page (Vite entry)
src/background.ts           service worker → dist/background.js: toolbar button, welcome after install
src/parser/                 ISO BMFF parser, no DOM
  index.ts                  parseFile(), isLikelyMp4(), tree helpers
  boxes.ts                  parseBoxes() + decoding of known boxes
  esds.ts                   MPEG-4 descriptors (AAC)
  reader.ts                 Reader and byte helpers
  format.ts                 dates, durations, sizes, languages
  constants.ts              lookup tables (boxes, tags, codecs, color)
  types.ts                  BoxNode, BoxData, …
src/i18n/                   t(), language choice, ru / uk dictionaries
src/sample/
  builder.ts                tiny MP4 writer (also used by the tests)
  demo.ts                   the built-in sample file
src/viewer/
  main.ts                   page wiring: files, drag and drop, language menu, buttons
  summary.ts                file summary, pure functions (tested without a DOM)
  render.ts                 summary blocks, box tree, JSON
  settings.ts               language + accessibility settings (localStorage)
  a11y-dialog.ts            accessibility dialog and the welcome screen
  tour.ts, tour-steps.ts    the screen tour
  localize.ts               translation of the static markup
  dom.ts                    el(), kvTable(), announce()
tests/                      Vitest; DOM tests run in jsdom
tools/screenshots.mjs       Chrome check + README screenshots
```

### Notes

- **Field labels** in the box tree are produced in the current language when a file is parsed. When the language changes, open files are parsed again. Machine-readable values are in `BoxNode.data` and do not depend on the language.
- **Strings that reach `t()` through a variable** are marked with `N_('…')`, so the i18n test can find them. Examples are tour steps and checkbox labels.
- **Settings are kept in `localStorage`** (`mp4.settings`, `mp4.onboarded`), so they can be applied before the page is drawn.

## Privacy

The extension asks for no permissions and makes no network requests. Files are read with the File API in the extension page and stay on your computer.

## License

[MIT](LICENSE)
