import { test, expect } from '@playwright/test';
import { SEO_TOOLS } from '../../src/config/seoTools.js';

test('All SEO Studio routes load cleanly with canonical redirects and zero console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));

  await page.goto('/seo-tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('SEO Studio');

  // Shared canonical URL redirects to Text Studio
  await page.goto('/seo-tools/slug-generator');
  await expect(page).toHaveURL(/\/text-tools\/slug-generator$/);
  await page.goto('/seo-tools/keyword-density-checker');
  await expect(page).toHaveURL(/\/text-tools\/keyword-density-checker$/);

  for (const tool of SEO_TOOLS) {
    await page.goto(`/seo-tools/${tool.slug}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(tool.name);
  }

  expect(errors).toEqual([]);
});

test('SEO Studio core flows, local private IP check, Needs backend badges, and responsive checks', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  // 1. UTM exact output + Bulk CSV toggle
  await page.goto('/seo-tools/utm-builder');
  await expect(
    page.getByText('https://example.com/?a=1&utm_source=google&utm_medium=cpc&utm_campaign=sale#x')
  ).toBeVisible();
  await page.getByRole('button', { name: 'Bulk CSV' }).click();
  await expect(page.getByText(/Bulk Output/i)).toBeVisible();

  // 2. Robots.txt path tester
  await page.goto('/seo-tools/robots-txt-generator');
  await expect(page.getByText(/Blocked — Disallow: \/admin\//i)).toBeVisible();
  await page.getByPlaceholder('/path/to/test').fill('/about');
  await expect(page.getByText(/Allowed/i).first()).toBeVisible();

  // 3. Sitemap escapes & as &amp;
  await page.goto('/seo-tools/sitemap-generator');
  await expect(page.locator('pre')).toContainText('&amp;');

  // 4. IP Lookup detects private IP locally without hitting ipwho.is
  let ipRequestFired = false;
  await page.route('https://ipwho.is/**', (route) => {
    ipRequestFired = true;
    route.abort();
  });
  await page.goto('/seo-tools/ip-lookup');
  await page.getByPlaceholder(/Leave blank for your IP/i).fill('192.168.1.1');
  await page.getByRole('button', { name: /Lookup IP/i }).click();
  await expect(page.getByText(/detected locally without any network request/i)).toBeVisible();
  expect(ipRequestFired).toBe(false);

  // 5. Needs backend tools show badge & disabled action
  for (const slug of ['redirect-checker', 'website-status-checker', 'website-screenshot']) {
    await page.goto(`/seo-tools/${slug}`);
    await expect(page.getByText('Needs backend', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^action disabled/i })).toBeDisabled();
  }

  // 6. Responsive overflow check at 360/768/1440px + dark mode
  await page.goto('/seo-tools/seo-audit');
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow, `Overflow at ${width}px`).toBe(false);
  }
  await page.getByRole('button', { name: /switch to (dark|light) theme/i }).click();

  expect(errors).toEqual([]);
});
