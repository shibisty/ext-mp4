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
- **54 languages**, including right-to-left Arabic, Persian and Hebrew. Auto follows the browser. Only the selected language is loaded.
- **Sample file:** "Open a sample" shows what the viewer can read when no video is at hand. It is generated in memory; no media file ships with the extension.

## Screenshots

| | |
|---|---|
| ![Welcome screen after installation](docs/screenshots/welcome.png) <br> **Welcome** after installation: language and accessibility | ![Tour of the screen](docs/screenshots/tour.png) <br> **Tour**: one part of the screen at a time |
| ![Track details](docs/screenshots/tracks.png) <br> **Tracks**: codec, resolution, frame rate, color, bitrate | ![Tags with cover art](docs/screenshots/tags.png) <br> **Tags**: title, artist, GPS, cover art |
| ![Box tree](docs/screenshots/structure.png) <br> **Full structure**: every box and field | ![Accessibility settings](docs/screenshots/a11y.png) <br> **Accessibility settings** (the Aa button) |
| ![High contrast, 130% text, dark theme](docs/screenshots/contrast.png) <br> **High contrast** at 130% text, dark theme | ![Ukrainian interface](docs/screenshots/ukrainian.png) <br> **Ukrainian** interface |
| ![Arabic interface, right to left](docs/screenshots/arabic.png) <br> **Arabic**, right-to-left layout | ![Dark theme](docs/screenshots/dark.png) <br> **Dark theme** (follows the system) |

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
| Language | Auto (browser language) or any of the 54 languages |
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

ar, am, bg, bn, ca, cs, da, de, el, en, en_GB, en_US, es, es_419, et, fa, fi, fil, fr, gu, he, hi, hr, hu, id, it, ja, kn, ko, lt, lv, ml, mr, ms, nl, no, pl, pt_BR, pt_PT, ro, ru, sk, sl, sr, sv, sw, ta, te, th, tr, uk, vi, zh_CN, zh_TW. The codes are the same as Chrome's `_locales` folder names.

- **Strings:** the interface uses gettext-style strings, where the English text is the key: `t('Width')`.
- **Dictionaries:** they are in `src/i18n/locales/<code>.json`. Each one is its own chunk of about 8 KB gzipped, loaded only when that language is selected.
- **Regional variants:** `en_GB`, `en_US` and `es_419` only override a few strings of their parent language (spelling such as "Colour", or "video" and "cuadros" for Latin America). Every other language has a complete dictionary.
- **Fallback:** a string missing from a dictionary falls back to the parent language, then to English.
- **Auto mode:** it maps the browser language to the closest variant, for example pt-BR → pt_BR, zh-HK → zh_TW, es-MX → es_419 and nb → no.
- **Right to left:** Arabic, Persian and Hebrew set `dir="rtl"`. The layout uses logical CSS properties, and in the tour the arrow keys are mirrored.
- **Store listing:** the extension name and description for the Chrome Web Store are in `public/_locales/<code>/messages.json`.

`tests/i18n.test.ts` checks every language:

- It finds every source string: `t()` and `N_()` calls, `data-i18n` attributes in `viewer.html`, and the lookup tables.
- Every full dictionary has all of them.
- No dictionary key is stale.
- Placeholders such as `{n}` match the source.
- Store descriptions fit Chrome's limit of 132 characters.

`npm run screenshots` also switches through all 54 languages in Chrome. For each one it checks `lang` and `dir` on the page and that the interface is translated.

To add a language:

1. Add the code to `LANGS` and `LANG_NAMES` in `src/i18n/index.ts`.
2. Create `src/i18n/locales/<code>.json`.
3. Create `public/_locales/<code>/messages.json`.

**About the translations:** they were written by Claude (AI) and have not been reviewed by native speakers. Technical terms (codec, bitrate, box names) follow common usage in each language's software. Filipino keeps many of them in English, as Filipino software usually does. A review by native speakers is advisable before a store release, especially for am, kn, ml, te, gu, mr and sw.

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
public/_locales/            store name and description (54 languages)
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
src/i18n/                   t(), language choice, lazy loading; locales/<code>.json dictionaries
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
