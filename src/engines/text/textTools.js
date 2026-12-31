/**
 * Pure Text Studio engines — Unicode, Hindi, Urdu (RTL), and emoji safe.
 */

const hasSegmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function';

function getGraphemes(text) {
  if (!text) return [];
  if (hasSegmenter) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return [...seg.segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

function getWordSegments(text) {
  if (!text) return [];
  if (hasSegmenter) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'word' });
    return [...seg.segment(text)].filter((s) => s.isWordLike).map((s) => s.segment);
  }
  const m = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return m || [];
}

/**
 * Count words, characters (with & without spaces), sentences (supports Hindi danda ।,
 * double danda ॥, Urdu full stop ۔, Arabic/Urdu question mark ؟, and . ! ?),
 * lines, paragraphs, and UTF-8 bytes.
 */
export function countText(input) {
  const text = typeof input === 'string' ? input : '';
  const bytes = new TextEncoder().encode(text).length;

  if (!text) {
    return {
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      sentences: 0,
      lines: 0,
      paragraphs: 0,
      bytes: 0,
      codePoints: 0,
    };
  }

  const graphemes = getGraphemes(text);
  const characters = graphemes.length;
  const charactersNoSpaces = graphemes.filter((g) => !/\s/u.test(g)).length;
  const words = getWordSegments(text).length;

  // Split sentences on English (. ! ?), Hindi danda (। ॥), Urdu full stop (۔), Arabic question mark (؟), or newline boundaries
  const sentenceParts = text
    .split(/(?:[.!?।॥۔؟]+|\n{2,})/u)
    .map((s) => s.trim())
    .filter((s) => getWordSegments(s).length > 0);
  const sentences = sentenceParts.length || (words > 0 ? 1 : 0);

  const lines = text.split(/\r?\n/).length;
  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean).length;

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    lines,
    paragraphs,
    bytes,
    codePoints: Array.from(text).length,
  };
}

function splitIdentifierWords(input) {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertCase(input, mode = 'upper') {
  const text = typeof input === 'string' ? input : '';
  if (!text) return { ok: true, output: '' };

  let output = text;
  switch (mode) {
    case 'upper':
      output = text.toUpperCase();
      break;
    case 'lower':
      output = text.toLowerCase();
      break;
    case 'title':
      output = text.replace(/\p{L}[\p{L}\p{N}'’]*/gu, (w) => {
        const chars = getGraphemes(w);
        return chars[0].toUpperCase() + chars.slice(1).join('').toLowerCase();
      });
      break;
    case 'sentence':
      output = text
        .toLowerCase()
        .replace(/(^|[.!?।॥۔؟]\s+)(\p{L})/gu, (m, pfx, ch) => pfx + ch.toUpperCase());
      break;
    case 'camel': {
      const words = splitIdentifierWords(text);
      output = words
        .map((w, i) => {
          const low = w.toLowerCase();
          return i === 0 ? low : low.charAt(0).toUpperCase() + low.slice(1);
        })
        .join('');
      break;
    }
    case 'snake':
      output = splitIdentifierWords(text).map((w) => w.toLowerCase()).join('_');
      break;
    case 'kebab':
      output = splitIdentifierWords(text).map((w) => w.toLowerCase()).join('-');
      break;
    default:
      output = text;
  }
  return { ok: true, output };
}

export function removeDuplicateLines(input, options = {}) {
  const text = typeof input === 'string' ? input : '';
  if (!text) return { ok: true, output: '', originalCount: 0, uniqueCount: 0, removedCount: 0 };

  const caseSensitive = Boolean(options.caseSensitive);
  const trim = options.trim !== false;
  const lines = text.split(/\r?\n/);
  const seen = new Set();
  const kept = [];

  for (const line of lines) {
    const normalized = trim ? line.trim() : line;
    const key = caseSensitive ? normalized : normalized.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      kept.push(trim ? normalized : line);
    }
  }

  return {
    ok: true,
    output: kept.join('\n'),
    originalCount: lines.length,
    uniqueCount: kept.length,
    removedCount: lines.length - kept.length,
  };
}

export function removeExtraSpaces(input, options = {}) {
  let out = typeof input === 'string' ? input : '';
  if (!out) return { ok: true, output: '' };

  if (options.tabsToSpaces !== false) {
    out = out.replace(/\t+/g, ' ');
  }
  if (options.collapseSpaces !== false) {
    out = out.replace(/[^\S\r\n]{2,}/g, ' ');
  }
  if (options.trimLines !== false) {
    out = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .join('\n');
  }
  if (options.removeBlankLines) {
    out = out
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .join('\n');
  }
  return { ok: true, output: out };
}

export function sortTextLines(input, options = {}) {
  const text = typeof input === 'string' ? input : '';
  if (!text) return { ok: true, output: '', lines: 0 };

  const mode = options.mode || 'az';
  const ignoreCase = options.ignoreCase !== false;
  let lines = text.split(/\r?\n/);
  if (options.removeEmpty) {
    lines = lines.filter((l) => l.trim().length > 0);
  }

  const collator = new Intl.Collator(undefined, {
    sensitivity: ignoreCase ? 'base' : 'variant',
    numeric: mode === 'numeric',
  });

  lines.sort((a, b) => {
    if (mode === 'za') return collator.compare(b, a);
    if (mode === 'numeric') {
      const na = parseFloat(a);
      const nb = parseFloat(b);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return collator.compare(a, b);
    }
    if (mode === 'length') return getGraphemes(a).length - getGraphemes(b).length || collator.compare(a, b);
    return collator.compare(a, b);
  });

  return { ok: true, output: lines.join('\n'), lines: lines.length };
}

export async function diffText(textA, textB, options = {}) {
  const Diff = await import('diff');
  const mode = options.mode || 'lines';
  const a = typeof textA === 'string' ? textA : '';
  const b = typeof textB === 'string' ? textB : '';

  let parts;
  if (mode === 'words') parts = Diff.diffWords(a, b);
  else if (mode === 'chars') parts = Diff.diffChars(a, b);
  else parts = Diff.diffLines(a, b);

  const added = parts.filter((p) => p.added).reduce((s, p) => s + (p.count || 0), 0);
  const removed = parts.filter((p) => p.removed).reduce((s, p) => s + (p.count || 0), 0);

  return { ok: true, parts, added, removed, mode };
}

const LOREM_WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
  'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
  'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi',
  'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit',
  'voluptate', 'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint',
  'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt',
  'mollit', 'anim', 'id', 'est', 'laborum', 'curabitur', 'pretium', 'tincidunt', 'lacus',
  'nulla', 'gravida', 'orci', 'a', 'odio', 'nullam', 'varius', 'turpis', 'commodo', 'pharetra',
];

function buildLoremSentence(wordCount = 12, startIdx = 0) {
  const words = [];
  for (let i = 0; i < wordCount; i++) {
    words.push(LOREM_WORDS[(startIdx + i) % LOREM_WORDS.length]);
  }
  const s = words.join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}

export function generateLoremIpsum(options = {}) {
  const mode = options.mode || 'paragraphs';
  const count = Math.max(1, Math.min(100, Math.round(Number(options.count) || 3)));

  if (mode === 'words') {
    const words = Array.from({ length: count }, (_, i) => LOREM_WORDS[i % LOREM_WORDS.length]);
    return { ok: true, output: words.join(' '), count, mode };
  }
  if (mode === 'sentences') {
    const list = Array.from({ length: count }, (_, i) => buildLoremSentence(11 + (i % 5), i * 7));
    return { ok: true, output: list.join(' '), count, mode };
  }
  const paragraphs = Array.from({ length: count }, (_, p) =>
    Array.from({ length: 4 }, (_, s) => buildLoremSentence(11 + ((p + s) % 6), (p * 13 + s * 9))).join(' ')
  );
  return { ok: true, output: paragraphs.join('\n\n'), count, mode };
}

export function generateSlug(input, options = {}) {
  const raw = typeof input === 'string' ? input : '';
  if (!raw.trim()) return { ok: true, output: '' };

  const separator = options.separator === '_' ? '_' : '-';
  const lowercase = options.lowercase !== false;
  const transliterate = options.transliterate !== false;

  let text = raw.trim();
  if (transliterate) {
    text = text
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-zA-Z0-9\s\-_]/g, '');
  } else {
    text = text
      .normalize('NFC')
      .replace(/&/g, ' ')
      .replace(/[^\p{L}\p{M}\p{N}\s\-_]/gu, '');
  }

  if (lowercase) text = text.toLowerCase();
  const sepEsc = separator === '-' ? '\\-' : '_';
  text = text
    .replace(/[\s\-_]+/g, separator)
    .replace(new RegExp(`^${sepEsc}+|${sepEsc}+$`, 'g'), '');

  return { ok: true, output: text };
}

const STOP_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with',
  'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her',
  'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so', 'up',
  'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'is', 'are', 'was', 'were', 'been',
  'has', 'had', 'can', 'could', 'should', 'would', 'also', 'just', 'than', 'then', 'into', 'our',
]);

export function analyzeKeywordDensity(input, options = {}) {
  const text = typeof input === 'string' ? input : '';
  const ngramSize = [1, 2, 3].includes(Number(options.ngramSize)) ? Number(options.ngramSize) : 1;
  const excludeStopWords = options.excludeStopWords !== false;

  const rawWords = getWordSegments(text).map((w) => w.toLowerCase());
  const words = excludeStopWords && ngramSize === 1 ? rawWords.filter((w) => !STOP_WORDS.has(w)) : rawWords;
  const totalWords = rawWords.length;

  const counts = new Map();
  for (let i = 0; i <= words.length - ngramSize; i++) {
    const slice = words.slice(i, i + ngramSize);
    if (excludeStopWords && ngramSize > 1 && slice.every((w) => STOP_WORDS.has(w))) continue;
    const phrase = slice.join(' ');
    counts.set(phrase, (counts.get(phrase) || 0) + 1);
  }

  const totalNgrams = Math.max(1, words.length - ngramSize + 1);
  const items = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 100)
    .map(([phrase, count]) => ({
      phrase,
      count,
      density: Number(((count / totalNgrams) * 100).toFixed(2)),
    }));

  const csvLines = [
    'Phrase,Count,Density (%)',
    ...items.map((it) => `"${it.phrase.replace(/"/g, '""')}",${it.count},${it.density}`),
  ];

  return {
    ok: true,
    items,
    totalWords,
    uniqueCount: counts.size,
    csv: csvLines.join('\n'),
    output: csvLines.join('\n'),
  };
}

export function calculateReadingTime(input, options = {}) {
  const counts = countText(input);
  const wpm = Math.max(50, Math.min(1000, Number(options.wpm) || 225));
  const speakingWpm = Math.max(50, Math.min(400, Number(options.speakingWpm) || 140));

  const formatDuration = (minutesFloat) => {
    if (counts.words === 0) return '0 sec';
    const totalSec = Math.max(1, Math.round(minutesFloat * 60));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins === 0) return `${secs} sec`;
    if (secs === 0) return `${mins} min`;
    return `${mins} min ${secs} sec`;
  };

  const readMinutes = counts.words / wpm;
  const speakMinutes = counts.words / speakingWpm;

  return {
    ok: true,
    words: counts.words,
    wpm,
    speakingWpm,
    readingTime: formatDuration(readMinutes),
    speakingTime: formatDuration(speakMinutes),
    readSeconds: Math.round(readMinutes * 60),
    speakSeconds: Math.round(speakMinutes * 60),
  };
}

export async function markdownToHtml(input) {
  const md = typeof input === 'string' ? input : '';
  if (!md.trim()) return { ok: true, html: '', output: '' };
  const [{ marked }, DOMPurifyMod] = await Promise.all([import('marked'), import('dompurify')]);
  const DOMPurify = DOMPurifyMod.default || DOMPurifyMod;
  const rawHtml = await marked.parse(md, { gfm: true, breaks: false });
  const cleanHtml = DOMPurify.sanitize(rawHtml);
  return { ok: true, html: cleanHtml, output: cleanHtml };
}

export async function htmlToMarkdown(input) {
  const html = typeof input === 'string' ? input : '';
  if (!html.trim()) return { ok: true, output: '' };
  const mod = await import('turndown');
  const TurndownService = mod.default || mod;
  const service = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
  const output = service.turndown(html);
  return { ok: true, output };
}

export function reverseText(input, options = {}) {
  const text = typeof input === 'string' ? input : '';
  if (!text) return { ok: true, output: '' };
  const mode = options.mode || 'chars';

  if (mode === 'lines') {
    return { ok: true, output: text.split(/\r?\n/).reverse().join('\n') };
  }
  if (mode === 'words') {
    return {
      ok: true,
      output: text
        .split(/(\s+)/)
        .reverse()
        .join(''),
    };
  }
  // Grapheme-cluster reverse keeps emoji ZWJ sequences intact
  return { ok: true, output: getGraphemes(text).reverse().join('') };
}
