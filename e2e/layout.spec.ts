import { test } from '@playwright/test';
import { ADMIN_STATE, createInvitation, expectNoHorizontalScroll } from './helpers';

// The narrowest phones in use are about 360px wide: nothing may scroll sideways.
test.use({ viewport: { width: 360, height: 760 } });

test('visitor pages fit a 360px phone', async ({ page }) => {
  const { code } = await createInvitation('Layout Check');
  for (const url of ['/', `/i/${code}`, '/staff/login']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await expectNoHorizontalScroll(page);
  }
});

test.describe(() => {
  test.use({ storageState: ADMIN_STATE });
  test('staff pages fit a 360px phone', async ({ page }) => {
  for (const url of ['/admin', '/admin/visits', '/admin/invitations', '/admin/users', '/admin/settings', '/staff/scan', '/staff/walk-in', '/staff/today']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await expectNoHorizontalScroll(page);
  }
});
});
