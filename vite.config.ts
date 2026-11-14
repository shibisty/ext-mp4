/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const root = import.meta.dirname;

/**
 * Сборка расширения:
 *  - viewer.html  → dist/viewer.html + dist/assets/*  (страница просмотра)
 *  - src/background.ts → dist/background.js           (service worker, имя фиксировано — на него ссылается manifest.json)
 *  - public/manifest.json копируется в dist как есть.
 * Загрузить в Chrome: chrome://extensions → «Загрузить распакованное» → папка dist.
 */
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome110',
    sourcemap: mode === 'development',
    minify: mode !== 'development',
    modulePreload: false, // inline-полифилл preload не нужен и нарушает CSP расширения
    rollupOptions: {
      input: {
        viewer: resolve(root, 'viewer.html'),
        background: resolve(root, 'src/background.ts'),
      },
      output: {
        entryFileNames: chunk => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js'),
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    coverage: { include: ['src/**/*.ts'], exclude: ['src/background.ts', 'src/viewer/main.ts'] },
  },
}));
