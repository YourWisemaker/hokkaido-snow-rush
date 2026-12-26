import { defineConfig } from 'vitest/config';

// Soak tests simulate two minutes of skiing, which takes a shared CI runner far longer than a laptop.
export default defineConfig({ test: { testTimeout: 60_000 } });
