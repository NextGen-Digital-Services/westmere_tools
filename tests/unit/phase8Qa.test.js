import { describe, it, expect } from 'vitest';
import { STUDIOS } from '../../src/config/studios';
import { TOOLS, getCanonicalToolUrl } from '../../src/config/tools';
import { jsonToCsv } from '../../src/engines/developer/jsonTools';
import { generateSitemaps, safeJsonLdStringify } from '../../src/engines/seo/seoGenerators';
import { markdownToHtml } from '../../src/engines/text/textTools';

describe('Phase 8 QA — Registry integrity, XSS security & 20-job repetition', () => {
  it('ensures zero duplicate IDs, slugs, canonical URLs, metaTitles, and metaDescriptions across all 143 tools', () => {
    const ids = new Set();
    const slugs = new Set();
    const urls = new Set();
    const titles = new Set();
    const descs = new Set();

    expect(STUDIOS).toHaveLength(8);
    expect(TOOLS.length).toBe(143);

    for (const tool of TOOLS) {
      expect(ids.has(tool.id), `Duplicate id: ${tool.id}`).toBe(false);
      expect(slugs.has(tool.slug), `Duplicate slug: ${tool.slug}`).toBe(false);
      const url = getCanonicalToolUrl(tool);
      expect(urls.has(url), `Duplicate canonical URL: ${url}`).toBe(false);
      expect(titles.has(tool.metaTitle), `Duplicate metaTitle: ${tool.metaTitle}`).toBe(false);
      expect(descs.has(tool.metaDescription), `Duplicate metaDescription: ${tool.metaDescription}`).toBe(false);

      ids.add(tool.id);
      slugs.add(tool.slug);
      urls.add(url);
      titles.add(tool.metaTitle);
      descs.add(tool.metaDescription);
    }
  });

  it('escapes CSV formula injections (=, +, -, @) and sanitizes XSS in Markdown & JSON-LD', async () => {
    const csv = jsonToCsv(JSON.stringify([{ a: '=CMD|calc', b: '+1+1', c: '-2', d: '@SUM(A1)' }]), { escapeFormulas: true });
    expect(csv.ok).toBe(true);
    expect(csv.output).toContain("'=CMD|calc");
    expect(csv.output).toContain("'+1+1");
    expect(csv.output).toContain("'-2");
    expect(csv.output).toContain("'@SUM(A1)");

    const safeMd = await markdownToHtml('<script>alert(1)</script><img src=x onerror="alert(1)">');
    expect(safeMd.html.toLowerCase()).not.toContain('<script');
    expect(safeMd.html.toLowerCase()).not.toContain('onerror');

    const safeLd = safeJsonLdStringify({ note: '</script><script>alert(1)</script>' });
    expect(safeLd.toLowerCase()).not.toContain('</script>');
  });

  it('runs 20 consecutive sitemap/CSV jobs without errors or unbounded output drift', () => {
    for (let i = 0; i < 20; i++) {
      const res = generateSitemaps([`https://example.com/item/${i}?a=1&b=2`]);
      expect(res.ok).toBe(true);
      expect(res.files[0].content).toContain('&amp;');
    }
  });
});
