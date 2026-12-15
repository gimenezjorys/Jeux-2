import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: { baseURL: 'http://localhost:4173', launchOptions: { executablePath: '/opt/pw-browsers/chromium' } },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
  projects: [
    { name: 'paysage', use: { viewport: { width: 1280, height: 720 } } },
    {
      name: 'portrait',
      use: { ...devices['Pixel 7'], launchOptions: { executablePath: '/opt/pw-browsers/chromium' } },
    },
  ],
});
