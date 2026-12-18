import { test, expect } from '@playwright/test';
import { unique } from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

test('a visitor checks in on their phone, is welcomed back, and can say "Not you"', async ({ page }) => {
  const name = unique('Rahmat Visitor');
  await page.goto('/');
  await page.fill('#visitor-name', name);
  await page.fill('#visitor-company', 'PT Uji Coba');
  await page.fill('#visitor-phone', `0812${Math.floor(10000000 + Math.random() * 89999999)}`);
  await page.click('#visitor-host');
  await page.keyboard.type('Hendra');
  await page.getByRole('option', { name: /Hendra Wijaya/ }).click();
  await page.getByRole('radio', { name: 'Meeting' }).click();
  await page.getByRole('button', { name: 'Check in sekarang' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Terima kasih');
  await expect(page.getByText('Hendra Wijaya').first()).toBeVisible();

  // The phone is remembered: opening the page again logs the visit without the form.
  await page.reload();
  await expect(page.getByText('Sudah check-in', { exact: false }).first()).toBeVisible();
  await expect(page.getByText(name)).toBeVisible();

  await page.getByRole('button', { name: 'Bukan Anda?' }).click();
  await expect(page.locator('#visitor-name')).toBeVisible();
  await expect(page.locator('#visitor-name')).toHaveValue('');
});

test('the form asks for missing fields instead of sending', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Check in sekarang' }).click();
  await expect(page.getByText('Wajib diisi').first()).toBeVisible();
});

test('"Other" lets a visitor type any host name', async ({ page }) => {
  await page.goto('/');
  await page.click('#visitor-host');
  await page.keyboard.type('Bu Ratna Keuangan');
  await page.getByRole('option', { name: /Lainnya: Bu Ratna Keuangan/ }).click();
  await expect(page.locator('#visitor-host')).toHaveValue('Bu Ratna Keuangan');
});
