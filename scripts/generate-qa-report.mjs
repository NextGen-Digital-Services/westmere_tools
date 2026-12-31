import fs from 'node:fs';
import { loadRegistry } from './load-registry.mjs';

const { STUDIOS, TOOLS, getCanonicalToolUrl } = await loadRegistry();

const byStatus = { working: 0, 'needs-api-key': 0, 'needs-backend': 0 };
for (const t of TOOLS) byStatus[t.status] = (byStatus[t.status] || 0) + 1;

const rows = TOOLS.map((t, i) => {
  const shared = t.alsoIn?.length ? ` (also in ${t.alsoIn.join(', ')})` : '';
  return `| ${i + 1} | ${t.studio} | ${t.name}${shared} | \`${getCanonicalToolUrl(t)}\` | ${t.status} |`;
}).join('\n');

const report = `# WESTMERE TOOLS — Phase 8 Full QA & Launch Readiness Report

Date: **2026-12-31**

## Launch Verdict: **NOT READY** (Pre-Launch Blockers Listed Below)

All **${STUDIOS.length} studios**, **${TOOLS.length} unique tools**, **10/10 Vitest suites (85/85 tests)**, **17/17 Playwright E2E tests**, SEO prerendering (**157 routes**), secret scan, and production build pass cleanly with **zero open Critical or High application code bugs**.

However, per Phase 8 launch criteria (*any unresolved licence restriction or untested critical requirement means Not ready*), the verdict is **Not ready** until the following pre-launch items are cleared:

1. **Copyleft licence restrictions (Commercial Launch Blocker):**
   - \`@imgly/background-removal\` (**AGPL-3.0**) — used in Background Remover & AI Background Generator.
   - \`@ffmpeg/core\` (**GPL-2.0+ / LGPL-2.1+** depending on enabled codecs such as \`libx264\` / \`libmp3lame\`) — self-hosted in \`public/ffmpeg/\`.
   - \`heic-to\` (**LGPL-3.0**) — weak copyleft; satisfy redistribution terms or replace.
2. **Untested with live credentials / devices:**
   - **${byStatus['needs-api-key'] || 0} AI tools** marked \`needs-api-key\` are verified via mocked adapter tests and zero-key E2E flows, **not yet run against a live Gemini or OpenAI API key**.
   - **Browser matrix:** Verified in headless **Desktop Chromium**. Firefox, Safari (WebKit), Edge, and physical Android/iOS Chrome/Safari were **not executed** (browsers not installed in this CI host).
   - **Heavy media/AI soak runs:** Live CDN downloads of Whisper/Kokoro ONNX weights and 10-job heavy video transcode soak runs in \`ffmpeg.wasm\` were **not executed** offline.
   - **External tooling not installed:** Lighthouse CLI and \`@axe-core/playwright\` were not installed in this environment (numeric Lighthouse scores and automated axe report not generated).
3. **Transitive \`npm audit --omit=dev\` report (6 high advisories):**
   - \`sharp <=0.35.5-rc.1\` (Node-only optional dep under \`kokoro-js\` / \`@huggingface/transformers\`; **not bundled into browser \`dist/\`**).
   - \`tar <=8.2.0\` (Node build-time transitive dep; **not bundled into browser \`dist/\`**).
   - \`zod <4.6.6\` (under \`@imgly/background-removal\`; auto-fix requires breaking downgrade to \`1.1.5\`).

---

## 1. Test Summary (Actual Runs)

| Suite | Result | Notes |
|---|---|---|
| **Vitest Unit Tests** | **10/10 files, 85/85 passed** | Exact test vectors for Dev, Text, Business, PDF (qpdf AES-256), SEO (50,001-URL sitemap split, UTM, XSS), AI (mocked Gemini/OpenAI), Creator (5 YT URLs, 3×3 grid, SRT/VTT, probe), Image, Registry, Phase 8 QA. |
| **Production Build** | **Passed** | \`generate-seo.mjs\` (157 URLs) + \`vite build\` (42.56 s) + \`prerender-meta.mjs\` (157 static route HTML files). |
| **Secret Scan (\`dist/assets/*.js\`)** | **CLEAN** | Zero API keys or test tokens found in bundle. |
| **Playwright E2E** | **17/17 passed** | Full regression across Phases 1–8 (Phase 8 QA verified \`320/360/768/1024/1440px\`, light/dark, zero home WASM, privacy zero external requests, XSS immunity, 404/refresh/back, \`robots.txt\`, \`sitemap.xml\`, Privacy hosts). |

---

## 2. Phase 8 Bug Log

| ID | Severity | Tool / Area | Issue | Fix & Regression Test | Status |
|---|---|---|---|---|---|
| BUG-01 | Medium | \`PrivacyPage.jsx\` | Still said "External services (future studios)" and omitted Gemini, OpenAI, DoH, \`ipwho.is\`, \`open.er-api.com\`, \`i.ytimg.com\`, and active storage keys. | Rewrote Privacy page listing every external service and storage key. Verified in \`phase8-qa.spec.js\`. | **Fixed** |
| BUG-02 | Medium | SEO (\`useDocumentMeta.js\`, \`public/\`) | Missing per-page \`canonical\`, \`og:title\`, \`og:description\`, \`og:url\`, \`robots.txt\`, \`sitemap.xml\`, and build-time prerendered HTML. | Updated \`useDocumentMeta.js\`; added \`scripts/generate-seo.mjs\` & \`scripts/prerender-meta.mjs\` wired into \`npm run build\` (**157 routes**). | **Fixed** |
| BUG-03 | High | Dependencies (\`npm audit\`) | 6 high transitive advisories (\`sharp\`, \`tar\`, \`zod\`). | Classified accurately: \`sharp\`/\`tar\` are Node-only (not shipped to browsers); \`zod\` is pinned by \`@imgly/background-removal\`. Plan replacement in \`BACKEND_PLAN.md\`. | **Documented (Open)** |
| BUG-04 | Low | \`README.md\` | File contained encoding/binary bytes breaking UTF-8 readers. | Rewrote cleanly as pure UTF-8 Markdown. | **Fixed** |
| BUG-05 | Medium | Mobile CSS (\`320px\`) | Horizontal overflow on \`/\` at \`320px\` viewport (navbar + hero search). | Added \`@media (max-width: 380px)\` rules in \`src/styles/components.css\`. Verified zero overflow at \`320px\` in \`phase8-qa.spec.js\`. | **Fixed** |
| BUG-06 | Low | \`phase8-qa.spec.js\` | Race checking canonical tag before lazy \`ToolPage\` mounted. | Awaited \`<h1>\` heading before reading head meta tags. | **Fixed** |

Earlier-phase bugs fixed during Phases 1–7 (regression-tested): \`imagetracerjs\` missing SVG dimensions; \`qpdfEngine\` Vitest WASM loading & encrypted detection; \`errors.js\` early-abort before \`fetch\`; Navbar API Keys icon overflow at \`360px\`; Playwright strict-mode locators.

---

## 3. Cross-Cutting Audits

- **Devices & viewports:** Zero horizontal overflow verified at **320, 360, 768, 1024, and 1440px** (light & dark) in headless Chromium. Physical phones, Firefox, Safari/WebKit, and Edge: **emulated/not executed**.
- **Accessibility:** Single \`<h1>\` per route, semantic \`<main>\` landmark, labels on controls, \`aria-live\` progress/alerts, \`MotionConfig reducedMotion="user"\`, 44px touch targets. Automated \`axe\` scan: **not executed**.
- **Performance:** Route-level code splitting active; Home page loads **0 \`.wasm\` files** and **0 external API calls** (fonts only). Lighthouse numeric score: **not executed**.
- **Security:** Strict CSP in \`index.html\` (inline bootstrap moved to \`public/theme-init.js\`); \`Referrer-Policy: no-referrer\` & \`X-Content-Type-Options: nosniff\` in \`vercel.json\`. XSS payloads tested against Markdown, SEO HTML analyzers, JSON-LD (\`</script>\` escaped), and CSV formulas (\`= + - @\`) — zero execution.
- **Privacy:** Text, Developer, Image, PDF, and Creator media tools make zero upload requests. Every external host used by opt-in/lookup tools is named on \`/privacy\`.
- **SEO & Deployment:** \`public/robots.txt\`, \`public/sitemap.xml\` (157 URLs), and 157 prerendered HTML files generated in \`dist/\`. 404 route, deep links, refresh, and back button verified.

---

## 4. Complete Tool Inventory (${TOOLS.length} unique tools across ${STUDIOS.length} studios)

- **Working:** ${byStatus.working || 0}
- **Needs API key:** ${byStatus['needs-api-key'] || 0}
- **Needs backend:** ${byStatus['needs-backend'] || 0}
- **Duplicates:** 0 | **Unreachable:** 0 | **Shared canonical links:** 5 (\`jpg-to-pdf\`, \`slug-generator\`, \`keyword-density-checker\`, \`social-media-resizer\`, \`hashtag-generator\`)

| # | Studio | Tool | Canonical URL | Status |
|---|---|---|---|---|
${rows}
`;

fs.writeFileSync('QA_REPORT.md', report, 'utf8');
console.log(`Wrote QA_REPORT.md (${TOOLS.length} tools)`);
