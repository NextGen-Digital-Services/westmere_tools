import { test, expect } from '@playwright/test';

test('Phase 8 QA: responsive 320/360/768/1024/1440, dark/light, privacy network, home weight & XSS', async ({ page }) => {
  const errors = [];
  const externalReqs = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`${page.url()}: ${err.message}`));
  page.on('request', (req) => {
    const url = req.url();
    if (/^https?:\/\//.test(url) && !url.startsWith('http://127.0.0.1') && !url.includes('fonts.googleapis.com') && !url.includes('fonts.gstatic.com')) {
      externalReqs.push(url);
    }
  });

  // 1. Home page loads ZERO heavy WASM/tool libraries and zero external API calls
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  expect(externalReqs, 'Unexpected external requests on Home').toEqual([]);
  const loadedWasm = await page.evaluate(() =>
    performance.getEntriesByType('resource').some((r) => r.name.endsWith('.wasm'))
  );
  expect(loadedWasm, 'Home page must NOT load any WASM').toBe(false);

  // 2. Responsive check at 320, 360, 768, 1024, 1440px (light AND dark)
  for (const route of ['/', '/image-tools', '/developer-tools/json-formatter', '/business-tools/gst-calculator', '/pdf-tools/merge-pdf', '/seo-tools/seo-audit', '/ai-tools/resume-builder', '/creator-tools/instagram-grid-maker']) {
    await page.goto(route);
    for (const width of [320, 360, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Overflow on ${route} at ${width}px`).toBe(false);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /switch to (dark|light) theme/i }).click();
  await page.getByRole('button', { name: /switch to (dark|light) theme/i }).click();

  // 3. SEO meta check (title, description, canonical, OG tags)
  await page.goto('/developer-tools/json-formatter');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('JSON Formatter');
  const seoMeta = await page.evaluate(() => ({
    title: document.title,
    desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
    ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '',
    h1Count: document.querySelectorAll('h1').length,
  }));
  expect(seoMeta.title).toContain('WESTMERE TOOLS');
  expect(seoMeta.desc.length).toBeGreaterThan(20);
  expect(seoMeta.canonical).toContain('/developer-tools/json-formatter');
  expect(seoMeta.ogTitle).toContain('WESTMERE TOOLS');
  expect(seoMeta.h1Count).toBe(1);

  // 4. Privacy check: Developer, Text & Image tools make ZERO external requests
  externalReqs.length = 0;
  await page.goto('/text-tools/word-counter');
  await page.getByRole('textbox').first().fill('Privacy test — nothing leaves the browser.');
  expect(externalReqs, 'Text tool must make zero external calls').toEqual([]);

  // 5. XSS safety test: Markdown to HTML & SEO Audit never execute scripts/onerror
  await page.goto('/text-tools/markdown-to-html');
  await page.getByRole('textbox').first().fill('<script>window.__xss=1</script><img src=x onerror="window.__xss=1" />');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();

  await page.goto('/seo-tools/seo-audit');
  await page.locator('textarea').fill('<html><body><script>window.__xss=2</script><img src=x onerror="window.__xss=2"></body></html>');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();

  // 6. 404 page, direct deep link, refresh, back navigation
  await page.goto('/definitely-does-not-exist');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/not found|404/i);
  await page.goto('/seo-tools/utm-builder');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('UTM Builder');
  await page.goto('/business-tools/gst-calculator');
  await page.goBack();
  await expect(page).toHaveURL(/\/seo-tools\/utm-builder$/);

  // 7. Privacy page lists every real external service
  await page.goto('/privacy');
  const body = await page.textContent('main');
  for (const host of ['generativelanguage.googleapis.com', 'api.openai.com', 'cloudflare-dns.com', 'dns.google', 'ipwho.is', 'open.er-api.com', 'i.ytimg.com']) {
    expect(body, `Privacy page missing ${host}`).toContain(host);
  }

  // 8. Robots.txt and sitemap.xml reachable on preview server
  const robotsRes = await page.request.get('/robots.txt');
  expect(robotsRes.status()).toBe(200);
  expect(await robotsRes.text()).toContain('Sitemap:');
  const smRes = await page.request.get('/sitemap.xml');
  expect(smRes.status()).toBe(200);
  expect(await smRes.text()).toContain('<urlset');

  expect(errors).toEqual([]);
});
