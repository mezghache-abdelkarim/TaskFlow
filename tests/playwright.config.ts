const group = process.env.REPORT_GROUP || 'all';
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './specs', outputDir: `test-results/${group}/artifacts`, fullyParallel: false, workers: 1, retries: 0,
  timeout: 30000, expect: { timeout: 7000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: `playwright-report/${group}` }], ['junit', { outputFile: `test-results/${group}/junit.xml` }]],
  use: { baseURL: process.env.BASE_URL || 'http://frontend', trace: 'retain-on-failure', screenshot: 'only-on-failure', video: 'retain-on-failure' },
  projects: [
    { name: 'api', testMatch: /.*\.api\.ts/ },
    { name: 'e2e', testMatch: /.*\.e2e\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
});
