/**
 * Pasted-HTML SEO analyzers (strictly via DOMParser — NEVER executes scripts or injects into live DOM).
 */

function parseHtmlSafe(html = '') {
  const parser = new DOMParser();
  return parser.parseFromString(String(html || ''), 'text/html');
}

// 1. Canonical Checker
export function checkCanonical(html, pageUrl = '') {
  const doc = parseHtmlSafe(html);
  const allLinks = [...doc.querySelectorAll('link[rel]')].filter((el) =>
    (el.getAttribute('rel') || '').toLowerCase().split(/\s+/).includes('canonical')
  );
  const headLinks = allLinks.filter((el) => el.closest('head'));
  const issues = [];

  if (allLinks.length === 0) {
    issues.push({ severity: 'fail', message: 'No canonical tag found.', fix: 'Add <link rel="canonical" href="https://…" /> inside <head>.' });
  }
  if (allLinks.length > 1) {
    issues.push({ severity: 'fail', message: `Multiple canonical tags found (${allLinks.length}).`, fix: 'Keep exactly one canonical tag per page.' });
  }

  const details = allLinks.map((el) => {
    const href = (el.getAttribute('href') || '').trim();
    const inHead = Boolean(el.closest('head'));
    if (!inHead) {
      issues.push({ severity: 'warning', message: `Canonical "${href}" is outside <head>.`, fix: 'Move canonical links inside <head>.' });
    }
    if (!href) {
      issues.push({ severity: 'fail', message: 'Canonical tag has an empty href.', fix: 'Set an absolute HTTPS URL.' });
    } else if (!/^https?:\/\//i.test(href)) {
      issues.push({ severity: 'warning', message: `Canonical "${href}" is relative.`, fix: 'Use a full absolute HTTPS URL.' });
    } else if (/^http:\/\//i.test(href)) {
      issues.push({ severity: 'warning', message: `Canonical "${href}" uses insecure HTTP.`, fix: 'Switch canonical URL to HTTPS.' });
    }
    if (pageUrl.trim() && href && /^https?:\/\//i.test(href)) {
      try {
        const a = new URL(href).href.replace(/\/+$/, '');
        const b = new URL(pageUrl.trim()).href.replace(/\/+$/, '');
        if (a !== b) {
          issues.push({ severity: 'warning', message: `Canonical "${href}" does not match entered URL "${pageUrl.trim()}".`, fix: 'Confirm this page intentionally points to another canonical URL.' });
        }
      } catch {}
    }
    return { href, inHead };
  });

  return { count: allLinks.length, headCount: headLinks.length, details, issues };
}

// 2. Broken Link Checker (static HTML only — does NOT fetch external URLs)
export function checkLinksStatic(html, baseUrl = '') {
  const doc = parseHtmlSafe(html);
  const ids = new Set([...doc.querySelectorAll('[id]')].map((el) => el.getAttribute('id')).filter(Boolean));
  const anchors = [...doc.querySelectorAll('a')];
  const links = [];

  for (const el of anchors) {
    const href = el.getAttribute('href');
    const text = (el.textContent || '').trim().slice(0, 80) || '(no anchor text)';
    let status = 'unchecked';
    let note = 'External/live link not verified (browser cannot crawl target).';

    if (href === null || href.trim() === '') {
      status = 'issue';
      note = 'Empty or missing href attribute.';
    } else {
      const h = href.trim();
      if (h === '#') {
        status = 'warning';
        note = 'Placeholder "#" link.';
      } else if (h.startsWith('#')) {
        const targetId = h.slice(1);
        if (ids.has(targetId)) {
          status = 'ok';
          note = 'In-page anchor found in HTML.';
        } else {
          status = 'issue';
          note = `Missing in-page anchor id="${targetId}".`;
        }
      } else if (/^javascript:/i.test(h)) {
        status = 'warning';
        note = 'javascript: link is not crawlable.';
      } else if (/^(mailto:|tel:)/i.test(h)) {
        status = 'ok';
        note = 'Contact protocol link.';
      } else if (/^http:\/\//i.test(h)) {
        status = 'warning';
        note = 'Insecure HTTP link (external status not verified).';
      } else {
        try {
          new URL(h, baseUrl || 'https://example.com');
        } catch {
          status = 'issue';
          note = 'Malformed URL.';
        }
      }
    }

    links.push({ href: href ?? '', text, status, note });
  }

  return {
    total: links.length,
    issues: links.filter((l) => l.status === 'issue').length,
    warnings: links.filter((l) => l.status === 'warning').length,
    links,
  };
}

// 3. SEO Audit (transparent pass/warning/fail scoring formula)
export function runSeoAudit(html, pageUrl = '') {
  const doc = parseHtmlSafe(html);
  const findings = [];
  const add = (check, status, detail, fix) => findings.push({ check, status, detail, fix });

  const title = (doc.querySelector('title')?.textContent || '').trim();
  if (!title) add('Title', 'fail', 'Missing <title> tag.', 'Add a concise descriptive <title> (50–60 chars).');
  else if (title.length < 30 || title.length > 65) add('Title', 'warning', `${title.length} chars (guide: 50–60).`, 'Refine title length for cleaner SERP display.');
  else add('Title', 'pass', `${title.length} chars.`, 'No action needed.');

  const desc = (doc.querySelector('meta[name="description" i]')?.getAttribute('content') || '').trim();
  if (!desc) add('Meta Description', 'fail', 'Missing meta description.', 'Add a clear summary (150–160 chars).');
  else if (desc.length < 70 || desc.length > 165) add('Meta Description', 'warning', `${desc.length} chars (guide: 150–160).`, 'Tighten or expand description to fit snippet.');
  else add('Meta Description', 'pass', `${desc.length} chars.`, 'No action needed.');

  const h1s = [...doc.querySelectorAll('h1')];
  if (h1s.length === 0) add('H1 Heading', 'fail', 'No <h1> found.', 'Add one clear main <h1> heading.');
  else if (h1s.length > 1) add('H1 Heading', 'warning', `${h1s.length} <h1> tags found.`, 'Usually keep one primary <h1> per page.');
  else add('H1 Heading', 'pass', 'One <h1> found.', 'No action needed.');

  const imgs = [...doc.querySelectorAll('img')];
  const missingAlt = imgs.filter((img) => !img.hasAttribute('alt')).length;
  if (imgs.length > 0 && missingAlt > 0) add('Image Alt Text', 'warning', `${missingAlt}/${imgs.length} images missing alt attribute.`, 'Add descriptive alt text (or alt="" for decorative images).');
  else add('Image Alt Text', 'pass', imgs.length ? `All ${imgs.length} images have alt attributes.` : 'No images found.', 'No action needed.');

  const canonical = checkCanonical(html, pageUrl);
  if (canonical.issues.some((i) => i.severity === 'fail')) add('Canonical', 'fail', canonical.issues[0].message, canonical.issues[0].fix);
  else if (canonical.issues.length) add('Canonical', 'warning', canonical.issues[0].message, canonical.issues[0].fix);
  else add('Canonical', 'pass', canonical.details[0]?.href || 'Present.', 'No action needed.');

  const robots = (doc.querySelector('meta[name="robots" i]')?.getAttribute('content') || '').toLowerCase();
  if (robots.includes('noindex')) add('Robots Meta', 'warning', `Contains noindex (${robots}).`, 'Confirm you intentionally want this page excluded from search.');
  else add('Robots Meta', 'pass', robots || 'Default (index, follow).', 'No action needed.');

  const viewport = doc.querySelector('meta[name="viewport" i]');
  add('Viewport', viewport ? 'pass' : 'fail', viewport ? 'Viewport meta tag present.' : 'Missing viewport meta tag.', viewport ? 'No action needed.' : 'Add <meta name="viewport" content="width=device-width, initial-scale=1.0" />.');

  const lang = doc.documentElement?.getAttribute('lang') || '';
  add('HTML Lang', lang ? 'pass' : 'warning', lang ? `lang="${lang}"` : 'Missing lang attribute on <html>.', lang ? 'No action needed.' : 'Add lang="en" (or appropriate locale) on <html>.');

  const ogTitle = doc.querySelector('meta[property="og:title" i]');
  const ogImg = doc.querySelector('meta[property="og:image" i]');
  add('Open Graph', ogTitle && ogImg ? 'pass' : 'warning', ogTitle && ogImg ? 'og:title and og:image present.' : 'Incomplete Open Graph tags.', 'Add og:title, og:description, and og:image.');

  const ldScripts = [...doc.querySelectorAll('script[type="application/ld+json" i]')];
  let ldBad = 0;
  for (const s of ldScripts) {
    try { JSON.parse(s.textContent || ''); } catch { ldBad++; }
  }
  if (ldBad > 0) add('Structured Data', 'fail', `${ldBad} invalid JSON-LD block(s).`, 'Fix JSON syntax inside script[type="application/ld+json"].');
  else add('Structured Data', ldScripts.length ? 'pass' : 'warning', ldScripts.length ? `${ldScripts.length} valid JSON-LD block(s).` : 'No JSON-LD found.', ldScripts.length ? 'No action needed.' : 'Consider adding relevant Schema.org markup.');

  const linkCheck = checkLinksStatic(html, pageUrl);
  add('Links', linkCheck.issues ? 'warning' : 'pass', `${linkCheck.total} links (${linkCheck.issues} static issue(s); live status not checked).`, linkCheck.issues ? 'Fix empty/malformed/missing anchor links.' : 'No static link issues.');

  const bodyClone = doc.body?.cloneNode(true);
  if (bodyClone) {
    bodyClone.querySelectorAll('script, style, noscript').forEach((n) => n.remove());
  }
  const text = (bodyClone?.textContent || '').replace(/\s+/g, ' ').trim();
  const wordCount = text ? text.split(' ').length : 0;
  add('Word Count', wordCount >= 100 ? 'pass' : 'warning', `${wordCount} visible words.`, wordCount >= 100 ? 'No action needed.' : 'Ensure the page covers the topic thoroughly.');

  // Transparent score: pass = 1, warning = 0.5, fail = 0
  const points = findings.reduce((s, f) => s + (f.status === 'pass' ? 1 : f.status === 'warning' ? 0.5 : 0), 0);
  const score = Math.round((points / findings.length) * 100);

  return { score, findings, wordCount, formula: 'Score = round(((passes × 1 + warnings × 0.5) ÷ totalChecks) × 100)' };
}
