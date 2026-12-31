import { test, expect } from '@playwright/test';
import { BUSINESS_TOOLS } from '../../src/config/businessTools.js';

test('All 17 Business Studio routes load cleanly with zero console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));

  await page.goto('/business-tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Business Studio');

  for (const tool of BUSINESS_TOOLS) {
    await page.goto(`/business-tools/${tool.slug}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(tool.name);
  }

  // Filter out potential offline/external network error strictly from open.er-api.com if unreachable in CI
  const realErrors = errors.filter((e) => !e.includes('open.er-api.com'));
  expect(realErrors).toEqual([]);
});

test('Business Studio exact workflows, Invoice/Quotation/PO PDF generation, and responsive/theme checks', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('open.er-api.com')) {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => errors.push(err.message));

  // 1. GST Calculator exact check
  await page.goto('/business-tools/gst-calculator');
  await expect(page.locator('.stats-strip')).toContainText('₹180.00');
  await expect(page.locator('.stats-strip')).toContainText('₹1,180.00');

  // 2. Profit Margin exact check
  await page.goto('/business-tools/profit-margin-calculator');
  await expect(page.locator('.stats-strip')).toContainText('20%');
  await expect(page.locator('.stats-strip')).toContainText('25%');

  // 3. Loan EMI exact check
  await page.goto('/business-tools/loan-emi-calculator');
  await expect(page.locator('.stats-strip')).toContainText('₹8,884.88');

  // 4. Age Calculator exact check
  await page.goto('/business-tools/age-calculator');
  await expect(page.locator('.stats-strip')).toContainText('26 years, 11 months, 30 days');

  // 5. Barcode Generator EAN-13 check digit
  await page.goto('/business-tools/barcode-generator');
  await expect(page.getByText(/check digit: 1/i)).toBeVisible();

  // 6. Time Zone Converter India 12:00 -> Dubai 10:30
  await page.goto('/business-tools/time-zone-converter');
  await expect(page.getByText('10:30')).toBeVisible();

  // 7. Quotation -> Convert to Invoice & PDF Download test
  await page.goto('/business-tools/quotation-generator');
  const [qtDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByRole('button', { name: /download pdf/i }).click(),
  ]);
  expect(qtDownload.suggestedFilename()).toMatch(/\.pdf$/i);

  await page.getByRole('button', { name: 'Convert to Invoice', exact: true }).click();
  await expect(page).toHaveURL(/\/business-tools\/invoice-generator$/);
  const [invDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByRole('button', { name: /download pdf/i }).click(),
  ]);
  expect(invDownload.suggestedFilename()).toMatch(/\.pdf$/i);
  const invPath = await invDownload.path();
  expect(invPath).toBeTruthy();

  // 8. Purchase Order multi-page PDF check (add 18 items -> 20 rows, repeats thead cleanly)
  await page.goto('/business-tools/purchase-order-generator');
  const addBtn = page.getByRole('button', { name: /add item/i });
  for (let i = 0; i < 18; i++) {
    await addBtn.click();
  }
  const [poDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.getByRole('button', { name: /download pdf/i }).click(),
  ]);
  expect(poDownload.suggestedFilename()).toMatch(/\.pdf$/i);
  // Save page count verification via pdf-lib directly inside Node
  const fs = await import('node:fs');
  const { PDFDocument } = await import('pdf-lib');
  const poBytes = fs.readFileSync(await poDownload.path());
  const poPdf = await PDFDocument.load(poBytes);
  expect(poPdf.getPageCount()).toBeGreaterThanOrEqual(2);

  // 9. Responsive overflow check at 360/768/1440px + dark mode
  await page.goto('/business-tools/expense-calculator');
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
