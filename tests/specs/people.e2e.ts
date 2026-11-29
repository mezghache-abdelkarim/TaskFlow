import { test, expect } from '@playwright/test';
import { browserLogin, id } from './helpers';
test.beforeEach(async ({ page }) => { await page.clock.install({ time:new Date('2026-06-15T12:00:00Z') }); });

test('global admin creates a user and user completes first-login password setup',async ({ page, browser }) => {
  await browserLogin(page,'global'); await page.getByRole('link',{ name:'People',exact:true }).click();
  await page.getByRole('button',{ name:'Create user',exact:true }).click();
  const form=page.getByRole('dialog',{ name:'Create user account' });
  await form.getByLabel('Full name').fill('Browser New Person'); await form.getByLabel('Email address').fill('browser-new-person@example.com');
  await form.getByLabel('Fixture Project',{ exact:true }).check(); await form.getByRole('button',{ name:'Create account',exact:true }).click();
  const credentials=page.getByRole('dialog',{ name:'Share temporary access' }); await expect(credentials).toBeVisible();
  const temporaryPassword=(await credentials.getByTestId('temporary-password').innerText()).trim();
  const context=await browser.newContext(); const newcomer=await context.newPage();
  await newcomer.goto('http://frontend/login'); await newcomer.getByLabel('Email',{ exact:true }).fill('browser-new-person@example.com'); await newcomer.getByLabel('Password',{ exact:true }).fill(temporaryPassword);
  await newcomer.getByRole('button',{ name:/sign in/i }).click(); await expect(newcomer.getByRole('heading',{ name:'Choose your password' })).toBeVisible();
  await newcomer.getByLabel('New password',{ exact:true }).fill('BrowserNewPassword123!'); await newcomer.getByLabel('Confirm new password').fill('BrowserNewPassword123!');
  await newcomer.getByRole('button',{ name:'Set password and continue' }).click(); await expect(newcomer.getByRole('heading',{ name:/Let’s make progress/ })).toBeVisible();
  await expect(newcomer.getByRole('link',{ name:'People',exact:true })).toHaveCount(0);
  await context.close(); await credentials.getByRole('button',{ name:'Done',exact:true }).click();
  await page.getByLabel('Search people').fill('Browser New Person'); await page.getByRole('link',{ name:/Browser New Person/ }).click();
  await expect(page.getByRole('heading',{ name:'Browser New Person',exact:true })).toBeVisible();
  await page.getByRole('button',{ name:'Edit account',exact:true }).click();
  const edit=page.getByRole('dialog',{ name:'Edit user account' }); await edit.getByLabel('Full name').fill('Browser Edited Person'); await edit.getByRole('button',{ name:'Save changes',exact:true }).click();
  await expect(page.getByRole('heading',{ name:'Browser Edited Person',exact:true })).toBeVisible();
});

test('project owner sees scoped profiles but cannot edit global identity',async ({ page }) => {
  await browserLogin(page); await page.getByRole('link',{ name:'People',exact:true }).click();
  await page.getByLabel('Search people').fill('Outsider'); await expect(page.getByText('No people match these filters.')).toBeVisible();
  await page.getByLabel('Search people').fill('Member'); await page.getByRole('link',{ name:'View profile for Member',exact:true }).click();
  await expect(page.getByRole('heading',{ name:'Member',exact:true })).toBeVisible(); await expect(page.getByRole('button',{ name:'Edit account',exact:true })).toHaveCount(0);
  await expect(page.getByRole('button',{ name:'Deactivate user',exact:true })).toHaveCount(0);
  await expect(page.getByText('Private Project',{ exact:true })).toHaveCount(0);
});

test('transfer review gates deactivation and restoration does not restore project access',async ({ page,request }) => {
  const globalLogin=await (await request.post('/api/auth/login',{ data:{ email:'global.test@example.com',password:'TaskFlowDemo123!' } })).json();
  const headers={ Authorization:`Bearer ${globalLogin.token}` };
  const person=await (await request.post('/api/users',{ headers,data:{ name:'Browser Departing Person',email:'browser-departing@example.com',memberships:[{ boardId:id(2,0),role:'member' }] } })).json();
  const ownerLogin=await (await request.post('/api/auth/login',{ data:{ email:'owner.test@example.com',password:'TaskFlowDemo123!' } })).json(); const owner={ Authorization:`Bearer ${ownerLogin.token}` };
  const card=await (await request.post(`/api/columns/${id(4,3)}/cards`,{ headers:owner,data:{ title:'Browser completed transfer' } })).json(); await request.post(`/api/cards/${card.id}/assignees`,{ headers:owner,data:{ userId:person.user.id } });
  await browserLogin(page,'global'); await page.goto(`/people/${person.user.id}`); await page.getByRole('button',{ name:'Deactivate user',exact:true }).click();
  const dialog=page.getByRole('dialog',{ name:'Transfer work and deactivate user' });
  await expect(dialog.getByRole('button',{ name:'Transfer and deactivate',exact:true })).toBeDisabled();
  await expect(dialog.getByLabel('Replacement for Browser completed transfer',{ exact:true })).toBeVisible();
  await dialog.getByLabel('Default replacement for Fixture Project',{ exact:true }).selectOption(id(1,2));
  await dialog.getByRole('checkbox').check(); await dialog.getByRole('button',{ name:'Transfer and deactivate',exact:true }).click();
  await expect(page.getByText('Inactive',{ exact:true })).toBeVisible();
  page.once('dialog',dialog => dialog.accept()); await page.getByRole('button',{ name:'Restore account',exact:true }).click();
  const credentials=page.getByRole('dialog',{ name:'Share temporary access' }); await expect(credentials).toBeVisible(); await credentials.getByRole('button',{ name:'Done',exact:true }).click();
  await expect(page.getByText('Membership inactive',{ exact:false })).toBeVisible(); await expect(page.getByText('No assigned tickets match these filters.')).toBeVisible();
  expect((await request.delete(`/api/cards/${card.id}`,{ headers:owner })).status()).toBe(204);
});

test('people directory supports mobile layouts and role-restricted routes',async ({ page }) => {
  await page.setViewportSize({ width:390,height:844 }); await browserLogin(page,'global'); await page.goto('/people');
  await expect(page.getByRole('heading',{ name:'People',exact:true })).toBeVisible();
  await expect(page.getByLabel('Search people')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.goto(`/boards/${id(2,0)}`); await expect(page.getByRole('alert')).toContainText('Not a member of this board');
});
