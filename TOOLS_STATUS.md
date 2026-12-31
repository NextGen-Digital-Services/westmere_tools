# WESTMERE TOOLS — Tool Status Matrix

Last updated: **2026-12-31** (Phase 1 complete)

Legend:
- **Working** — Implemented and verified locally in the browser with real outputs.
- **Needs API key** — Requires the user's own Gemini or OpenAI key stored in browser settings (Phase 6).
- **Needs backend** — Requires a server or third-party API to run honestly without faking results (Phase 5).
- **Planned (Phase N)** — Scheduled for a later build phase; no stub or fake output exists.

## Image Studio (`/image-tools`) — Phase 1

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| AI Image Upscaler | `/image-tools/ai-image-upscaler` | Working | 2026-12-31 (route/build) | ESRGAN Slim 2×/4×; blocks outputs exceeding browser canvas limit (16 MP iOS / 64 MP desktop). |
| Image Compressor | `/image-tools/image-compressor` | Working | 2026-12-31 (E2E PNG→WebP + corrupt file) | AVIF encoding is slow in WASM; PNG is lossless so Target KB cannot shrink PNG below lossless size. |
| Image Resizer | `/image-tools/image-resizer` | Working | 2026-12-31 (unit + E2E 50%→100×100) | Rejects outputs exceeding safe browser canvas limits. |
| Image Converter | `/image-tools/image-converter` | Working | 2026-12-31 (route/build) | Transparency flattened onto chosen colour for JPG; AVIF slower than WebP/JPG. |
| Background Remover | `/image-tools/background-remover` | Working | 2026-12-31 (route/build) | Uses `@imgly/background-removal` (**AGPL-3.0**, isolated in `src/engines/image/bgRemove.js`). First run downloads ~20–40 MB model. |
| AI Image Enhancer | `/image-tools/ai-image-enhancer` | Working | 2026-12-31 (route/build) | Preview runs on scaled copy (max 680 px); optional ESRGAN 2× pass obeys canvas limits. |
| Image Cropper | `/image-tools/image-cropper` | Working | 2026-12-31 (E2E crop) | EXIF-aware; extracts original pixels without resampling. |
| Image Rotator | `/image-tools/image-rotator` | Working | 2026-12-31 (E2E +90°) | Free angles resample pixels; transparent corners require PNG/WebP. |
| HEIC to JPG | `/image-tools/heic-to-jpg` | Working | 2026-12-31 (route/build) | Uses `heic-to` (**LGPL-3.0**). Multi-frame bursts decode primary frame. |
| WebP to PNG | `/image-tools/webp-to-png` | Working | 2026-12-31 (route/build) | Animated WebP exports first frame. |
| PNG to JPG | `/image-tools/png-to-jpg` | Working | 2026-12-31 (route/build) | Flattens alpha onto chosen background colour. |
| JPG to PDF | `/image-tools/jpg-to-pdf` (also listed in `/pdf-tools`) | Working | 2026-12-31 (E2E PDF) | WebP/AVIF transcoded to PNG inside PDF; large batches use high memory. |
| SVG to PNG | `/image-tools/svg-to-png` | Working | 2026-12-31 (unit + E2E external ref block) | External URLs, scripts, and `<foreignObject>` intentionally blocked. |
| PNG to SVG | `/image-tools/png-to-svg` | Working | 2026-12-31 (E2E trace) | Best for logos and flat art, not photos. |
| Photo Restoration | `/image-tools/photo-restoration` | Working | 2026-12-31 (route/build) | No face reconstruction or colourisation; brush inpainting + fade/cast/denoise. |
| AI Object Remover | `/image-tools/ai-object-remover` | Working | 2026-12-31 (route/build) | First run downloads LaMa ONNX (~200 MB) from Hugging Face; local patch fallback available offline. |
| Passport Photo Maker | `/image-tools/passport-photo-maker` | Working | 2026-12-31 (unit mmToPx + route/build) | Always verify official government specs; MediaPipe auto-align falls back to manual sliders. |
| Bulk Image Resizer | `/image-tools/bulk-image-resizer` | Working | 2026-12-31 (route/build) | Soft limit of 50 files per batch. |
| Social Media Resizer | `/image-tools/social-media-resizer` (also listed in `/creator-tools`) | Working | 2026-12-31 (route/build) | Crop mode centres automatically; use Image Cropper for custom framing. |
| Image Watermark Remover | `/image-tools/watermark-remover` | Working | 2026-12-31 (E2E permission gate) | Requires ownership/permission checkbox; no automatic stock-watermark removal. |

## Upcoming Studios (Phases 2–7)

| Studio | Route | Planned Phase |
|---|---|---|
| Developer Studio | `/developer-tools` | Phase 2 |
| Text Studio | `/text-tools` | Phase 2 |
| Business Studio | `/business-tools` | Phase 3 |
| PDF Studio | `/pdf-tools` | Phase 4 (`jpg-to-pdf` already live via canonical `/image-tools/jpg-to-pdf`) |
| SEO Studio | `/seo-tools` | Phase 5 |
| AI Studio | `/ai-tools` | Phase 6 |
| Creator Studio | `/creator-tools` | Phase 7 (`social-media-resizer` already live via canonical `/image-tools/social-media-resizer`) |
