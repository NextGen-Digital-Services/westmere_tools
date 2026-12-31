import { test, expect } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { PDF_TOOLS } from '../../src/config/pdfTools.js';

async function makePdfBuffer(pageCount = 4) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pageCount; i++) {
    const pg = doc.addPage([595, 842]);
    pg.drawText(`Page ${i}`, { x: 40, y: 780, size: 18, font });
  }
  doc.setTitle('Sample Title');
  doc.setAuthor('Sample Author');
  return Buffer.from(await doc.save());
}

test('All 18 PDF Studio routes load cleanly with zero console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));

  await page.goto('/pdf-tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('PDF Studio');

  // Shared canonical route redirect check
  await page.goto('/pdf-tools/jpg-to-pdf');
  await expect(page).toHaveURL(/\/image-tools\/jpg-to-pdf$/);

  for (const tool of PDF_TOOLS) {
    await page.goto(`/pdf-tools/${tool.slug}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(tool.name);
  }

  expect(errors).toEqual([]);
});

test('PDF Studio workflows: Merge, Split, Metadata, corrupt/legacy rejection, and responsive checks', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  const pdfBuf3 = await makePdfBuffer(3);
  const pdfBuf4 = await makePdfBuffer(4);

  // 1. Merge 3 + 4 = 7 pages
  await page.goto('/pdf-tools/merge-pdf');
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'a.pdf', mimeType: 'application/pdf', buffer: pdfBuf3 },
    { name: 'b.pdf', mimeType: 'application/pdf', buffer: pdfBuf4 },
  ]);
  await page.getByRole('button', { name: /merge pdfs/i }).click();
  await expect(page.getByText(/7 pages/i)).toBeVisible({ timeout: 20000 });

  // 2. Corrupt PDF rejected by magic signature
  await page.goto('/pdf-tools/rotate-pdf');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'fake.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('NOT_A_PDF'),
  });
  await expect(page.getByRole('alert')).toContainText(/missing %PDF- signature/i);

  // 3. Metadata Remover shows before & verifies removal
  await page.goto('/pdf-tools/metadata-remover');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'meta.pdf',
    mimeType: 'application/pdf',
    buffer: pdfBuf3,
  });
  await expect(page.getByText('Sample Title')).toBeVisible();
  await page.getByRole('button', { name: /apply pdf metadata remover/i }).click();
  await expect(page.getByText(/verified below/i)).toBeVisible({ timeout: 15000 });

  // 4. Word to PDF rejects legacy binary .doc honestly
  await page.goto('/pdf-tools/word-to-pdf');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'old.doc',
    mimeType: 'application/msword',
    buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  });
  await expect(page.getByRole('alert')).toContainText(/legacy binary \.doc/i);

  // 5. Responsive overflow check at 360/768/1440px + dark mode
  await page.goto('/pdf-tools/split-pdf');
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
