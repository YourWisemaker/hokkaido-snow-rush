import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

const dir = decodeURIComponent(new URL('.', import.meta.url).pathname);

// Relative base so the build also runs from a sub-path (claude.ai artifact, itch.io, file host).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2200 },
  // Per checkout, because agent worktrees share one node_modules through a symlink.
  cacheDir: '.vite',
  // Anchored to this checkout: a bare **/.claude/** also matches everything inside an agent worktree.
  server: { watch: { ignored: [`${dir}.claude/**`, '**/shots/**'] } },
  // Soak tests simulate two minutes of skiing, which takes a shared CI runner far longer than a laptop.
  test: { testTimeout: 60_000, exclude: [...configDefaults.exclude, '.claude/**'] },
});
