import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1080 }, deviceScaleFactor: 1 });
// Internal Compose hostname differs from the public demo origin; keep the API's strict CORS setting.
await page.route('**/api/**', async route => {
  try {
    const response = await route.fetch({ headers: { ...route.request().headers(), origin: (process.env.CAPTURE_ORIGIN || 'http://localhost:3003').split(',')[0] } });
    await route.fulfill({ response });
  } catch {
    await route.abort().catch(() => {});
  }
});
page.setDefaultTimeout(15000);
const output = process.env.SCREENSHOT_DIR || '/app/test-results/screenshots';
await mkdir(output, { recursive: true });
await page.goto('http://frontend/login');
await page.screenshot({ path: `${output}/taskflow-login.png`, fullPage: true });
await page.getByLabel('Email').fill('alex@example.com');
await page.getByLabel('Password', { exact: true }).fill('TaskFlowDemo123!');
await page.getByRole('button', { name: /sign in/i }).click();
await page.getByTestId('metric-total-tasks').waitFor();
await page.screenshot({ path: `${output}/taskflow-overview.png`, fullPage: true });
await page.locator('.project-card').first().click();
await page.locator('.kanban-card').first().waitFor();
await page.screenshot({ path: `${output}/taskflow-board.png`, fullPage: true });
await page.locator('.kanban-card').first().click();
await page.getByRole('dialog').waitFor();
await page.screenshot({ path: `${output}/taskflow-task.png`, fullPage: true });
await page.getByRole('button', { name: 'Close task details' }).click();
await page.goto('http://frontend/people');
await page.getByRole('link', { name: /^View profile for / }).first().waitFor();
await page.screenshot({ path: `${output}/taskflow-people.png`, fullPage: true });
await page.getByRole('link', { name: /^View profile for / }).first().click();
await page.getByRole('heading', { name: 'Projects & access' }).waitFor();
await page.screenshot({ path: `${output}/taskflow-profile.png`, fullPage: true });
await page.unrouteAll({ behavior: 'wait' });
await browser.close();
