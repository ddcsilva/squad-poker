import { defineConfig, devices } from '@playwright/test';

/** Roda com `npm run e2e`, que compila o app para os emuladores e os sobe antes dos testes. */
export default defineConfig({
  testDir: 'testes/e2e',
  fullyParallel: true,
  // Cada teste abre até quatro navegadores.
  workers: 4,
  reporter: 'list',
  expect: { timeout: 8000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:5000',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
});
