/**
 * Pure audio formatting helpers (SRT / TXT / WAV encoding) used by Voice to Text and Text to Speech.
 */

export function formatSrtTimestamp(sec = 0) {
  const s = Math.max(0, Number(sec) || 0);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

export function chunksToSrt(chunks = []) {
  return chunks
    .map((c, idx) => {
      const start = c.timestamp?.[0] ?? idx * 2;
      const end = c.timestamp?.[1] ?? start + 2;
      return `${idx + 1}\n${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}\n${String(c.text || '').trim()}`;
    })
    .join('\n\n');
}

/**
 * Encode Float32Array PCM samples (-1..1) into a standard 16-bit mono WAV Blob.
 */
export function encodeFloat32ToWav(samples, sampleRate = 24000) {
  const len = samples.length;
  const buffer = new ArrayBuffer(44 + len * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, len * 2, true);

  let offset = 44;
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export const KOKORO_VOICES = [
  { id: 'af_heart', label: 'Heart (US English, Female)' },
  { id: 'af_sky', label: 'Sky (US English, Female)' },
  { id: 'am_adam', label: 'Adam (US English, Male)' },
  { id: 'bf_emma', label: 'Emma (UK English, Female)' },
  { id: 'bm_george', label: 'George (UK English, Male)' },
];

export const KOKORO_SUPPORTED_LANGS = ['en-US', 'en-GB'];
