import { test, expect } from '@playwright/test';
import { browserLogin, id } from './helpers';

test.beforeEach(async ({ page }) => { await page.clock.install({ time: new Date('2026-06-15T12:00:00Z') }); });

test('invalid credentials stay on login; protected routes require authentication', async ({ page }) => {
  await page.goto(`/boards/${id(2,0)}`);
  await expect(page).toHaveURL(/login/);
  await page.getByLabel('Email').fill('owner.test@example.com');
  await page.getByLabel('Password', { exact: true }).fill('incorrect');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByText('Invalid credentials')).toBeVisible();
  await expect(page).toHaveURL(/login/);
});

test('dashboard calculations and date filters match the deterministic cohort', async ({ page }) => {
  await browserLogin(page);
  await expect(page.getByTestId('metric-total-tasks')).toHaveText('6');
  await expect(page.getByTestId('metric-completed')).toHaveText('2');
  await expect(page.getByTestId('metric-active-tasks')).toHaveText('2');
  await expect(page.getByTestId('metric-overdue')).toHaveText('1');
  await page.getByLabel('Created from').fill('2026-06-01');
  await page.getByLabel('Created through').fill('2026-06-10');
  await expect(page.getByTestId('metric-total-tasks')).toHaveText('2');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Project filter').selectOption(id(2,2));
  await expect(page.getByTestId('metric-total-tasks')).toHaveText('0');
  await expect(page.getByText('No tasks in this selection.', { exact: false })).toBeVisible();
});

test('create project, task, comments and checklist; complete task without dragging', async ({ page }) => {
  await browserLogin(page);
  await page.getByRole('button', { name: 'New project' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create project' });
  await dialog.getByLabel('Project name').fill('Browser delivery');
  await dialog.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByRole('heading', { name: 'Browser delivery' })).toBeVisible();
  await page.getByRole('button', { name: 'Add card', exact: true }).first().click();
  await page.getByPlaceholder('Enter card title...').fill('Browser task');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Open task Browser task', exact: true }).click();
  const task = page.getByRole('dialog', { name: 'Browser task' });
  await task.getByLabel('Task priority').selectOption('urgent');
  await task.getByLabel('Task due date').fill('2026-06-20');
  await task.getByRole('button', { name: 'Add assignee', exact: true }).click();
  await task.getByRole('button', { name: 'Assign Owner', exact: true }).click();
  await expect(task.getByRole('button', { name: 'Remove assignee Owner' })).toBeVisible();
  await task.getByRole('button', { name: 'Add label', exact: true }).click();
  await task.getByRole('button', { name: 'Bug', exact: true }).click();
  await expect(task.getByRole('button', { name: 'Remove label Bug' })).toBeVisible();
  await task.getByPlaceholder('Write a comment...').fill('Browser review complete');
  await task.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(task.getByText('Browser review complete')).toBeVisible();
  await task.getByRole('button', { name: '+ Add checklist' }).click();
  await task.getByPlaceholder('Checklist title').fill('Delivery steps');
  await task.getByRole('button', { name: 'Create checklist', exact: true }).click();
  await expect(task.getByText('Delivery steps')).toBeVisible();
  await task.getByRole('button', { name: 'Move', exact: true }).click();
  await task.getByRole('button', { name: 'Done', exact: true }).click();
  await task.getByRole('button', { name: 'Close task details' }).click();
  await page.reload();
  const done = page.locator('.column-container').filter({ has: page.locator('span').filter({ hasText: /^Done$/ }) });
  await expect(done.getByText('Browser task', { exact: true })).toBeVisible();
});

test('pointer drag persists across columns and drag cancellation restores state', async ({ page }) => {
  await browserLogin(page);
  await page.goto(`/boards/${id(2,0)}`);
  const card = page.getByRole('button', { name: 'Open task Fixture task 1', exact: true });
  const destination = page.locator('.column-container').nth(1).locator('.card-list');
  await expect(card).toBeVisible();
  const sourceBox = await card.boundingBox(); const targetBox = await destination.boundingBox();
  if (!sourceBox || !targetBox) throw new Error('Drag targets not visible');
  await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + 25);
  await page.mouse.down();
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + 30, { steps: 20 });
  const persisted = page.waitForResponse(response => response.url().endsWith(`/api/cards/${id(6,0)}/move`) && response.request().method() === 'PUT');
  await page.mouse.up();
  expect((await persisted).status()).toBe(200);
  await expect(page.locator('.column-container').nth(1).getByText('Fixture task 1', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('.column-container').nth(1).getByText('Fixture task 1', { exact: true })).toBeVisible();
  const box = await card.boundingBox(); if (!box) throw new Error('Card missing');
  await page.mouse.move(box.x + 40, box.y + 20); await page.mouse.down();
  await page.mouse.move(box.x - 150, box.y + 50, { steps: 15 });
  await page.keyboard.press('Escape'); await page.mouse.up();
  await expect(page.locator('.column-container').nth(1).getByText('Fixture task 1', { exact: true })).toBeVisible();
});

test('viewer can read task details but has no write controls or foreign project access', async ({ page }) => {
  await browserLogin(page, 'viewer');
  await page.goto(`/boards/${id(2,0)}`);
  await expect(page.getByRole('button', { name: 'Add card', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add column', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Open task Fixture task 2', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Close task details' }).click();
  await page.goto(`/boards/${id(2,1)}`);
  await expect(page.getByRole('alert')).toContainText('Not a member of this board');
});

test('dialog traps keyboard focus, closes with Escape and restores trigger', async ({ page }) => {
  await browserLogin(page);
  const trigger = page.getByRole('button', { name: 'New project' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Create project' });
  await expect(dialog).toBeVisible();
  const first = dialog.getByRole('button', { name: 'Close dialog' });
  await first.focus(); await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Create project' })).not.toBeFocused(); // disabled for empty name
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Tab'); await expect(first).toBeFocused();
  await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
});

test('mobile navigation and dashboard fit the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await browserLogin(page);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'Overview', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close navigation', exact: true }).last().click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByTestId('metric-total-tasks')).toBeVisible();
});

test('failed task move restores persisted position and displays an error', async ({ page }) => {
  await browserLogin(page);
  await page.goto(`/boards/${id(2,0)}`);
  await page.getByRole('button', { name: 'Open task Fixture task 2', exact: true }).click();
  await page.route(`**/api/cards/${id(6,1)}/move`, route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Simulated move failure"}' }));
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Move', exact: true }).click();
  await dialog.getByRole('button', { name: 'Done', exact: true }).click();
  await dialog.getByRole('button', { name: 'Close task details' }).click();
  await expect(page.getByRole('alert')).toContainText('Simulated move failure');
  await expect(page.locator('.column-container').first().getByText('Fixture task 2', { exact: true })).toBeVisible();
});
