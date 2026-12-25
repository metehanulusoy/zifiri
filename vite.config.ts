import { defineConfig } from 'vite';
import { offline } from './tools/lib/offline.ts';
import { texts } from './tools/lib/texts.ts';

export default defineConfig({
  // Relative by default; the deploy workflow passes the repository name.
  base: './',
  build: {
    target: 'es2023',
    // The security policy allows no fonts or scripts written into the page or the styles.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    // One script instead of many: a page left open over a new release never asks for a piece that is gone.
    rolldownOptions: { output: { codeSplitting: false } },
    chunkSizeWarningLimit: 2000,
    reportCompressedSize: true,
  },
  preview: { port: 4173, strictPort: true },
  // Working copies and notes live there; watching them keeps a whole core busy.
  server: { watch: { ignored: ['**/plans/**', '**/test-results/**'] } },
  plugins: [texts(), offline()],
});
