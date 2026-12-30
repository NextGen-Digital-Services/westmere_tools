export const SOCIAL_PRESETS = [
  // Instagram
  { id: 'ig-post-square', platform: 'Instagram', name: 'Square Post', width: 1080, height: 1080, ratio: '1:1' },
  { id: 'ig-post-portrait', platform: 'Instagram', name: 'Portrait Post', width: 1080, height: 1350, ratio: '4:5' },
  { id: 'ig-post-landscape', platform: 'Instagram', name: 'Landscape Post', width: 1080, height: 566, ratio: '1.91:1' },
  { id: 'ig-story', platform: 'Instagram', name: 'Story / Reel Cover', width: 1080, height: 1920, ratio: '9:16' },
  { id: 'ig-profile', platform: 'Instagram', name: 'Profile Photo', width: 320, height: 320, ratio: '1:1' },

  // YouTube
  { id: 'yt-thumb', platform: 'YouTube', name: 'Video Thumbnail', width: 1280, height: 720, ratio: '16:9' },
  { id: 'yt-banner', platform: 'YouTube', name: 'Channel Banner', width: 2560, height: 1440, ratio: '16:9' },
  { id: 'yt-profile', platform: 'YouTube', name: 'Channel Icon', width: 800, height: 800, ratio: '1:1' },
  { id: 'yt-short', platform: 'YouTube', name: 'Shorts Cover', width: 1080, height: 1920, ratio: '9:16' },

  // LinkedIn
  { id: 'li-post', platform: 'LinkedIn', name: 'Feed Post', width: 1200, height: 627, ratio: '1.91:1' },
  { id: 'li-square', platform: 'LinkedIn', name: 'Square Post', width: 1200, height: 1200, ratio: '1:1' },
  { id: 'li-banner', platform: 'LinkedIn', name: 'Profile Banner', width: 1584, height: 396, ratio: '4:1' },
  { id: 'li-company-banner', platform: 'LinkedIn', name: 'Company Cover', width: 1128, height: 191, ratio: '5.9:1' },
  { id: 'li-profile', platform: 'LinkedIn', name: 'Profile Photo', width: 400, height: 400, ratio: '1:1' },

  // Facebook
  { id: 'fb-post', platform: 'Facebook', name: 'Feed Post', width: 1200, height: 630, ratio: '1.91:1' },
  { id: 'fb-cover', platform: 'Facebook', name: 'Page Cover', width: 820, height: 312, ratio: '2.63:1' },
  { id: 'fb-event', platform: 'Facebook', name: 'Event Cover', width: 1920, height: 1005, ratio: '1.91:1' },
  { id: 'fb-story', platform: 'Facebook', name: 'Story', width: 1080, height: 1920, ratio: '9:16' },

  // X (Twitter)
  { id: 'x-post', platform: 'X', name: 'In-Stream Image', width: 1200, height: 675, ratio: '16:9' },
  { id: 'x-header', platform: 'X', name: 'Profile Header', width: 1500, height: 500, ratio: '3:1' },
  { id: 'x-profile', platform: 'X', name: 'Profile Photo', width: 400, height: 400, ratio: '1:1' },
  { id: 'x-card', platform: 'X', name: 'Link Card', width: 1200, height: 628, ratio: '1.91:1' },
];

export const SOCIAL_PLATFORMS = [...new Set(SOCIAL_PRESETS.map((p) => p.platform))];
