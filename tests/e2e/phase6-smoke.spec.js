import { test, expect } from '@playwright/test';
import { AI_TOOLS } from '../../src/config/aiTools.js';

test('All 20 AI Studio routes & /settings/api-keys load cleanly with zero console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));

  await page.goto('/settings/api-keys');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('API Key Settings');
  await expect(page.getByRole('button', { name: /This session only/i })).toBeVisible();

  await page.goto('/ai-tools');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AI Studio');

  // Shared canonical redirect check for Creator Studio -> AI Studio hashtag-generator
  await page.goto('/creator-tools/hashtag-generator');
  await expect(page).toHaveURL(/\/ai-tools\/hashtag-generator$/);

  for (const tool of AI_TOOLS) {
    await page.goto(`/ai-tools/${tool.slug}`);
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(tool.name);
  }

  expect(errors).toEqual([]);
});

test('No-key notice, Resume Builder (no key), Audio tools, and responsive/theme checks', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  // 1. Without a key, AI text tool shows Settings link & fires zero provider requests
  let aiCalled = false;
  await page.route(/generativelanguage\.googleapis\.com|api\.openai\.com/, (route) => {
    aiCalled = true;
    route.abort();
  });
  await page.goto('/ai-tools/text-humanizer');
  await expect(page.getByRole('link', { name: /Open API Key Settings/i })).toBeVisible();
  await page.getByPlaceholder(/Paste content/i).fill('Sample sentence.');
  await page.getByRole('button', { name: /^Generate$/i }).click();
  await expect(page.getByRole('alert')).toContainText(/No API key configured/i);
  expect(aiCalled).toBe(false);

  // 2. Resume Builder works 100% without a key
  await page.goto('/ai-tools/resume-builder');
  await page.getByPlaceholder('Full name').fill('Aarav Mehta');
  await expect(page.getByRole('heading', { name: 'Aarav Mehta' })).toBeVisible();

  // 3. TTS shows Kokoro WAV mode + Browser playback mode honestly
  await page.goto('/ai-tools/text-to-speech');
  await expect(page.getByRole('button', { name: /Kokoro-82M/i })).toBeVisible();
  await page.getByRole('button', { name: /Browser Voices/i }).click();
  await expect(page.getByText(/Playback only/i).first()).toBeVisible();

  // 4. Responsive overflow at 360/768/1440px + dark mode
  await page.goto('/settings/api-keys');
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
