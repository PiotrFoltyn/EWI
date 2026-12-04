import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';

dotenv.config({ quiet: true });

const DOMYSLNY_BASE_URL = 'https://sourceful-dev.outsystemscloud.com/EWI/';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Na CI sekwencyjnie – współdzielone środowisko dev OutSystems.
  workers: process.env.CI ? 1 : undefined,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }], ['list']],
  use: {
    baseURL: process.env.EWI_BASE_URL || DOMYSLNY_BASE_URL,
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    // Materiały z nieudanych testów (test-results/<test>/ i raport HTML): nagranie wideo, trace i zrzut ekranu.
    // Uwaga: rozszerzenie VS Code z „playwright.reuseBrowser” (Show browser) nie nagrywa wideo ani trace – do analizy
    // błędów uruchamiaj z terminala (`npx playwright test --grep ...`) albo wyłącz to ustawienie.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: { mode: 'on', size: { width: 1280, height: 720 } },
  },
  projects: [
    {
      name: 'chromium',
      // Tylko tests/e2e – tests/zablokowane-p38 (przypadki KOC/SJO/Pion zgłaszane przez Administratora, niemożliwe wg
      // ustalenia P-38 z 01.12.2026) jest kompilowany i lintowany, ale nie uruchamiany.
      testMatch: /e2e\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Analiza bezpieczeństwa (skill `analiza-bezpieczenstwa`). Osobny projekt, by kontrole aktywne nie uruchamiały
      // się przy zwykłym przebiegu e2e. Uruchamianie: `npx playwright test --project=bezpieczenstwo`.
      // Kontrole aktywne (tag `@aktywny`) wykonuj świadomie i po zgodzie – `--grep @aktywny`; pasywne: `--grep @pasywny`.
      name: 'bezpieczenstwo',
      testMatch: /bezpieczenstwo\/.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
