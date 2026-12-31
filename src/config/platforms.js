/**
 * Single source of truth for platform sizes, aspect ratios, and character limits.
 * Verified against current platform documentation (2026):
 * - YouTube Thumbnail: 1280×720 (16:9), min width 640px; 2 MB default target (legacy cap) / 50 MB max updated cap.
 * - YouTube Video Tags: 500 characters total including commas and quotes around multi-word tags.
 * - Instagram Bio: 150 characters (spaces & emojis included).
 * - Instagram Profile Grid: 3:4 vertical tile (1080×1440 px) current layout (feed portrait posts 4:5, legacy 1:1).
 */

export const PLATFORMS = {
  youtube: {
    name: 'YouTube',
    thumbnail: {
      width: 1280,
      height: 720,
      minWidth: 640,
      ratio: '16:9',
      defaultTargetBytes: 2 * 1024 * 1024, // 2 MB safe target for wide compatibility
      maxBytes: 50 * 1024 * 1024, // 50 MB updated YouTube Help limit
      formats: ['jpg', 'png', 'gif'],
    },
    tags: {
      maxTotalChars: 500,
    },
    thumbnailText: {
      recommendedMaxWords: 5,
      recommendedMaxChars: 40,
    },
  },
  instagram: {
    name: 'Instagram',
    bio: {
      maxChars: 150,
    },
    grid: {
      currentRatio: '3:4',
      tileWidth: 1080,
      tileHeight: 1440,
      ratios: [
        { id: '3:4', label: '3:4 (Current Grid)', width: 1080, height: 1440 },
        { id: '4:5', label: '4:5 (Feed Portrait)', width: 1080, height: 1350 },
        { id: '1:1', label: '1:1 (Classic Square)', width: 1080, height: 1080 },
      ],
    },
  },
  mediaLimits: {
    desktopMaxBytes: 250 * 1024 * 1024, // 250 MB
    mobileMaxBytes: 75 * 1024 * 1024, // 75 MB
    gifWarnSeconds: 15,
  },
};
