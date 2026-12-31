/**
 * Pure SEO generators & HTML-safety helpers.
 * All user input is escaped for HTML, XML, and JSON-LD (<script> breakout safe).
 */

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Safely serialize JSON-LD so values containing `</script>` or `<!--` never break out of <script>.
 */
export function safeJsonLdStringify(obj) {
  return JSON.stringify(obj, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Measure approximate SERP pixel width using Canvas 2D (with deterministic fallback in Node/Vitest).
 */
export function measureTextPx(text = '', font = '20px Arial, sans-serif') {
  const str = String(text || '');
  if (!str) return 0;
  if (typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      if (ctx && typeof ctx.measureText === 'function') {
        ctx.font = font;
        const w = ctx.measureText(str).width;
        if (w > 0) return Math.round(w);
      }
    } catch {}
  }
  // Approximate average Arial character width fallback for headless/non-canvas envs
  const fontSize = parseFloat(font) || 20;
  let units = 0;
  for (const ch of str) {
    if (/[iIlj1.,:;!|'’]/.test(ch)) units += 0.28;
    else if (/[mwMW@]/.test(ch)) units += 0.85;
    else if (/[A-Z]/.test(ch)) units += 0.66;
    else if (/\s/.test(ch)) units += 0.28;
    else units += 0.54;
  }
  return Math.round(units * fontSize);
}

export function analyzeMetaTitle(title = '', keyword = '') {
  const chars = Array.from(title).length;
  const px = measureTextPx(title, '20px Arial, sans-serif');
  const kw = keyword.trim().toLowerCase();
  const hasKeyword = kw ? title.toLowerCase().includes(kw) : null;
  const status =
    chars === 0 ? 'empty' : chars < 30 ? 'short' : chars <= 60 && px <= 600 ? 'good' : 'long';
  return { chars, px, status, hasKeyword, guideChars: '50–60 chars', guidePx: '~600 px' };
}

export function analyzeMetaDescription(desc = '', keyword = '') {
  const chars = Array.from(desc).length;
  const px = measureTextPx(desc, '14px Arial, sans-serif');
  const kw = keyword.trim().toLowerCase();
  const hasKeyword = kw ? desc.toLowerCase().includes(kw) : null;
  const hasCta = /\b(learn|discover|try|start|get|explore|download|compare|read|book|shop|contact|find)\b/i.test(desc);
  const status =
    chars === 0 ? 'empty' : chars < 70 ? 'short' : chars <= 160 && px <= 920 ? 'good' : 'long';
  return { chars, px, status, hasKeyword, hasCta, guideChars: '150–160 chars', guidePx: '~920 px' };
}

export function generateMetaTags(opts = {}) {
  const lines = ['<meta charset="UTF-8" />'];
  lines.push(`<meta name="viewport" content="${escapeHtml(opts.viewport || 'width=device-width, initial-scale=1.0')}" />`);
  if (opts.title) lines.push(`<title>${escapeHtml(opts.title)}</title>`);
  if (opts.description) lines.push(`<meta name="description" content="${escapeHtml(opts.description)}" />`);
  if (opts.robots) lines.push(`<meta name="robots" content="${escapeHtml(opts.robots)}" />`);
  if (opts.canonical) lines.push(`<link rel="canonical" href="${escapeHtml(opts.canonical)}" />`);

  if (opts.ogTitle || opts.title) lines.push(`<meta property="og:title" content="${escapeHtml(opts.ogTitle || opts.title)}" />`);
  if (opts.ogDescription || opts.description) {
    lines.push(`<meta property="og:description" content="${escapeHtml(opts.ogDescription || opts.description)}" />`);
  }
  lines.push(`<meta property="og:type" content="${escapeHtml(opts.ogType || 'website')}" />`);
  if (opts.canonical) lines.push(`<meta property="og:url" content="${escapeHtml(opts.canonical)}" />`);
  if (opts.ogImage) lines.push(`<meta property="og:image" content="${escapeHtml(opts.ogImage)}" />`);

  lines.push(`<meta name="twitter:card" content="${escapeHtml(opts.twitterCard || 'summary_large_image')}" />`);
  if (opts.ogTitle || opts.title) lines.push(`<meta name="twitter:title" content="${escapeHtml(opts.ogTitle || opts.title)}" />`);
  if (opts.ogDescription || opts.description) {
    lines.push(`<meta name="twitter:description" content="${escapeHtml(opts.ogDescription || opts.description)}" />`);
  }
  if (opts.ogImage) lines.push(`<meta name="twitter:image" content="${escapeHtml(opts.ogImage)}" />`);

  return lines.join('\n');
}

export function generateRobotsTxt({ groups = [], sitemap = '' } = {}) {
  const blocks = [];
  let blocksEntireSite = false;

  for (const g of groups) {
    const ua = (g.userAgent || '*').trim() || '*';
    const lines = [`User-agent: ${ua}`];
    for (const rule of g.allow || []) {
      const r = rule.trim();
      if (r) lines.push(`Allow: ${r}`);
    }
    for (const rule of g.disallow || []) {
      const r = rule.trim();
      if (r) {
        lines.push(`Disallow: ${r}`);
        if (ua === '*' && r === '/') blocksEntireSite = true;
      }
    }
    if (g.crawlDelay) lines.push(`Crawl-delay: ${Number(g.crawlDelay)}`);
    blocks.push(lines.join('\n'));
  }

  if (sitemap?.trim()) {
    blocks.push(`Sitemap: ${sitemap.trim()}`);
  }

  return { text: blocks.join('\n\n'), blocksEntireSite };
}

/**
 * Test whether a path is allowed or blocked by robots.txt rules (longest-match precedence).
 */
export function testRobotsPath(robotsTxt = '', targetPath = '/', userAgent = '*') {
  const path = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  const uaTarget = userAgent.toLowerCase();
  const rawLines = String(robotsTxt).split(/\r?\n/);

  const groups = [];
  let cur = null;
  for (const raw of rawLines) {
    const clean = raw.split('#')[0].trim();
    if (!clean) continue;
    const idx = clean.indexOf(':');
    if (idx < 0) continue;
    const key = clean.slice(0, idx).trim().toLowerCase();
    const val = clean.slice(idx + 1).trim();
    if (key === 'user-agent') {
      cur = { ua: val.toLowerCase(), rules: [] };
      groups.push(cur);
    } else if (cur && (key === 'allow' || key === 'disallow') && val) {
      cur.rules.push({ type: key, pattern: val });
    }
  }

  const matched = groups.filter((g) => g.ua === uaTarget);
  const active = matched.length ? matched : groups.filter((g) => g.ua === '*');

  const toRegex = (pat) => {
    const escaped = pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const anchored = pat.endsWith('$') ? `${escaped.slice(0, -2)}$` : escaped;
    return new RegExp(`^${anchored}`);
  };

  let best = null;
  for (const g of active) {
    for (const r of g.rules) {
      if (toRegex(r.pattern).test(path)) {
        if (!best || r.pattern.length > best.pattern.length || (r.pattern.length === best.pattern.length && r.type === 'allow')) {
          best = r;
        }
      }
    }
  }

  return {
    allowed: best ? best.type === 'allow' : true,
    matchedRule: best ? `${best.type === 'allow' ? 'Allow' : 'Disallow'}: ${best.pattern}` : 'No matching rule (allowed by default)',
  };
}

/**
 * Build XML sitemap(s) from URL list. Escapes XML entities and auto-splits
 * at 50,000 URLs or 50 MB uncompressed with a sitemap_index.xml file.
 */
export function generateSitemaps(rawUrls, { lastmod = '', changefreq = '', priority = '', baseUrl = 'https://example.com' } = {}) {
  const MAX_URLS = 50000;
  const MAX_BYTES = 50 * 1024 * 1024;
  const lines = Array.isArray(rawUrls) ? rawUrls : String(rawUrls || '').split(/[\r\n,]+/);

  const seen = new Set();
  const valid = [];
  const invalid = [];

  for (const raw of lines) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') {
        invalid.push(trimmed);
        continue;
      }
      const norm = u.href;
      if (!seen.has(norm)) {
        seen.add(norm);
        valid.push(norm);
      }
    } catch {
      invalid.push(trimmed);
    }
  }

  if (!valid.length) {
    return { ok: false, error: 'No valid http(s) URLs found.', invalid };
  }

  const header = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  const footer = '</urlset>\n';
  const extraTags =
    (lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>\n` : '') +
    (changefreq ? `    <changefreq>${escapeXml(changefreq)}</changefreq>\n` : '') +
    (priority ? `    <priority>${escapeXml(priority)}</priority>\n` : '');

  const files = [];
  let chunk = [];
  let chunkBytes = header.length + footer.length;

  const flush = () => {
    if (!chunk.length) return;
    const idx = files.length + 1;
    const name = valid.length <= MAX_URLS && files.length === 0 ? 'sitemap.xml' : `sitemap-${idx}.xml`;
    files.push({ name, content: `${header}${chunk.join('')}${footer}`, count: chunk.length });
    chunk = [];
    chunkBytes = header.length + footer.length;
  };

  for (const url of valid) {
    const entry = `  <url>\n    <loc>${escapeXml(url)}</loc>\n${extraTags}  </url>\n`;
    const entryBytes = entry.length; // ASCII/UTF-8 safe upper estimate
    if (chunk.length >= MAX_URLS || (chunk.length > 0 && chunkBytes + entryBytes > MAX_BYTES)) {
      flush();
    }
    chunk.push(entry);
    chunkBytes += entryBytes;
  }
  flush();

  // Rename first file if split into multiple files
  if (files.length > 1 && files[0].name === 'sitemap.xml') {
    files[0].name = 'sitemap-1.xml';
  }

  let indexXml = null;
  if (files.length > 1) {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const entries = files
      .map((f) => `  <sitemap>\n    <loc>${escapeXml(`${cleanBase}/${f.name}`)}</loc>${lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''}\n  </sitemap>`)
      .join('\n');
    indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`;
  }

  return {
    ok: true,
    totalUrls: valid.length,
    duplicatesRemoved: lines.map((l) => String(l || '').trim()).filter(Boolean).length - valid.length - invalid.length,
    invalid,
    files,
    indexXml,
  };
}

/**
 * Schema.org JSON-LD generator with required-field checks and safe script escaping.
 */
export function buildSchemaJsonLd(type, fields = {}) {
  const missing = [];
  const need = (key, label) => {
    if (!String(fields[key] || '').trim()) missing.push(label);
  };

  let data = { '@context': 'https://schema.org', '@type': type };

  switch (type) {
    case 'Organization':
      need('name', 'Name');
      need('url', 'URL');
      data = { ...data, name: fields.name || '', url: fields.url || '', ...(fields.logo ? { logo: fields.logo } : {}) };
      break;
    case 'LocalBusiness':
      need('name', 'Business name');
      need('address', 'Street address');
      data = {
        ...data,
        name: fields.name || '',
        ...(fields.url ? { url: fields.url } : {}),
        ...(fields.phone ? { telephone: fields.phone } : {}),
        address: { '@type': 'PostalAddress', streetAddress: fields.address || '', addressLocality: fields.city || '', addressCountry: fields.country || '' },
      };
      break;
    case 'Article':
      need('headline', 'Headline');
      need('author', 'Author');
      data = {
        ...data,
        headline: fields.headline || '',
        author: { '@type': 'Person', name: fields.author || '' },
        ...(fields.datePublished ? { datePublished: fields.datePublished } : {}),
        ...(fields.image ? { image: fields.image } : {}),
      };
      break;
    case 'Product':
      need('name', 'Product name');
      need('price', 'Price');
      data = {
        ...data,
        name: fields.name || '',
        description: fields.description || '',
        ...(fields.image ? { image: fields.image } : {}),
        offers: {
          '@type': 'Offer',
          price: fields.price || '',
          priceCurrency: fields.currency || 'USD',
          availability: 'https://schema.org/InStock',
        },
      };
      break;
    case 'FAQPage': {
      const pairs = (fields.faqs || []).filter((f) => f.q?.trim() && f.a?.trim());
      if (!pairs.length) missing.push('At least one Question & Answer');
      data = {
        ...data,
        mainEntity: pairs.map((f) => ({
          '@type': 'Question',
          name: f.q.trim(),
          acceptedAnswer: { '@type': 'Answer', text: f.a.trim() },
        })),
      };
      break;
    }
    case 'BreadcrumbList': {
      const items = (fields.items || []).filter((it) => it.name?.trim() && it.url?.trim());
      if (!items.length) missing.push('At least one breadcrumb item');
      data = {
        ...data,
        itemListElement: items.map((it, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: it.name.trim(),
          item: it.url.trim(),
        })),
      };
      break;
    }
    case 'Event':
      need('name', 'Event name');
      need('startDate', 'Start date');
      need('location', 'Location');
      data = {
        ...data,
        name: fields.name || '',
        startDate: fields.startDate || '',
        location: { '@type': 'Place', name: fields.location || '' },
        ...(fields.description ? { description: fields.description } : {}),
      };
      break;
    default:
      break;
  }

  const json = safeJsonLdStringify(data);
  const scriptTag = `<script type="application/ld+json">\n${json}\n</script>`;
  return { ok: true, data, json, scriptTag, missing };
}

/**
 * UTM Builder preserving existing query parameters AND #hash fragments.
 */
export function buildUtmUrl(rawUrl, { source = '', medium = '', campaign = '', term = '', content = '' } = {}) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: false, error: 'Enter a destination URL.' };

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Enter a valid absolute URL (including https://).' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are supported.' };
  }

  if (source.trim()) url.searchParams.set('utm_source', source.trim());
  if (medium.trim()) url.searchParams.set('utm_medium', medium.trim());
  if (campaign.trim()) url.searchParams.set('utm_campaign', campaign.trim());
  if (term.trim()) url.searchParams.set('utm_term', term.trim());
  if (content.trim()) url.searchParams.set('utm_content', content.trim());

  return { ok: true, url: url.toString() };
}

/**
 * Build a real binary .ico file wrapping one or more PNG buffers (Vista+ PNG-in-ICO spec).
 */
export function encodePngsToIco(pngEntries) {
  const count = pngEntries.length;
  const headerSize = 6 + count * 16;
  let totalSize = headerSize;
  for (const e of pngEntries) totalSize += e.bytes.byteLength;

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = ICO
  view.setUint16(4, count, true);

  let offset = headerSize;
  pngEntries.forEach((entry, i) => {
    const dir = 6 + i * 16;
    out[dir] = entry.size >= 256 ? 0 : entry.size;
    out[dir + 1] = entry.size >= 256 ? 0 : entry.size;
    out[dir + 2] = 0; // palette
    out[dir + 3] = 0; // reserved
    view.setUint16(dir + 4, 1, true); // planes
    view.setUint16(dir + 6, 32, true); // bpp
    view.setUint32(dir + 8, entry.bytes.byteLength, true);
    view.setUint32(dir + 12, offset, true);
    out.set(entry.bytes, offset);
    offset += entry.bytes.byteLength;
  });

  return out;
}
