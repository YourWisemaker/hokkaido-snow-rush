import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

const dir = decodeURIComponent(new URL('.', import.meta.url).pathname);

// Relative base so the build also runs from a sub-path (claude.ai artifact, itch.io, file host).
export default defineConfig({
  base: './',
  plugins: [react()],
  // Libraries change rarely: in files of their own they stay in the player's cache when the game is updated.
  build: { chunkSizeWarningLimit: 2200, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules\/three\// }, { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// }] } } } },
  // Per checkout, because agent worktrees share one node_modules through a symlink.
  cacheDir: '.vite',
  // Anchored to this checkout: a bare **/.claude/** also matches everything inside an agent worktree.
  server: { watch: { ignored: [`${dir}.claude/**`, '**/shots/**'] } },
  // Soak tests simulate two minutes of skiing, which takes a shared CI runner far longer than a laptop.
  test: { testTimeout: 60_000, setupFiles: 'tests/setup.mjs', exclude: [...configDefaults.exclude, '.claude/**'] },
});
