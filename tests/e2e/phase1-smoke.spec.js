import { test, expect } from '@playwright/test';
import zlib from 'node:zlib';
import { STUDIOS } from '../../src/config/studios.js';
import { TOOLS, getCanonicalToolUrl } from '../../src/config/tools.js';

function createTestPngBuffer(W = 200, H = 200) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = -1;
    for (let i = 0; i < buf.length; i++) c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
    return (c ^ -1) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    const row = y * (1 + W * 4);
    raw[row] = 0;
    for (let x = 0; x < W; x++) {
      const p = row + 1 + x * 4;
      if (x >= 24 && x < W - 24 && y >= 24 && y < H - 24) {
        raw[p] = x > W / 2 ? 201 : 11;
        raw[p + 1] = y > H / 2 ? 162 : 31;
        raw[p + 2] = x > W / 2 ? 75 : 58;
        raw[p + 3] = 255;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const PNG_FILE = {
  name: 'sample.png',
  mimeType: 'image/png',
  buffer: createTestPngBuffer(),
};

const SVG_FILE = {
  name: 'sample.svg',
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#0B1F3A"/>
      <circle cx="120" cy="80" r="50" fill="#C9A24B"/>
      <image href="https://evil.example/tracker.png" width="10" height="10"/>
      <script>window.__xss = true;</script>
    </svg>`
  ),
};

const CORRUPT_PNG = {
  name: 'corrupt.png',
  mimeType: 'image/png',
  buffer: Buffer.from('NOT_A_REAL_PNG'),
};

test('Home page renders WESTMERE TOOLS, 8 studios, zero overflow at 360/768/1440px', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await expect(page).toHaveTitle(/WESTMERE TOOLS/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Powerful tools. Simplified workflows.');

  for (const studio of STUDIOS) {
    await expect(page.locator('#studios').getByText(studio.name, { exact: true })).toBeVisible();
  }

  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow, `Horizontal overflow at ${width}px`).toBe(false);
  }

  // Test theme toggle & Ctrl+K search
  await page.getByRole('button', { name: /switch to (dark|light) theme/i }).click();
  await page.keyboard.press('Control+k');
  const cmdInput = page.getByPlaceholder(/search tools or studios/i);
  await expect(cmdInput).toBeVisible();
  await cmdInput.fill('heic');
  await expect(page.getByRole('option', { name: /heic to jpg/i })).toBeVisible();
  await page.keyboard.press('Escape');

  expect(errors).toEqual([]);
});

test('Legacy redirects and shared canonical URLs resolve cleanly', async ({ page }) => {
  await page.goto('/tools');
  await expect(page).toHaveURL(/\/image-tools$/);

  await page.goto('/tools/image-compressor');
  await expect(page).toHaveURL(/\/image-tools\/image-compressor$/);

  await page.goto('/pdf-tools/jpg-to-pdf');
  await expect(page).toHaveURL(/\/image-tools\/jpg-to-pdf$/);

  await page.goto('/creator-tools/social-media-resizer');
  await expect(page).toHaveURL(/\/image-tools\/social-media-resizer$/);
});

test('All 8 studios and all 20 Image Studio tool routes load with zero console errors', async ({ page }) => {
  test.setTimeout(150000);
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));

  for (const studio of STUDIOS) {
    await page.goto(studio.route);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(studio.name);
  }

  for (const tool of TOOLS) {
    await page.goto(getCanonicalToolUrl(tool));
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(tool.name);
  }

  expect(errors).toEqual([]);
});

test('Image Studio regression suite processes real samples cleanly', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  // 1. Image Compressor (PNG -> WebP)
  await page.goto('/image-tools/image-compressor');
  await page.locator('input[type="file"]').setInputFiles(PNG_FILE);
  await page.locator('#opt-format').selectOption('webp');
  await page.getByRole('button', { name: /process image/i }).click();
  await expect(page.getByText('Ready to download')).toBeVisible({ timeout: 20000 });
  await expect(page.getByText('200 × 200px')).toBeVisible();

  // 2. Corrupt file error handling
  await page.getByRole('button', { name: /start over/i }).click();
  await page.locator('input[type="file"]').setInputFiles(CORRUPT_PNG);
  await expect(page.getByRole('alert')).toContainText(/could not decode/i);

  // 3. Image Resizer (50% -> 100x100)
  await page.goto('/image-tools/image-resizer');
  await page.locator('input[type="file"]').setInputFiles(PNG_FILE);
  await page.getByRole('button', { name: 'Percentage' }).click();
  await page.getByRole('button', { name: /process image/i }).click();
  await expect(page.getByText('Ready to download')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('100 × 100px')).toBeVisible();

  // 4. SVG to PNG (sanitizes & blocks external ref, no XSS)
  await page.goto('/image-tools/svg-to-png');
  await page.locator('input[type="file"]').setInputFiles(SVG_FILE);
  await page.getByRole('button', { name: /process image/i }).click();
  await expect(page.getByText('Ready to download')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/blocked 1 external reference/i)).toBeVisible();
  expect(await page.evaluate(() => Boolean(window.__xss))).toBe(false);

  // 5. PNG to SVG
  await page.goto('/image-tools/png-to-svg');
  await page.locator('input[type="file"]').setInputFiles(PNG_FILE);
  await page.getByRole('button', { name: /process image/i }).click();
  await expect(page.getByText('Ready to download')).toBeVisible({ timeout: 15000 });

  // 6. JPG to PDF
  await page.goto('/image-tools/jpg-to-pdf');
  await page.locator('input[type="file"]').setInputFiles(PNG_FILE);
  await page.getByRole('button', { name: /create pdf/i }).click();
  await expect(page.getByText('Ready to download')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('1 page', { exact: true })).toBeVisible();

  // 7. Image Cropper
  await page.goto('/image-tools/image-cropper');
  await page.locator('input[type="file"]').setInputFiles(PNG_FILE);
  await page.getByRole('button', { name: /crop image/i }).click();
  await expect(page.getByText('Ready to download')).toBeVisible({ timeout: 15000 });

  // 8. Image Rotator
  await page.goto('/image-tools/image-rotator');
  await page.locator('input[type="file"]').setInputFiles(PNG_FILE);
  await page.getByRole('button', { name: '+90°' }).click();
  await page.getByRole('button', { name: /apply rotation/i }).click();
  await expect(page.getByText('Ready to download')).toBeVisible({ timeout: 15000 });

  // 9. Watermark Remover permission gate
  await page.goto('/image-tools/watermark-remover');
  await page.locator('input[type="file"]').setInputFiles(PNG_FILE);
  const removeBtn = page.getByRole('button', { name: /remove mark/i });
  await expect(removeBtn).toBeDisabled();
  await page.getByText(/i own this image or have permission to edit it/i).click();
  await expect(removeBtn).toBeEnabled();

  // 10. Save favourite & confirm it persists on Home
  await page.getByRole('button', { name: /add .* to favourites/i }).click();
  await page.goto('/');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});
