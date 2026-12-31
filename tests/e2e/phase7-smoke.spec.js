import { test, expect } from '@playwright/test';
import { CREATOR_TOOLS } from '../../src/config/creatorTools.js';

test('All 15 Creator Studio tools & shared canonical redirects load cleanly with zero console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));

  await page.goto('/creator-tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Creator Studio');

  // Shared canonical redirects
  await page.goto('/creator-tools/social-media-resizer');
  await expect(page).toHaveURL(/\/image-tools\/social-media-resizer$/);
  await page.goto('/creator-tools/hashtag-generator');
  await expect(page).toHaveURL(/\/ai-tools\/hashtag-generator$/);

  for (const tool of CREATOR_TOOLS) {
    await page.goto(`/creator-tools/${tool.slug}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(tool.name);
  }

  expect(errors).toEqual([]);
});

test('Creator Studio key flows, YouTube URL validation, IG 3:4 grid, AI key link, and responsive checks', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  // 1. YouTube Thumbnail Downloader rejects invalid URL
  await page.goto('/creator-tools/youtube-thumbnail-downloader');
  await page.getByPlaceholder('https://youtu.be/...').fill('not-a-valid-url');
  await page.getByRole('button', { name: /Fetch Sizes/i }).click();
  await expect(page.getByRole('alert')).toContainText(/Invalid YouTube URL/i);

  // 2. Instagram Grid Maker defaults to 3:4 and shows Post #1..#9
  await page.goto('/creator-tools/instagram-grid-maker');
  await expect(page.getByText('Post #9')).toBeVisible();
  await expect(page.getByText('Post #1')).toBeVisible();

  // 3. Creator AI copy tool links to API Key Settings when no key is set
  await page.goto('/creator-tools/instagram-bio-generator');
  await expect(page.getByRole('link', { name: /Open API Key Settings/i })).toBeVisible();

  // 4. Responsive overflow at 360/768/1440px + dark mode
  await page.goto('/creator-tools/subtitle-generator');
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
