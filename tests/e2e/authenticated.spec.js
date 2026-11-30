import { test, expect } from '@playwright/test';

/**
 * Authenticated E2E Flow (Staging / Test Account)
 *
 * Covers: Login -> Dashboard -> Book Shipment UI -> Wallet -> Return Orders -> Admin 2FA Gate
 *
 * Set these env vars to run against staging:
 *   E2E_USER_EMAIL=...
 *   E2E_USER_PASSWORD=...
 *   E2E_ADMIN_EMAIL=...        (optional, for Admin 2FA check)
 *   E2E_ADMIN_PASSWORD=...
 *   E2E_ADMIN_PATH=/sk-ops-console-9x
 */
const USER_EMAIL = process.env.E2E_USER_EMAIL;
const USER_PASSWORD = process.env.E2E_USER_PASSWORD;
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;
const ADMIN_PATH = process.env.E2E_ADMIN_PATH || '/sk-ops-console-9x';

test.describe('Authenticated User & Admin Flows (Staging)', () => {
  test('Seller flow: Login -> Book Shipment modal -> Wallet -> Return Orders', async ({ page }) => {
    test.skip(!USER_EMAIL || !USER_PASSWORD, 'Set E2E_USER_EMAIL and E2E_USER_PASSWORD to run authenticated E2E');

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('sk_cookie_consent_v1', JSON.stringify({ mode: 'accepted_all', essential: true, analytics: true }));
    });

    // 1. Login
    await page.goto('/login');
    await page.locator('input[type="email"], input[placeholder*="email" i]').first().fill(USER_EMAIL);
    await page.locator('input[type="password"]').first().fill(USER_PASSWORD);
    await page.getByRole('button', { name: /^Sign In$/i }).first().click();

    await expect(page).toHaveURL(/dashboard|shipments/i, { timeout: 15000 });

    // 2. Book Shipment view
    await page.goto('/create-shipment');
    await expect(page.getByText(/Book|Create Shipment|Receiver/i).first()).toBeVisible({ timeout: 10000 });

    // 3. Wallet view
    await page.goto('/wallet');
    await expect(page.getByText(/Wallet|Balance|Top Up|Recharge/i).first()).toBeVisible({ timeout: 10000 });

    // 4. Return Orders view
    await page.goto('/return-orders');
    await expect(page.getByText(/Return/i).first()).toBeVisible({ timeout: 10000 });

    expect(pageErrors).toEqual([]);
  });

  test('Admin flow: Custom admin path shows 2FA Authenticator Gate after login', async ({ page }) => {
    test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run admin E2E');

    await page.addInitScript(() => {
      localStorage.setItem('sk_cookie_consent_v1', JSON.stringify({ mode: 'accepted_all', essential: true, analytics: true }));
    });

    await page.goto('/login');
    await page.locator('input[type="email"], input[placeholder*="email" i]').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /^Sign In$/i }).first().click();

    await expect(page).toHaveURL(/dashboard|shipments/i, { timeout: 15000 });

    await page.goto(ADMIN_PATH);
    await expect(page.getByText(/Admin Authenticator|2FA|6-digit/i).first()).toBeVisible({ timeout: 10000 });
  });
});
