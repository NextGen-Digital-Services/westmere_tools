# WESTMERE TOOLS — Licences & Commercial-Use Flags

This file tracks every third-party library, WebAssembly binary, and runtime AI model used in WESTMERE TOOLS, highlighting copyleft licences (AGPL / GPL / LGPL) that restrict commercial or closed-source redistribution.

## Copyleft / Restricted Licences (Action Required for Commercial Use)

| Package / Component | Licence | Isolation / Notes |
|---|---|---|
| **`@imgly/background-removal`** | **AGPL-3.0** | **RESTRICTIVE.** Commercial SaaS or closed-source redistribution requires AGPL-3.0 compliance (releasing source code of modifications) or obtaining a commercial licence from IMG.LY. Isolated in `src/engines/image/bgRemove.js`. |
| **`heic-to`** | **LGPL-3.0** | **Weak copyleft.** Bundles libheif/libde265 compiled to WASM. Commercial distributors must satisfy LGPL-3.0 obligations for those components. Isolated in `src/engines/image/heic.js`. |
| **`@ffmpeg/core` (self-hosted in `public/ffmpeg/`)** | **GPL-2.0+ / LGPL-2.1+ (check build flags!)** | **RESTRICTIVE IF GPL CODECS ENABLED.** Standard `@ffmpeg/core` builds include `libx264` / `libx265` / `libmp3lame` — confirm GPL-2.0+ compliance (distributing complete corresponding source or using a custom LGPL-only build) before proprietary commercial distribution. Self-hosted locally (`public/ffmpeg/ffmpeg-core.js` + `.wasm`). |
| **`@ffmpeg/ffmpeg`, `@ffmpeg/util`** | MIT | JavaScript wrapper for `ffmpeg.wasm` Web Worker (does not relicense FFmpeg codecs inside `@ffmpeg/core`). |

## Permissive Libraries & Models (Currently Installed)

| Package / Model | Licence | Category |
|---|---|---|
| `react`, `react-dom`, `react-router-dom` | MIT | Core UI |
| `vite`, `@vitejs/plugin-react` | MIT | Build |
| `framer-motion` | MIT | Animations |
| `lucide-react` | ISC | Icons |
| `comlink` | Apache-2.0 | Web Worker RPC |
| `pica` | MIT | Image resampling |
| `upscaler`, `@upscalerjs/esrgan-slim` | MIT | ESRGAN upscaling |
| `@tensorflow/tfjs` | Apache-2.0 | ML runtime (UpscalerJS) |
| `onnxruntime-web` | MIT | ONNX Runtime (LaMa) |
| `pdf-lib` | MIT | PDF generation |
| `jszip` | MIT (or GPL-3.0 dual; MIT elected) | ZIP export |
| `dompurify` | MPL-2.0 / Apache-2.0 (dual; Apache-2.0 elected) | SVG/HTML sanitization |
| `imagetracerjs` | Unlicense | Vector tracing |
| `@jsquash/jpeg`, `@jsquash/png`, `@jsquash/webp`, `@jsquash/avif` | Apache-2.0 | WASM image codecs |
| `@mediapipe/tasks-vision` + BlazeFace model | Apache-2.0 | Face detection (Passport Photo Maker) |
| `Carve/LaMa-ONNX` (runtime download from Hugging Face) | Apache-2.0 | Object removal weights (cached in IndexedDB) |
| `papaparse` (5.7.2) | MIT | CSV parsing (Developer Studio) |
| `js-beautify` (2.1.0) | MIT | HTML formatter (Developer Studio) |
| `csso` (5.0.5) | MIT | CSS minifier (Developer Studio) |
| `terser` (5.51.4) | BSD-2-Clause | JS minifier (Developer Studio) |
| `qrcode` (1.5.4) | MIT | QR code generator (Developer Studio) |
| `sql-formatter` (15.10.1) | MIT | SQL formatter (Developer Studio) |
| `diff` / jsdiff (10.0.1) | BSD-3-Clause | Text diff checker (Text Studio) |
| `marked` (18.4.5) | MIT | Markdown to HTML (Text Studio) |
| `turndown` (7.2.5) | MIT | HTML to Markdown (Text Studio) |
| `spark-md5` (3.0.2) | MIT (or WTFPL dual; MIT elected) | MD5 hashing (Developer Studio) |
| `decimal.js` (10.6.0) | MIT | Exact decimal money math (Business Studio) |
| `jsbarcode` (3.12.3) | MIT | Barcode generator (Business Studio) |
| `html2canvas` (1.4.1) | MIT | Browser-shaped A4 PDF export (Business Studio) |
| `pdfjs-dist` (6.5.438) | Apache-2.0 | PDF rendering, thumbnails, text extraction (bundled worker/cMaps/fonts) |
| `@pdf-lib/fontkit` (1.1.1) | MIT | Custom font embedding support for `pdf-lib` |
| `@neslinesli93/qpdf-wasm` (0.3.1) / qpdf | ISC (wrapper) / Apache-2.0 (qpdf) | AES-256 encrypt, decrypt, lossless optimise, repair |
| `docx` (9.23.0) | MIT | Word `.docx` generation (PDF to Word) |
| `docx-preview` (0.4.1) | Apache-2.0 | Word `.docx` rendering (Word to PDF) |
| `tesseract.js` (7.0.0) | Apache-2.0 | On-device OCR (`eng`, `hin`, `urd`) |
| `fflate` (0.8.4) | MIT | Fast ZIP packaging (PDF & SEO Studios) |
| `@huggingface/transformers` | Apache-2.0 | In-browser Whisper ONNX transcription (AI Studio) |
| `kokoro-js` + `Kokoro-82M-v1.0-ONNX` | Apache-2.0 | In-browser English TTS WAV synthesis (AI Studio) |
| `Xenova/whisper-tiny(.en)` / `whisper-base` (runtime download) | MIT | OpenAI Whisper weights (ONNX cached in browser) |
| `vitest`, `jsdom`, `@playwright/test` | MIT / Apache-2.0 | Testing (devDependencies only) |

## External Public Lookup Services (SEO & Business Studios)

These tools contact third-party HTTPS endpoints directly from the user's browser (no proxy or backend). Review each provider's current terms before high-volume commercial deployment:

| Service | Used By | Notes / Commercial Terms |
|---|---|---|
| **Cloudflare DNS-over-HTTPS** (`cloudflare-dns.com`) | DNS Lookup | Public JSON DoH endpoint; subject to Cloudflare rate limits and service terms. |
| **Google Public DNS DoH** (`dns.google`) | DNS Lookup | Public JSON DoH endpoint; subject to Google Public DNS terms and rate limits. |
| **`ipwho.is` / IPWho** (`https://ipwho.is/`) | IP Lookup | Free tier supports CORS and reportedly allows commercial use on current free plans with daily request caps (no SLA/support; returns HTTP 429 when exceeded). Confirm current official terms at `ipwho.is` / `ipwhois.io` before commercial launch. Private/reserved IPs (e.g. `192.168.1.1`) are checked locally with zero network call. |
| **`open.er-api.com`** (ExchangeRate-API open access) | Currency Converter | Free indicative exchange rates cached locally with attribution and rate date. |
