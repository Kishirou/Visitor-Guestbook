import { test, expect } from '@playwright/test';
import { ADMIN_PASSWORD, ADMIN_STATE, ADMIN_USER, OPERATOR_STATE, createInvitation, unique } from './helpers';

test('staff login: a wrong password shows an error, the right one opens the dashboard', async ({ page }) => {
  await page.goto('/staff/login');
  await page.fill('#login-username', ADMIN_USER);
  await page.fill('#login-password', 'definitely-wrong');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByText('Nama pengguna atau kata sandi salah.')).toBeVisible();

  await page.fill('#login-password', ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Dasbor' })).toBeVisible();
});

test.describe('as operator', () => {
test.use({ storageState: OPERATOR_STATE });

test('an operator scans an invitation; a second scan the same day is refused', async ({ page }) => {
  const name = unique('Tamu Undangan');
  const { code } = await createInvitation(name);
  await page.goto('/staff/scan');

  await page.fill('#scanner-code-input', `http://example.test/i/${code}`);
  await page.keyboard.press('Enter');
  const result = page.getByRole('main').getByRole('status');
  await expect(result).toContainText('Berhasil check-in');
  await expect(result).toContainText(name);

  await page.fill('#scanner-code-input', code);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('sudah check-in hari ini');

  await page.fill('#scanner-code-input', 'not-a-real-code');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('tidak ditemukan');
});

test('an operator logs a walk-in guest, who then shows on Today', async ({ page }) => {
  const name = unique('Pak Walkin');
  await page.goto('/staff/walk-in');
  await page.fill('#walkin-name', name);
  await page.fill('#walkin-company', 'CV Tanpa HP');
  await page.click('#walkin-host');
  await page.keyboard.type('Hendra');
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: 'Meeting' }).click();
  await page.getByRole('button', { name: 'Simpan check-in' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText(name);

  // Found again by search as a returning guest.
  await page.fill('#walkin-search-input', name.slice(0, 8));
  await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible();

  await page.goto('/staff/today');
  await expect(page.getByRole('cell', { name: new RegExp(name) })).toBeVisible();
});

test('operators cannot open admin pages', async ({ page }) => {
  await page.goto('/admin/settings');
  await expect(page).toHaveURL(/\/staff\/scan$/);
});
});

test.describe('as admin', () => {
test.use({ storageState: ADMIN_STATE });

test('admin searches the visit log and downloads it as Excel', async ({ page }) => {
  const name = unique('Log Search');
  await page.request.post('/api/staff/visits', {
    data: { name, company: 'PT Log', host: 'Hendra Wijaya', hostIsOther: false, purpose: 'Meeting', peopleCount: 2 },
    headers: { 'X-Requested-With': 'guestbook' },
  });
  await page.goto('/admin/visits');
  await page.fill('#visits-search', name);
  await expect(page.getByRole('cell', { name: new RegExp(name) })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);

  const xlsx = await page.request.get(`/api/admin/visits/export.xlsx?q=${encodeURIComponent(name)}`);
  expect(xlsx.ok()).toBeTruthy();
  expect(xlsx.headers()['content-type']).toContain('spreadsheetml');
});
});
