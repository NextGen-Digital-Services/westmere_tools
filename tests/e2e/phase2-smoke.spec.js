import { test, expect } from '@playwright/test';
import { DEVELOPER_TOOLS } from '../../src/config/developerTools.js';
import { TEXT_TOOLS } from '../../src/config/textTools.js';

test('All 38 Developer + Text Studio routes load cleanly with zero console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));

  // Studio hubs + SEO canonical redirects
  await page.goto('/developer-tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Developer Studio');
  await page.goto('/text-tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Text Studio');

  await page.goto('/seo-tools/slug-generator');
  await expect(page).toHaveURL(/\/text-tools\/slug-generator$/);
  await page.goto('/seo-tools/keyword-density-checker');
  await expect(page).toHaveURL(/\/text-tools\/keyword-density-checker$/);

  for (const tool of [...DEVELOPER_TOOLS, ...TEXT_TOOLS]) {
    await page.goto(`/${tool.studio}/${tool.slug}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(tool.name);
  }

  expect(errors).toEqual([]);
});

test('Phase 2 key workflows & responsive/theme checks (360/768/1440px)', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  // Hash Generator exact SHA-256 check
  await page.goto('/developer-tools/hash-generator');
  await page.getByRole('button', { name: /load sample/i }).click();
  await expect(page.getByText('900150983cd24fb0d6963f7d28e17f72')).toBeVisible();
  await expect(page.getByText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')).toBeVisible();
  await expect(page.getByText('Unsafe for security').first()).toBeVisible();

  // JWT Decoder shows "Signature not verified"
  await page.goto('/developer-tools/jwt-decoder');
  await page.getByRole('button', { name: /load sample/i }).click();
  await expect(page.getByText(/signature not verified/i)).toBeVisible();

  // Unix Timestamp 0 -> 1970-01-01T00:00:00Z
  await page.goto('/developer-tools/unix-timestamp');
  await expect(page.locator('.stats-strip').getByText('1970-01-01T00:00:00Z')).toBeVisible();

  // Color Converter #C9A24B
  await page.goto('/developer-tools/color-converter');
  await expect(page.getByText('rgb(201, 162, 75)')).toBeVisible();
  await expect(page.getByText('hsl(41, 54%, 54%)')).toBeVisible();

  // Word Counter exact check
  await page.goto('/text-tools/word-counter');
  await page.locator('textarea').fill('Hello world. How are you?');
  await expect(page.locator('.stats-strip')).toContainText('5');
  await expect(page.locator('.stats-strip')).toContainText('25');

  // Slug Generator exact check
  await page.goto('/text-tools/slug-generator');
  await page.locator('textarea').first().fill('Hello World!');
  await expect(page.locator('textarea').nth(1)).toHaveValue('hello-world');

  // Responsive & dark/light check on Developer Studio
  await page.goto('/developer-tools/json-formatter');
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow, `Overflow at ${width}px`).toBe(false);
  }
  await page.getByRole('button', { name: /switch to (dark|light) theme/i }).click();
  await page.getByRole('button', { name: /load sample/i }).click();
  await page.getByRole('button', { name: 'Tree View' }).click();
  await expect(page.getByText('WESTMERE TOOLS', { exact: false }).first()).toBeVisible();

  expect(errors).toEqual([]);
});
