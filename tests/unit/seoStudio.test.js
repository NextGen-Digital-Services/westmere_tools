import { describe, it, expect, vi } from 'vitest';
import {
  escapeHtml,
  escapeXml,
  safeJsonLdStringify,
  analyzeMetaTitle,
  analyzeMetaDescription,
  generateMetaTags,
  generateRobotsTxt,
  testRobotsPath,
  generateSitemaps,
  buildSchemaJsonLd,
  buildUtmUrl,
  encodePngsToIco,
} from '../../src/engines/seo/seoGenerators';
import { checkCanonical, checkLinksStatic, runSeoAudit } from '../../src/engines/seo/htmlAnalysis';
import { dnsLookup, ipLookup, classifyPrivateIp } from '../../src/engines/seo/networkTools';
import { REMOTE_CONTRACTS, runRemoteTool } from '../../src/services/remote';
import { getToolCountForStudio, getToolByStudioAndSlug } from '../../src/config/tools';

describe('SEO Studio — Required Phase 5 tests', () => {
  it('UTM preserves existing query params and #hash fragment exactly', () => {
    const res = buildUtmUrl('https://example.com/?a=1#x', {
      source: 'google',
      medium: 'cpc',
      campaign: 'sale',
    });
    expect(res.ok).toBe(true);
    expect(res.url).toBe('https://example.com/?a=1&utm_source=google&utm_medium=cpc&utm_campaign=sale#x');
  });

  it('UTM rejects invalid and non-http protocols', () => {
    expect(buildUtmUrl('').ok).toBe(false);
    expect(buildUtmUrl('javascript:alert(1)').ok).toBe(false);
    expect(buildUtmUrl('not-a-url').ok).toBe(false);
  });

  it('Sitemap escapes & as &amp; and splits 50,001 URLs into 2 sitemaps + 1 index', () => {
    const single = generateSitemaps(['https://example.com/search?a=1&b=2', 'https://example.com/search?a=1&b=2']);
    expect(single.ok).toBe(true);
    expect(single.totalUrls).toBe(1);
    expect(single.duplicatesRemoved).toBe(1);
    expect(single.files[0].content).toContain('&amp;');
    expect(single.indexXml).toBeNull();

    const urls = Array.from({ length: 50001 }, (_, i) => `https://example.com/p/${i}`);
    const split = generateSitemaps(urls, { lastmod: '2026-12-31' });
    expect(split.ok).toBe(true);
    expect(split.totalUrls).toBe(50001);
    expect(split.files.length).toBe(2);
    expect(split.files[0].count).toBe(50000);
    expect(split.files[1].count).toBe(1);
    expect(split.indexXml).toContain('<sitemapindex');
    expect(split.indexXml).toContain('sitemap-1.xml');
    expect(split.indexXml).toContain('sitemap-2.xml');
  });

  it('Robots.txt: Disallow /admin/ blocks /admin/x and allows /about; warns on Disallow /', () => {
    const txt = `User-agent: *\nDisallow: /admin/`;
    expect(testRobotsPath(txt, '/admin/x', '*').allowed).toBe(false);
    expect(testRobotsPath(txt, '/about', '*').allowed).toBe(true);

    const warn = generateRobotsTxt({ groups: [{ userAgent: '*', allow: [], disallow: ['/'] }] });
    expect(warn.blocksEntireSite).toBe(true);
  });

  it('Canonical Checker flags zero canonicals, two canonicals, relative, HTTP, outside head, and mismatch', () => {
    const zero = checkCanonical('<html><head><title>No canon</title></head><body></body></html>');
    expect(zero.count).toBe(0);
    expect(zero.issues.some((i) => i.severity === 'fail')).toBe(true);

    const two = checkCanonical(
      '<html><head><link rel="canonical" href="https://a.com" /><link rel="canonical" href="https://b.com" /></head></html>'
    );
    expect(two.count).toBe(2);
    expect(two.issues.some((i) => /Multiple canonical/.test(i.message))).toBe(true);

    const edge = checkCanonical(
      '<html><head></head><body><link rel="canonical" href="http://example.com/old" /></body></html>',
      'https://example.com/new'
    );
    expect(edge.issues.some((i) => /outside <head>/.test(i.message))).toBe(true);
    expect(edge.issues.some((i) => /insecure HTTP/.test(i.message))).toBe(true);
    expect(edge.issues.some((i) => /does not match/.test(i.message))).toBe(true);
  });

  it('All 7 Schema JSON-LD types parse cleanly and </script> stays safely escaped', () => {
    const types = ['Organization', 'LocalBusiness', 'Article', 'Product', 'FAQPage', 'BreadcrumbList', 'Event'];
    const evil = 'Evil </script><script>alert(1)</script>';
    for (const t of types) {
      const res = buildSchemaJsonLd(t, {
        name: evil,
        url: 'https://example.com',
        address: '123 Main St',
        headline: evil,
        author: 'Westmere',
        price: '10',
        startDate: '2026-12-31',
        location: 'Mumbai',
        faqs: [{ q: evil, a: 'Safe answer' }],
        items: [{ name: evil, url: 'https://example.com/' }],
      });
      expect(res.ok).toBe(true);
      expect(res.missing).toEqual([]);
      expect(res.json.toLowerCase()).not.toContain('</script>');
      expect(res.json).toContain('\\u003c/script\\u003e');
      expect(() => JSON.parse(res.json)).not.toThrow();
    }
    expect(safeJsonLdStringify({ a: '</script>' })).toContain('\\u003c/script\\u003e');
  });

  it('Pasted HTML with <script> or onerror NEVER executes via DOMParser', () => {
    let executed = false;
    globalThis.__seoXssCheck = () => { executed = true; };
    const malicious = `
      <!doctype html>
      <html>
        <head><title>Test</title></head>
        <body>
          <script>globalThis.__seoXssCheck && globalThis.__seoXssCheck();</script>
          <img src="x" onerror="globalThis.__seoXssCheck && globalThis.__seoXssCheck()" />
          <a href="#missing">Broken anchor</a>
          <a href="#">Placeholder</a>
        </body>
      </html>
    `;
    checkCanonical(malicious);
    const links = checkLinksStatic(malicious);
    runSeoAudit(malicious);
    expect(executed).toBe(false);
    expect(links.issues).toBe(1);
    expect(links.warnings).toBe(1);
    delete globalThis.__seoXssCheck;
  });

  it('IP Lookup detects 192.168.1.1 as private locally WITHOUT any network call', async () => {
    const fetchMock = vi.fn();
    expect(classifyPrivateIp('192.168.1.1')).toMatch(/Private/i);
    const res = await ipLookup('192.168.1.1', { fetchImpl: fetchMock });
    expect(res.ok).toBe(true);
    expect(res.isPrivate).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('DNS Lookup handles success, NXDOMAIN, HTTP 429 rate limit, and offline error', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ Status: 0, Answer: [{ name: 'example.com.', type: 1, TTL: 300, data: '93.184.216.34' }] }),
    });
    const ok = await dnsLookup('example.com', 'A', { fetchImpl: okFetch });
    expect(ok.ok).toBe(true);
    expect(ok.answers[0].data).toBe('93.184.216.34');

    const nxFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ Status: 3 }),
    });
    const nx = await dnsLookup('nonexistent.example', 'A', { fetchImpl: nxFetch });
    expect(nx.ok).toBe(false);
    expect(nx.nxdomain).toBe(true);

    const rlFetch = vi.fn().mockResolvedValue({ ok: false, status: 429 });
    const rl = await dnsLookup('example.com', 'A', { fetchImpl: rlFetch });
    expect(rl.ok).toBe(false);
    expect(rl.error).toMatch(/Rate limit/i);

    const offFetch = vi.fn().mockRejectedValue(new Error('Failed to fetch'));
    const off = await dnsLookup('example.com', 'A', { fetchImpl: offFetch });
    expect(off.ok).toBe(false);
    expect(off.offline).toBe(true);
  });

  it('IP Lookup handles success, not found, HTTP 429 rate limit, and offline error', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, ip: '8.8.8.8', country: 'United States', region: 'California', city: 'Mountain View', connection: { isp: 'Google LLC' }, timezone: { id: 'America/Los_Angeles' } }),
    });
    const ok = await ipLookup('8.8.8.8', { fetchImpl: okFetch });
    expect(ok.ok).toBe(true);
    expect(ok.isPrivate).toBe(false);
    expect(ok.service).toBe('ipwho.is');

    const nfFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: false, message: 'Invalid IP address' }),
    });
    const nf = await ipLookup('9.9.9.9', { fetchImpl: nfFetch });
    expect(nf.ok).toBe(false);
    expect(nf.error).toMatch(/Invalid IP/i);

    const rlFetch = vi.fn().mockResolvedValue({ ok: false, status: 429 });
    const rl = await ipLookup('8.8.8.8', { fetchImpl: rlFetch });
    expect(rl.ok).toBe(false);
    expect(rl.error).toMatch(/Rate limit/i);

    const offFetch = vi.fn().mockRejectedValue(new Error('Network down'));
    const off = await ipLookup('8.8.8.8', { fetchImpl: offFetch });
    expect(off.ok).toBe(false);
    expect(off.offline).toBe(true);
  });

  it('Meta helpers, escaping, ICO binary encoder, remote contracts, and studio registry', async () => {
    expect(escapeHtml('<script>"&\'</script>')).toBe('&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;');
    expect(escapeXml('a&b<c>')).toBe('a&amp;b&lt;c&gt;');
    expect(generateMetaTags({ title: 'A"B<C>' })).toContain('&quot;');
    expect(analyzeMetaTitle('WESTMERE TOOLS — Fast Local Browser Utilities Now').status).toBe('good');
    expect(analyzeMetaDescription('Explore focused browser tools for SEO, Image, PDF, and Text workflows with zero uploads and instant local processing.').hasCta).toBe(true);

    const fakePng = new Uint8Array([137, 80, 78, 71]);
    const ico = encodePngsToIco([{ size: 16, bytes: fakePng }]);
    expect(ico[2]).toBe(1); // ICO type byte

    expect(Object.keys(REMOTE_CONTRACTS)).toEqual(['redirect-checker', 'website-status-checker', 'website-screenshot']);
    const remote = await runRemoteTool('redirect-checker');
    expect(remote.ok).toBe(false);
    expect(remote.needsBackend).toBe(true);

    expect(getToolCountForStudio('seo-tools')).toBe(20);
    expect(getToolByStudioAndSlug('seo-tools', 'slug-generator')?.isCanonical).toBe(false);
    expect(getToolByStudioAndSlug('seo-tools', 'keyword-density-checker')?.isCanonical).toBe(false);
  });
});
