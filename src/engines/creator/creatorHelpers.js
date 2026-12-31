/**
 * Pure Creator Studio helpers:
 * - YouTube URL parser (watch, youtu.be, Shorts, embed, live)
 * - Subtitle SRT/VTT formatting, validation, split, and merge
 * - YouTube tag character counter (counting implicit quotes around multi-word tags)
 * - Instagram grid math (row-major posting order: bottom-right to top-left!)
 * - FFmpeg stderr metadata parser (duration, width, height, video codec, audio stream)
 */

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extract the 11-character YouTube video ID from any supported URL form:
 * - https://www.youtube.com/watch?v=ID
 * - https://youtu.be/ID
 * - https://www.youtube.com/shorts/ID
 * - https://www.youtube.com/embed/ID
 * - https://www.youtube.com/live/ID
 */
export function parseYouTubeVideoId(raw = '') {
  const str = String(raw || '').trim();
  if (!str) return null;
  if (YT_ID_RE.test(str)) return str;

  let url;
  try {
    url = new URL(str);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\.|^m\./i, '').toLowerCase();
  let candidate = null;

  if (host === 'youtu.be') {
    candidate = url.pathname.split('/').filter(Boolean)[0] || null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') {
      candidate = url.searchParams.get('v');
    } else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
      candidate = parts[1] || null;
    } else if (url.searchParams.has('v')) {
      candidate = url.searchParams.get('v');
    }
  }

  return candidate && YT_ID_RE.test(candidate) ? candidate : null;
}

export function getYouTubeThumbnailCandidates(videoId) {
  if (!YT_ID_RE.test(String(videoId || ''))) return [];
  const base = `https://i.ytimg.com/vi/${videoId}`;
  return [
    { id: 'maxresdefault', label: 'Max Resolution (1280×720)', url: `${base}/maxresdefault.jpg`, expectedWidth: 1280 },
    { id: 'sddefault', label: 'SD Default (640×480)', url: `${base}/sddefault.jpg`, expectedWidth: 640 },
    { id: 'hqdefault', label: 'HQ Default (480×360)', url: `${base}/hqdefault.jpg`, expectedWidth: 480 },
    { id: 'mqdefault', label: 'MQ Default (320×180)', url: `${base}/mqdefault.jpg`, expectedWidth: 320 },
  ];
}

/**
 * YouTube returns a 120×90 grey placeholder when a thumbnail size doesn't exist.
 */
export function isPlaceholderThumbnailSize(width, height) {
  return Number(width) <= 120 && Number(height) <= 90;
}

// === Subtitle SRT & VTT ===
export function formatSubtitleTime(sec = 0, sep = ',') {
  const s = Math.max(0, Number(sec) || 0);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}${sep}${pad(ms, 3)}`;
}

export function cuesToSrt(cues = []) {
  const sorted = [...cues].sort((a, b) => a.start - b.start);
  return sorted
    .map((c, i) => `${i + 1}\n${formatSubtitleTime(c.start, ',')} --> ${formatSubtitleTime(c.end, ',')}\n${String(c.text || '').trim()}`)
    .join('\n\n');
}

export function cuesToVtt(cues = []) {
  const sorted = [...cues].sort((a, b) => a.start - b.start);
  const body = sorted
    .map((c) => `${formatSubtitleTime(c.start, '.')} --> ${formatSubtitleTime(c.end, '.')}\n${String(c.text || '').trim()}`)
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

export function splitCue(cues, index) {
  const c = cues[index];
  if (!c) return cues;
  const words = String(c.text || '').trim().split(/\s+/);
  const mid = (c.start + c.end) / 2;
  const splitAt = Math.max(1, Math.floor(words.length / 2));
  const first = { start: c.start, end: mid, text: words.slice(0, splitAt).join(' ') };
  const second = { start: mid, end: c.end, text: words.slice(splitAt).join(' ') || words.join(' ') };
  return [...cues.slice(0, index), first, second, ...cues.slice(index + 1)];
}

export function mergeCues(cues, index) {
  const a = cues[index];
  const b = cues[index + 1];
  if (!a || !b) return cues;
  const merged = {
    start: Math.min(a.start, b.start),
    end: Math.max(a.end, b.end),
    text: `${String(a.text || '').trim()} ${String(b.text || '').trim()}`.trim(),
  };
  return [...cues.slice(0, index), merged, ...cues.slice(index + 2)];
}

// === YouTube Tags (500-char total limit incl. commas & quotes for multi-word tags) ===
export function analyzeYouTubeTags(rawTags = [], maxChars = 500) {
  const seen = new Set();
  const unique = [];
  for (const t of rawTags) {
    const clean = String(t || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(clean);
    }
  }
  const encoded = unique.map((t) => (t.includes(' ') ? `"${t}"` : t));
  const totalChars = encoded.join(',').length;
  return {
    tags: unique,
    totalChars,
    maxChars,
    overLimit: totalChars > maxChars,
    duplicatesRemoved: rawTags.map((t) => String(t || '').trim()).filter(Boolean).length - unique.length,
  };
}

// === Instagram Grid Split Plan ===
export function computeGridCells(rows, cols) {
  const r = Math.max(1, Math.min(6, Number(rows) || 3));
  const c = Math.max(1, Math.min(6, Number(cols) || 3));
  const total = r * c;
  const cells = [];
  for (let row = 0; row < r; row++) {
    for (let col = 0; col < c; col++) {
      // Visual position index (top-left = 0 .. bottom-right = total-1)
      const gridIndex = row * c + col;
      // Instagram posting order: post bottom-right FIRST (#1) -> top-left LAST (#total)
      const postOrder = total - gridIndex;
      cells.push({
        row,
        col,
        gridIndex,
        postOrder,
        filename: `grid_${String(postOrder).padStart(2, '0')}_r${row + 1}c${col + 1}.jpg`,
      });
    }
  }
  return cells;
}

// === FFmpeg stderr metadata parser ===
export function parseFfmpegProbe(logText = '') {
  const txt = String(logText || '');
  let duration = null;
  const dMatch = txt.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (dMatch) {
    duration = Number(dMatch[1]) * 3600 + Number(dMatch[2]) * 60 + Number(dMatch[3]);
  }
  const vMatch = txt.match(/Stream\s+#\d+:\d+.*?Video:\s*([a-zA-Z0-9_]+).*?(\d{2,5})x(\d{2,5})/);
  const aMatch = txt.match(/Stream\s+#\d+:\d+.*?Audio:\s*([a-zA-Z0-9_]+)/);

  return {
    duration,
    hasVideo: Boolean(vMatch),
    videoCodec: vMatch ? vMatch[1] : null,
    width: vMatch ? Number(vMatch[2]) : null,
    height: vMatch ? Number(vMatch[3]) : null,
    hasAudio: Boolean(aMatch),
    audioCodec: aMatch ? aMatch[1] : null,
  };
}
