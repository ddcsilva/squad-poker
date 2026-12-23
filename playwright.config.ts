import { defineConfig, devices } from '@playwright/test';

/** Roda com `npm run e2e`, que compila o app para os emuladores e os sobe antes dos testes. */
export default defineConfig({
  testDir: 'testes/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  // Cada teste abre até quatro navegadores.
  workers: process.env['CI'] ? 2 : 4,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  expect: { timeout: 8000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:5000',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
});
