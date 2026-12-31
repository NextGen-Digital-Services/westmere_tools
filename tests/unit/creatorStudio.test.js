import { describe, it, expect } from 'vitest';
import {
  parseYouTubeVideoId,
  getYouTubeThumbnailCandidates,
  isPlaceholderThumbnailSize,
  cuesToSrt,
  cuesToVtt,
  splitCue,
  mergeCues,
  analyzeYouTubeTags,
  computeGridCells,
  parseFfmpegProbe,
} from '../../src/engines/creator/creatorHelpers';
import { PLATFORMS } from '../../src/config/platforms';
import { getToolCountForStudio, getToolByStudioAndSlug } from '../../src/config/tools';

describe('Creator Studio — Required Phase 7 unit tests', () => {
  it('parses all 5 YouTube URL formats to the exact same ID and rejects invalid URLs', () => {
    const id = 'dQw4w9WgXcQ';
    const urls = [
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}`,
      `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube.com/embed/${id}`,
      `https://www.youtube.com/live/${id}?feature=share`,
    ];
    for (const u of urls) {
      expect(parseYouTubeVideoId(u)).toBe(id);
    }
    expect(parseYouTubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(parseYouTubeVideoId('not-a-url')).toBeNull();
    expect(parseYouTubeVideoId('')).toBeNull();

    const cands = getYouTubeThumbnailCandidates(id);
    expect(cands.length).toBe(4);
    expect(isPlaceholderThumbnailSize(120, 90)).toBe(true);
    expect(isPlaceholderThumbnailSize(1280, 720)).toBe(false);
  });

  it('produces 9 files in exact reverse posting order for a 3x3 Instagram grid', () => {
    const cells = computeGridCells(3, 3);
    expect(cells).toHaveLength(9);
    // Top-left (row 0, col 0) is posted LAST (#9); bottom-right (row 2, col 2) is posted FIRST (#1)
    expect(cells[0].postOrder).toBe(9);
    expect(cells[8].postOrder).toBe(1);
    const uniqueNames = new Set(cells.map((c) => c.filename));
    expect(uniqueNames.size).toBe(9);
  });

  it('formats, orders, splits, and merges SRT and VTT subtitles accurately', () => {
    const unordered = [
      { start: 3.5, end: 6, text: 'Second line' },
      { start: 0, end: 2.25, text: 'First line here' },
    ];
    const srt = cuesToSrt(unordered);
    expect(srt).toContain('00:00:00,000 --> 00:00:02,250');
    expect(srt.indexOf('First line')).toBeLessThan(srt.indexOf('Second line'));

    const vtt = cuesToVtt(unordered);
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    expect(vtt).toContain('00:00:00.000 --> 00:00:02.250');

    const split = splitCue([{ start: 0, end: 4, text: 'one two three four' }], 0);
    expect(split).toHaveLength(2);
    expect(split[0].end).toBe(2);
    expect(split[1].start).toBe(2);

    const merged = mergeCues(split, 0);
    expect(merged).toHaveLength(1);
    expect(merged[0].text).toBe('one two three four');
  });

  it('enforces YouTube 500-char total tag limit with dedupe and multi-word quotes', () => {
    const res = analyzeYouTubeTags(['React', 'react', 'web dev', 'tutorial'], 500);
    expect(res.duplicatesRemoved).toBe(1);
    expect(res.tags).toEqual(['React', 'web dev', 'tutorial']);
    // React,"web dev",tutorial => 5+1+9+1+8 = 24
    expect(res.totalChars).toBe(24);
    expect(res.overLimit).toBe(false);

    const huge = analyzeYouTubeTags(Array.from({ length: 80 }, (_, i) => `keyword item ${i}`), 500);
    expect(huge.overLimit).toBe(true);
  });

  it('parses FFmpeg stderr metadata and detects missing audio tracks cleanly', () => {
    const withAudio = `
      Duration: 00:00:10.00, start: 0.000000, bitrate: 512 kb/s
      Stream #0:0: Video: h264 (High), yuv420p, 1280x720, 30 fps
      Stream #0:1: Audio: aac (LC), 44100 Hz, stereo
    `;
    const p1 = parseFfmpegProbe(withAudio);
    expect(p1.duration).toBe(10);
    expect(p1.hasVideo).toBe(true);
    expect(p1.hasAudio).toBe(true);
    expect(p1.width).toBe(1280);
    expect(p1.height).toBe(720);
    expect(p1.videoCodec).toBe('h264');

    const silent = `
      Duration: 00:00:05.00, start: 0.000000
      Stream #0:0: Video: vp9, yuv420p, 640x360, 24 fps
    `;
    const p2 = parseFfmpegProbe(silent);
    expect(p2.hasVideo).toBe(true);
    expect(p2.hasAudio).toBe(false);
  });

  it('stores current verified platform specs and registers all 15 Creator Studio tools', () => {
    expect(PLATFORMS.youtube.thumbnail.width).toBe(1280);
    expect(PLATFORMS.youtube.thumbnail.height).toBe(720);
    expect(PLATFORMS.youtube.tags.maxTotalChars).toBe(500);
    expect(PLATFORMS.instagram.bio.maxChars).toBe(150);
    expect(PLATFORMS.instagram.grid.currentRatio).toBe('3:4');

    expect(getToolCountForStudio('creator-tools')).toBe(15);
    expect(getToolByStudioAndSlug('creator-tools', 'social-media-resizer')?.isCanonical).toBe(false);
    expect(getToolByStudioAndSlug('creator-tools', 'hashtag-generator')?.isCanonical).toBe(false);
  });
});
