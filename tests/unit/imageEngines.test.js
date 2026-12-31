import { describe, it, expect } from 'vitest';
import { computeTargetRect } from '../../src/engines/image/resize';
import { sanitizeSvg } from '../../src/engines/image/svgToPng';
import {
  formatBytes,
  formatPercentChange,
  stripExtension,
  getExtension,
  buildOutputName,
} from '../../src/utils/format';
import { checkCanvasSize } from '../../src/utils/image';

describe('Image engine helpers and formatting utilities', () => {
  it('computes percentage resize rectangles accurately', () => {
    const rect = computeTargetRect(1000, 500, { mode: 'percent', percent: 50 });
    expect(rect.targetW).toBe(500);
    expect(rect.targetH).toBe(250);
  });

  it('computes fit/lock-ratio resize rectangles accurately', () => {
    const rect = computeTargetRect(1000, 500, {
      mode: 'dimensions',
      width: 400,
      height: 400,
      lockRatio: true,
      fit: 'fit',
    });
    expect(rect.targetW).toBe(400);
    expect(rect.targetH).toBe(200);
  });

  it('computes fill (cover crop) resize rectangles centered on source', () => {
    const rect = computeTargetRect(1000, 500, {
      mode: 'dimensions',
      width: 500,
      height: 500,
      fit: 'fill',
    });
    expect(rect.targetW).toBe(500);
    expect(rect.targetH).toBe(500);
    expect(rect.sw).toBe(500);
    expect(rect.sx).toBe(250);
    expect(rect.sy).toBe(0);
  });

  it('sanitizes SVGs by stripping scripts and blocking external references while keeping internal refs', () => {
    const dirty = `
      <svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100">
        <defs><linearGradient id="g"></linearGradient></defs>
        <rect width="200" height="100" fill="url(#g)" />
        <image href="https://evil.example/pixel.png" width="10" height="10" />
        <script>alert('xss')</script>
        <style>@import url("https://evil.example/font.css");</style>
      </svg>
    `;
    const result = sanitizeSvg(dirty);
    expect(result.natW).toBe(200);
    expect(result.natH).toBe(100);
    expect(result.blockedRefs).toBeGreaterThanOrEqual(2);
    const out = result.serializer.serializeToString(result.svgEl);
    expect(out).not.toContain('<script');
    expect(out).not.toContain('evil.example');
    expect(out).toContain('url(#g)');
  });

  it('formats bytes, percentage deltas, and output filenames', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatPercentChange(1000, 500).label).toBe('-50.0%');
    expect(formatPercentChange(1000, 1200).label).toBe('+20.0%');
    expect(stripExtension('photo.final.png')).toBe('photo.final');
    expect(getExtension('photo.JPEG')).toBe('jpeg');
    expect(buildOutputName('avatar.png', 'compressed', 'webp')).toBe('avatar-compressed.webp');
  });

  it('rejects oversized canvas dimensions and zero dimensions', () => {
    expect(checkCanvasSize(0, 100).ok).toBe(false);
    expect(checkCanvasSize(50000, 50000).ok).toBe(false);
    expect(checkCanvasSize(1920, 1080).ok).toBe(true);
  });
});
