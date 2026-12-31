import { describe, it, expect } from 'vitest';
import {
  countText,
  convertCase,
  removeDuplicateLines,
  removeExtraSpaces,
  sortTextLines,
  diffText,
  generateLoremIpsum,
  generateSlug,
  analyzeKeywordDensity,
  calculateReadingTime,
  markdownToHtml,
  htmlToMarkdown,
  reverseText,
} from '../../src/engines/text/textTools';
import { getToolCountForStudio, getToolByStudioAndSlug } from '../../src/config/tools';

describe('Text Studio — exact assertions & Unicode/RTL/emoji', () => {
  it('counts "Hello world. How are you?" as 5 words, 2 sentences, 25 characters', () => {
    const res = countText('Hello world. How are you?');
    expect(res.words).toBe(5);
    expect(res.sentences).toBe(2);
    expect(res.characters).toBe(25);
    expect(res.charactersNoSpaces).toBe(21);
  });

  it('handles Hindi danda, Urdu full stop, and emoji grapheme clusters', () => {
    const multi = 'नमस्ते दुनिया। आप कैसे हैं? سلام دنیا۔ 🚀';
    const res = countText(multi);
    expect(res.sentences).toBe(3);
    expect(res.words).toBeGreaterThanOrEqual(6);
    expect(countText('').words).toBe(0);
    expect(countText('👩‍💻').characters).toBe(1);
  });

  it('converts cases cleanly across all 7 modes', () => {
    expect(convertCase('hello world', 'upper').output).toBe('HELLO WORLD');
    expect(convertCase('HELLO WORLD', 'lower').output).toBe('hello world');
    expect(convertCase('hello world', 'title').output).toBe('Hello World');
    expect(convertCase('hello. world!', 'sentence').output).toBe('Hello. World!');
    expect(convertCase('hello_world-test', 'camel').output).toBe('helloWorldTest');
    expect(convertCase('helloWorldTest', 'snake').output).toBe('hello_world_test');
    expect(convertCase('helloWorldTest', 'kebab').output).toBe('hello-world-test');
  });

  it('removes duplicate lines and reports exact removed count', () => {
    const res = removeDuplicateLines('a\nA\n  a  \nb', { caseSensitive: false, trim: true });
    expect(res.output).toBe('a\nb');
    expect(res.removedCount).toBe(2);
    expect(removeDuplicateLines('').removedCount).toBe(0);
  });

  it('cleans extra spaces, tabs, and blank lines', () => {
    const res = removeExtraSpaces('  a\t\tb  \n\n  c   d ', {
      collapseSpaces: true,
      tabsToSpaces: true,
      trimLines: true,
      removeBlankLines: true,
    });
    expect(res.output).toBe('a b\nc d');
  });

  it('sorts lines A-Z, Z-A, numerically, and by length', () => {
    expect(sortTextLines('b\na\nc', { mode: 'az' }).output).toBe('a\nb\nc');
    expect(sortTextLines('b\na\nc', { mode: 'za' }).output).toBe('c\nb\na');
    expect(sortTextLines('100\n2\n20', { mode: 'numeric' }).output).toBe('2\n20\n100');
    expect(sortTextLines('aaa\na\naa', { mode: 'length' }).output).toBe('a\naa\naaa');
  });

  it('diffs text via jsdiff and generates Lorem Ipsum', async () => {
    const d = await diffText('hello world', 'hello westmere', { mode: 'words' });
    expect(d.ok).toBe(true);
    expect(d.added).toBeGreaterThan(0);
    expect(d.removed).toBeGreaterThan(0);

    expect(generateLoremIpsum({ mode: 'words', count: 5 }).output.split(' ')).toHaveLength(5);
    expect(generateLoremIpsum({ mode: 'paragraphs', count: 2 }).output.split('\n\n')).toHaveLength(2);
  });

  it('matches exact Slug("Hello World!") = hello-world and preserves Unicode when asked', () => {
    expect(generateSlug('Hello World!').output).toBe('hello-world');
    expect(generateSlug('Café & Résumé', { transliterate: true }).output).toBe('cafe-and-resume');
    expect(generateSlug('नमस्ते दुनिया', { transliterate: false }).output).toBe('नमस्ते-दुनिया');
    expect(generateSlug('').output).toBe('');
  });

  it('analyzes keyword density (1, 2, 3-word phrases) and exports CSV', () => {
    const res = analyzeKeywordDensity('fast local tools for fast web tools', {
      ngramSize: 1,
      excludeStopWords: true,
    });
    expect(res.ok).toBe(true);
    expect(res.items[0].phrase).toBe('fast');
    expect(res.items[0].count).toBe(2);
    expect(res.csv).toContain('Phrase,Count,Density (%)');

    const bigrams = analyzeKeywordDensity('local browser tools local browser tools', { ngramSize: 2 });
    expect(bigrams.items.map((x) => x.phrase)).toContain('local browser');
  });

  it('calculates reading/speaking time, sanitizes Markdown HTML, converts HTML to Markdown, and reverses emoji safely', async () => {
    const rt = calculateReadingTime(Array(225).fill('word').join(' '), { wpm: 225, speakingWpm: 150 });
    expect(rt.readingTime).toBe('1 min');
    expect(rt.speakingTime).toBe('1 min 30 sec');

    const md = await markdownToHtml('# Hi\n\n<script>alert(1)</script>\n\n**Bold**');
    expect(md.html).toContain('<h1>Hi</h1>');
    expect(md.html).toContain('<strong>Bold</strong>');
    expect(md.html).not.toContain('<script');

    const h2m = await htmlToMarkdown('<h2>Title</h2><p>Hello <em>world</em></p>');
    expect(h2m.output).toContain('## Title');
    expect(h2m.output).toContain('_world_');

    expect(reverseText('A🚀B', { mode: 'chars' }).output).toBe('B🚀A');
    expect(reverseText('one two three', { mode: 'words' }).output).toBe('three two one');
    expect(reverseText('line1\nline2', { mode: 'lines' }).output).toBe('line2\nline1');
  });

  it('keeps Phase 2 registry counts and canonical SEO redirects exact', () => {
    expect(getToolCountForStudio('developer-tools')).toBe(23);
    expect(getToolCountForStudio('text-tools')).toBe(15);
    expect(getToolByStudioAndSlug('seo-tools', 'slug-generator')?.isCanonical).toBe(false);
    expect(getToolByStudioAndSlug('seo-tools', 'keyword-density-checker')?.isCanonical).toBe(false);
  });
});
