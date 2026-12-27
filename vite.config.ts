import { renameSync } from 'node:fs';
import { defineConfig } from 'vite';
// The source page is game.html. The build lands in docs/play, which is committed, because GitHub Pages
// serves this repository straight from the main branch. Relative base, so any path or domain works.
export default defineConfig({
  base: './',
  build: { outDir: 'docs/play', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 1500, sourcemap: false, rollupOptions: { input: 'game.html' } },
  server: { open: '/game.html' },
  plugins: [{ name: 'index-name', apply: 'build', closeBundle() { renameSync('docs/play/game.html', 'docs/play/index.html'); } }],
});
