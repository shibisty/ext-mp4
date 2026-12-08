/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const root = import.meta.dirname;

/**
 * Extension build:
 *  - viewer.html       → dist/viewer.html + dist/assets/*  (the viewer page)
 *  - src/background.ts → dist/background.js                (service worker; fixed name, manifest.json points to it)
 *  - public/ (manifest.json, _locales) is copied to dist as is.
 * Load in Chrome: chrome://extensions → "Load unpacked" → the dist folder.
 */
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome110',
    sourcemap: mode === 'development',
    minify: mode !== 'development',
    modulePreload: false, // the inline preload polyfill is not needed and breaks the extension CSP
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
    coverage: { include: ['src/**/*.ts'], exclude: ['src/background.ts', 'src/viewer/main.ts', 'src/i18n/ru.ts', 'src/i18n/uk.ts'] },
  },
}));
