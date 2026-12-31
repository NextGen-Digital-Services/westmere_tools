# WESTMERE TOOLS

> **Powerful tools. Simplified workflows.**

A fast, privacy-first browser tools platform organized into **8 studios** with **143 unique tools** (built with React 19, Vite, plain JSX, React Router, Framer Motion, Web Workers, and WebAssembly).

## Studios

| Studio | Route | Tools Shown | Highlights |
|---|---|---|---|
| **Image Studio** | `/image-tools` | 20 | Upscaler, Compressor, Resizer, Converter, BG Remover, Enhancer, Cropper, Rotator, HEIC, SVG, Passport Photos, Bulk & Social Resizer |
| **PDF Studio** | `/pdf-tools` | 18 | Merge, Split, Compress, Rotate, Delete, Extract, Reorder, PDF↔JPG/Word, Watermark, Page Numbers, Protect/Unlock (qpdf AES-256), Sign, Editor, Metadata Remover |
| **AI Studio** | `/ai-tools` | 20 | 15 BYOK text tools (Gemini/OpenAI), Resume Builder (no key), Image & Background Generators, Whisper Voice-to-Text, kokoro-js TTS + `/settings/api-keys` |
| **Developer Studio** | `/developer-tools` | 23 | JSON/CSV/XML/SQL, Base64/URL/HTML entities, JWT, UUID, Password, Hash, Regex (worker timeout), HTML/CSS/JS format/minify, Timestamp, QR, Color |
| **Text Studio** | `/text-tools` | 15 | Word/Char/Sentence (Hindi/Urdu RTL/emoji), Case, Dedupe, Spaces, Sort, Diff, Lorem, Slug, Keyword Density, Reading Time, Markdown↔HTML, Reverser |
| **SEO Studio** | `/seo-tools` | 20 | Meta/SERP/Tags, Robots.txt, Sitemap (50k split), Schema JSON-LD, OG, UTM (bulk CSV), Favicon ICO ZIP, Canonical/Links/Audit, DoH DNS, IP Lookup + 3 documented `Needs backend` contracts |
| **Business Studio** | `/business-tools` | 17 | Invoice, Quotation, PO (A4 multi-page PDF), GST, Margin, Discount, %, EMI, Salary, Age, Date Diff, Time Zone, Currency, UPI QR, Business Card, Barcode, Expenses |
| **Creator Studio** | `/creator-tools` | 15 | Self-hosted `ffmpeg.wasm` video/GIF/audio tools, Audio Trimmer, Whisper Subtitle Generator (SRT/VTT), YT Thumbnail Resizer/Downloader, IG 3:4 Grid Maker, Bio/Tags/Text |

## Quick Start

```bash
npm install
npm run dev       # http://localhost:5173
npm run test      # Vitest unit tests
npm run build     # generates sitemap/robots, builds Vite bundle, prerenders route meta HTML
npm run preview   # preview dist/ locally
npm run test:e2e  # Playwright E2E regression tests
```

## Architecture

- `src/config/studios.js` & `src/config/tools.js` — single registry driving routes, navigation, search, counts, and SEO metadata.
- `src/engines/<category>/` — pure browser logic (no React).
- `src/services/processor.js` — unified processing facade.
- `src/services/ai/` — modular Gemini & OpenAI REST adapters (BYOK, zero hardcoded models or keys).
- `src/services/remote.js` — documented backend contracts for CORS-blocked SEO tools (no mock data).
- `public/pdfjs/`, `public/qpdf/`, `public/ffmpeg/` — self-hosted WebAssembly cores.
- `scripts/generate-seo.mjs` & `scripts/prerender-meta.mjs` — build-time `sitemap.xml`, `robots.txt`, and per-route prerendered HTML metadata.

## Documentation

- [TOOLS_STATUS.md](TOOLS_STATUS.md) — per-tool status (`Working`, `Needs API key`, `Needs backend`), test coverage, and known limits.
- [LICENSES.md](LICENSES.md) — third-party licences with **AGPL-3.0 / GPL-2.0+ / LGPL-3.0** commercial-use flags.
- [QA_REPORT.md](QA_REPORT.md) — Phase 8 full QA inventory, bug log, cross-cutting audits, and launch verdict.
- [BACKEND_PLAN.md](BACKEND_PLAN.md) — future optional backend architecture plan.

## Deployment (Vercel)

Configured in `vercel.json` with SPA rewrites, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless`, `Referrer-Policy: no-referrer`, and `X-Content-Type-Options: nosniff`.
