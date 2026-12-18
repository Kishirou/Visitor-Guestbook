import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './helpers';

test.use({ storageState: ADMIN_STATE });

// 1x1 transparent PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

test('admin uploads a logo from the settings page, sees it, and removes it', async ({ page }) => {
  await page.goto('/admin/settings');
  await page.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('.sidebar img, main img').first()).toHaveAttribute('src', /\/api\/public\/logo\?v=\d+/);
  const logo = await page.request.get('/api/public/logo');
  expect(logo.ok()).toBeTruthy();
  expect(logo.headers()['content-type']).toBe('image/png');
  // The logo is its own action: the save bar must not ask to save.
  await expect(page.getByRole('button', { name: /^(Simpan|Save)/ })).toBeDisabled();

  await page.getByRole('button', { name: /^(Hapus|Remove)$/ }).click();
  await expect.poll(async () => (await page.request.get('/api/public/logo')).status()).toBe(404);
});

test('a text file is refused', async ({ page }) => {
  await page.goto('/admin/settings');
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  expect((await page.request.get('/api/public/logo')).status()).toBe(404);
});
