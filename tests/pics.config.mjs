import { defineConfig, devices } from '@playwright/test';
export default defineConfig({ testDir: './pics-src', timeout: 120000, use: { baseURL: 'http://localhost:8790', ...devices['iPhone 14'], browserName: 'webkit', viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' },
  webServer: { command: 'node dev-server.mjs 8790', url: 'http://localhost:8790/index.html', reuseExistingServer: true, timeout: 30000 } });
