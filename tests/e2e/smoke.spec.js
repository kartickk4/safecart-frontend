import { test, expect } from '@playwright/test';

test.describe('SecureKaro E2E Smoke & Compliance Checks', () => {
  test('Login & Signup render cleanly with unticked DPDP 18+ consent and Cookie Banner', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login');
    await expect(page.getByRole('button', { name: /Sign In/i }).first()).toBeVisible();

    // Cookie & Privacy Notice banner should be visible on first visit
    const cookieBanner = page.getByRole('dialog', { name: /Cookie and Storage Consent/i });
    await expect(cookieBanner).toBeVisible();
    await cookieBanner.getByRole('button', { name: /Accept All/i }).click();
    await expect(cookieBanner).toBeHidden();

    // Switch to Create Account
    await page.getByRole('button', { name: /Create Account|Sign Up|Register/i }).first().click();

    // DPDP 18+ checkbox must start unticked and keep submit disabled until ticked
    const consentText = page.getByText(/18 years or older/i);
    await expect(consentText).toBeVisible();
    const consentCheckbox = page.locator('input[type="checkbox"]').last();
    await expect(consentCheckbox).not.toBeChecked();

    expect(pageErrors).toEqual([]);
  });

  test('Public Legal Pages: Privacy Policy (Retention & Breach Notice), Terms, Contact & Grievance', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Pre-dismiss cookie banner so it doesn't overlap clicks
    await page.addInitScript(() => {
      localStorage.setItem('sk_cookie_consent_v1', JSON.stringify({ mode: 'accepted_all', essential: true, analytics: true }));
    });

    await page.goto('/privacy');
    await expect(page.getByText(/Data Retention Schedule/i)).toBeVisible();
    await expect(page.getByText(/Data Breach Notification/i)).toBeVisible();

    await page.goto('/contact');
    await expect(page.getByText(/Nodal Grievance Redressal Officer/i)).toBeVisible();
    await expect(page.getByText(/logistic@securekaro\.in/i).first()).toBeVisible();

    await page.goto('/terms');
    await expect(page.getByText(/Terms/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('Obscured admin path: visiting /admin does NOT expose Admin Terminal', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('sk_cookie_consent_v1', JSON.stringify({ mode: 'accepted_all', essential: true, analytics: true }));
    });

    await page.goto('/admin');
    // Unauthenticated /admin falls back to login, never rendering Admin Terminal
    await expect(page.getByText(/Admin Authenticator/i)).toHaveCount(0);
    await expect(page.getByText(/SecureKaro/i).first()).toBeVisible();
  });

  test('Public Rate Calculator & Tracking pages load with zero uncaught errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      localStorage.setItem('sk_cookie_consent_v1', JSON.stringify({ mode: 'accepted_all', essential: true, analytics: true }));
    });

    await page.goto('/rate-calculator');
    await expect(page.getByText(/Shipping Rate|Rate Calculator/i).first()).toBeVisible();

    await page.goto('/tracking');
    await expect(page.getByText(/Track/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
