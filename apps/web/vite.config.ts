import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Relative base so the build also runs from a sub-path (claude.ai artifact, itch.io, file host).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  // Libraries change rarely: in files of their own they stay in the player's cache when the game is updated.
  build: { chunkSizeWarningLimit: 2200, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules\/three\// }, { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// }] } } } },
  cacheDir: '.vite',
  server: { port: Number(loadEnv(mode, import.meta.dirname, 'PORT').PORT) || 5173, watch: { ignored: ['**/shots/**'] } },
  test: { testTimeout: 60_000, setupFiles: 'tests/setup.mjs' },
}));
