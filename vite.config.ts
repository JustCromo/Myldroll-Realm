import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    // Phaser da solo pesa circa 1,5 MB: l'avviso di Vite sui 500 kB qui non serve.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
