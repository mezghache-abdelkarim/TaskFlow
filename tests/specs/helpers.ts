import { expect, type APIRequestContext, type Page } from '@playwright/test';
export const password = 'TaskFlowDemo123!';
export const id = (kind: number, n: number) => `20000000-0000-4000-8000-${String(kind).padStart(3, '0')}${String(n).padStart(9, '0')}`;
export async function login(request: APIRequestContext, name = 'owner') {
  const response = await request.post('/api/auth/login', { data: { email: `${name}.test@example.com`, password } });
  expect(response.status()).toBe(200);
  const body = await response.json();
  return { Authorization: `Bearer ${body.token}` };
}
export async function browserLogin(page: Page, name = 'owner') {
  await page.goto('/login');
  await page.getByLabel('Email').fill(`${name}.test@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('heading', { name: /Let’s make progress/ })).toBeVisible();
}
export async function project(request: APIRequestContext, name = 'API sandbox') {
  const headers = await login(request);
  const response = await request.post('/api/boards', { headers, data: { name } });
  expect(response.status()).toBe(201);
  return { headers, board: await response.json() };
}
