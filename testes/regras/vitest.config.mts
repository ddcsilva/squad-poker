import { defineConfig } from 'vitest/config';

/** Roda com `npm run test:regras`, que sobe o emulador do Firestore antes. */
export default defineConfig({
  test: {
    include: ['testes/regras/**/*.test.ts'],
    globals: true,
    environment: 'node',
    fileParallelism: false,
  },
});
