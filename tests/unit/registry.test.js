import { describe, it, expect } from 'vitest';
import { STUDIOS } from '../../src/config/studios';
import {
  TOOLS,
  getCanonicalToolUrl,
  getToolsForStudio,
  getToolCountForStudio,
  getToolByStudioAndSlug,
  getPopularTools,
  getSuggestedToolsForFile,
} from '../../src/config/tools';
import { mmToPx, PASSPORT_PRESETS } from '../../src/config/passportPresets';

describe('WESTMERE TOOLS studio and tool registry', () => {
  it('defines all 8 studios with unique routes', () => {
    expect(STUDIOS).toHaveLength(8);
    const routes = new Set(STUDIOS.map((s) => s.route));
    expect(routes.size).toBe(8);
    expect([...routes]).toEqual([
      '/image-tools',
      '/pdf-tools',
      '/ai-tools',
      '/developer-tools',
      '/text-tools',
      '/seo-tools',
      '/business-tools',
      '/creator-tools',
    ]);
  });

  it('keeps all 20 Image Studio tools with unique IDs, slugs, and canonical URLs', () => {
    expect(TOOLS.length).toBeGreaterThanOrEqual(20);
    const ids = new Set(TOOLS.map((t) => t.id));
    const slugs = new Set(TOOLS.map((t) => t.slug));
    const urls = new Set(TOOLS.map((t) => getCanonicalToolUrl(t)));
    expect(ids.size).toBe(TOOLS.length);
    expect(slugs.size).toBe(TOOLS.length);
    expect(urls.size).toBe(TOOLS.length);
    for (const tool of TOOLS) {
      expect(getCanonicalToolUrl(tool)).toBe(`/${tool.studio}/${tool.slug}`);
      expect(tool.metaTitle).toContain('WESTMERE TOOLS');
    }
  });

  it('computes dynamic studio tool counts including shared tools', () => {
    expect(getToolCountForStudio('image-tools')).toBe(20);
    expect(getToolsForStudio('pdf-tools').some((t) => t.id === 'jpg-to-pdf')).toBe(true);
    expect(getToolsForStudio('creator-tools').some((t) => t.id === 'social-media-resizer')).toBe(true);
  });

  it('resolves shared tools with one canonical URL', () => {
    const canon = getToolByStudioAndSlug('image-tools', 'jpg-to-pdf');
    expect(canon?.isCanonical).toBe(true);
    const secondary = getToolByStudioAndSlug('pdf-tools', 'jpg-to-pdf');
    expect(secondary?.isCanonical).toBe(false);
    expect(getCanonicalToolUrl(secondary?.tool)).toBe('/image-tools/jpg-to-pdf');

    const socialSec = getToolByStudioAndSlug('creator-tools', 'social-media-resizer');
    expect(socialSec?.isCanonical).toBe(false);
    expect(getCanonicalToolUrl(socialSec?.tool)).toBe('/image-tools/social-media-resizer');
  });

  it('returns hand-picked popular tools and file-type suggestions', () => {
    expect(getPopularTools().length).toBeGreaterThan(0);
    expect(getSuggestedToolsForFile({ name: 'photo.heic', type: 'image/heic' })[0].id).toBe('heic-to-jpg');
    expect(getSuggestedToolsForFile({ name: 'icon.svg', type: 'image/svg+xml' })[0].id).toBe('svg-to-png');
    expect(getSuggestedToolsForFile({ name: 'pic.webp', type: 'image/webp' }).map((t) => t.id)).toContain('webp-to-png');
  });

  it('converts passport preset mm dimensions accurately to 300 DPI pixels', () => {
    // 2 inches = 50.8 mm => 600 px @ 300 DPI
    expect(mmToPx(50.8, 300)).toBe(600);
    // 35 x 45 mm => 413 x 531 px @ 300 DPI
    expect(mmToPx(35, 300)).toBe(413);
    expect(mmToPx(45, 300)).toBe(531);
    expect(PASSPORT_PRESETS.length).toBeGreaterThanOrEqual(8);
  });
});
