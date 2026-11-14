# MP4 Metadata Viewer

Chrome-расширение (MV3): читает и показывает все метаданные из .mp4 / .mov / .m4a / .3gp локально, без загрузки на сервер.

## Команды

```bash
npm install
npm run build      # typecheck + сборка в dist/
npm run dev        # пересборка при изменениях (с sourcemap, без минификации)
npm test           # юнит-тесты (Vitest)
npm run coverage   # тесты + отчёт покрытия в coverage/
```

Установка: `chrome://extensions` → «Режим разработчика» → «Загрузить распакованное» → папка `dist`.

## Структура

```
public/manifest.json      копируется в dist как есть
viewer.html               страница просмотра (entry Vite)
src/background.ts         service worker → dist/background.js
src/parser/               разбор ISO BMFF, без DOM
  index.ts                parseFile(), isLikelyMp4(), обход дерева
  boxes.ts                parseBoxes() + расшифровка известных боксов
  esds.ts                 MPEG-4 дескрипторы (AAC)
  reader.ts               Reader и байтовые утилиты
  format.ts               даты, длительности, размеры, языки
  constants.ts            справочники (боксы, теги, кодеки, цвет)
  types.ts                BoxNode, BoxData и т. д.
src/viewer/
  summary.ts              сводка по файлу — чистые функции (тестируются без DOM)
  render.ts               DOM: сводка, дерево боксов, JSON
  dom.ts                  el(), kvTable()
  main.ts                 drag&drop, выбор файлов
tests/
  helpers/mp4.ts          сборщик синтетических MP4 для тестов
  *.test.ts
```

`parseFile` читает файл кусками по корневым боксам и пропускает `mdat`, поэтому большие видео не загружаются в память.
