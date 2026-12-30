# PixelKit — On-Device Image Tools Platform

PixelKit is a frontend-only image processing platform with **20 real browser-based tools**. No login, no payments, no server uploads — every file stays on the user's device.

## Quick start

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Deployment (Vercel)

`vercel.json` is preconfigured with:
- **SPA rewrites** (`/(.*)` → `/index.html`) so all 20 tool routes work on direct navigation.
- **Cross-origin isolation headers**:
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Cross-Origin-Embedder-Policy: credentialless`
  This enables `SharedArrayBuffer` multithreading for WebAssembly / ONNX Runtime where supported. When a browser does not support cross-origin isolation, PixelKit automatically falls back to single-threaded execution.

## Architecture

```text
src/
  config/
    site.js              # App name (PixelKit), contact email, limits, cache DB name
    tools.js             # Single registry of all 20 tools (metadata, controls, SEO, FAQ)
    passportPresets.js   # Editable country/ID size presets (mm, head ratio, 300 DPI sheets)
    socialPresets.js     # Editable Instagram, YouTube, LinkedIn, Facebook, X presets
  engines/               # Pure processing logic (no React), lazy-loaded per tool
  workers/
    imageWorker.js       # Comlink Web Worker (@jsquash codecs, filters, diffusion inpaint)
    workerClient.js      # Lazy worker singleton + cancel/terminate reset
  services/
    processor.js         # Single facade: process(toolId, files, options, onProgress, signal)
  components/            # Shared UI, UploadDropzone, BeforeAfterSlider, BrushCanvas, workspaces
  pages/                 # Home, All Tools, ToolPage (registry-driven), About, Privacy, Terms, Contact, 404
  context/AppContext.jsx # Theme, Ctrl+K command palette, cross-tool file handoff
  utils/                 # Formatting, EXIF-aware decoding, canvas limit checks, IndexedDB model cache
  styles/                # Plain CSS with design tokens (light & dark themes)
```

### Plugging in a backend later

All UI components call **only** `process(toolId, files, options, onProgress, signal)` in `src/services/processor.js`.

To move a specific tool (for example, `ai-object-remover` or `background-remover`) to a backend API without rewriting any UI:

1. Open `src/services/processor.js`.
2. Replace that tool's `case` branch with a `fetch()` upload call that respects `signal` and calls `onProgress(...)`.
3. Return the same result array shape:
   ```js
   [
     {
       ok: true,
       sourceName: file.name,
       sourceSize: file.size,
       name: 'output.png',
       blob: resultBlob,
       size: resultBlob.size,
       width: outWidth,
       height: outHeight,
       mime: 'image/png',
       note: 'Optional status note',
     },
   ]
   ```

## All 20 tools — engines & limitations

| # | Tool | Priority | Engine | Known limitations |
|---|---|---|---|---|
| 1 | AI Image Upscaler | P0 | `upscaler` + `@upscalerjs/esrgan-slim` (2×/4×) + `@tensorflow/tfjs` | WebGL with CPU fallback. Blocks outputs exceeding safe browser canvas pixel limits (16 MP iOS / 64 MP desktop). |
| 2 | Image Compressor | P0 | `@jsquash/jpeg`, `png`, `webp`, `avif` (Web Worker) | AVIF encoding is CPU-intensive in WASM. PNG is lossless, so Target KB cannot shrink PNG below lossless size. |
| 3 | Image Resizer | P0 | `pica` (Lanczos resampling) | Rejects target sizes exceeding safe browser canvas limits. |
| 4 | Image Converter | P0 | `@jsquash/*` (Web Worker) | Transparency is flattened onto the chosen background colour when converting to JPG. |
| 5 | Background Remover | P0 | `@imgly/background-removal` (**AGPL-3.0**, isolated in `src/engines/bgRemove.js`) | First run downloads the segmentation model (~20–40 MB) and caches it. Edge refinement brush included. |
| 6 | AI Image Enhancer | P0 | Custom Web Worker pipeline + optional ESRGAN 2× pass | Live preview runs on a scaled copy (max 680 px); full resolution is processed on export. |
| 7 | Image Cropper | P0 | Native Canvas API (EXIF-aware) | Extracts full-resolution pixels without resampling. |
| 8 | Image Rotator | P0 | Native Canvas API (EXIF-aware) | Free-angle turns resample pixels; transparent corners require PNG or WebP. |
| 9 | HEIC to JPG | P1 | `heic-to` (**LGPL-3.0**) | Multi-frame HEIC bursts decode the primary image frame. |
| 10 | WebP to PNG | P1 | `@jsquash/png` (Web Worker) | Animated WebP files export their first frame. |
| 11 | PNG to JPG | P1 | `@jsquash/jpeg` (Web Worker) | Flattens alpha transparency onto the chosen background colour. |
| 12 | JPG to PDF | P1 | `pdf-lib` | WebP/AVIF inputs are transcoded to PNG before embedding. High-res batches use substantial memory. |
| 13 | SVG to PNG | P1 | `dompurify` + Canvas rasterization | External URLs, scripts, `<foreignObject>`, and `@import` rules are intentionally blocked for security. |
| 14 | PNG to SVG | P1 | `imagetracerjs` | Best suited for logos, icons, and flat-colour graphics — not detailed photographs. |
| 15 | Photo Restoration | P1 | Web Worker diffusion inpainting + fade/cast/denoise + optional ESRGAN 2× | Honestly scoped: does **not** perform AI face reconstruction or photo colourisation. |
| 16 | AI Object Remover | P1 | `onnxruntime-web` (LaMa ONNX fp32) + local diffusion fallback | First run downloads the LaMa ONNX model (~200 MB) from Hugging Face and caches it in IndexedDB. Large objects on complex patterns may show soft seams. |
| 17 | Passport Photo Maker | P1 | `@mediapipe/tasks-vision` (FaceDetector) + Canvas 300 DPI sheet builder | Always verify official government specifications before submitting or printing. Falls back to manual alignment if face detection fails or CDN is unreachable. |
| 18 | Bulk Image Resizer | P1 | `pica` | Soft batch limit of 50 files per run to protect browser memory. |
| 19 | Social Media Resizer | P1 | Native Canvas API + `src/config/socialPresets.js` | Crop mode centres automatically; use Image Cropper for custom framing. |
| 20 | Image Watermark Remover | P2 | Shared `inpaint` engine (LaMa ONNX / local patch) | Requires confirming ownership/permission checkbox. Does **not** offer automatic stock-site watermark removal. |

## Library & model licences

| Package / Model | Licence | Commercial use note |
|---|---|---|
| React, React Router, Vite, Framer Motion, Lucide, Comlink, Pica, UpscalerJS, `@upscalerjs/esrgan-slim`, `@tensorflow/tfjs`, `pdf-lib`, `onnxruntime-web`, `jszip` | MIT | Permissive. |
| `@jsquash/jpeg`, `@jsquash/png`, `@jsquash/webp`, `@jsquash/avif`, `@mediapipe/tasks-vision` | Apache-2.0 | Permissive. |
| `dompurify` | MPL-2.0 / Apache-2.0 | Dual-licensed; permissive under Apache-2.0. |
| `imagetracerjs` | Unlicense | Public domain dedication. |
| **`@imgly/background-removal`** | **AGPL-3.0** | **RESTRICTIVE (Copyleft).** Commercial distribution or hosted SaaS use requires complying with AGPL-3.0 (releasing source modifications) or obtaining a commercial licence from IMG.LY. Isolated in `src/engines/bgRemove.js` so it can be replaced cleanly. |
| **`heic-to`** | **LGPL-3.0** | **Copyleft (weak).** Users/redistributors must comply with LGPL-3.0 linking/source obligations for libheif/libde265 components. Isolated in `src/engines/heic.js`. |
| LaMa ONNX weights (`Carve/LaMa-ONNX`) | Apache-2.0 (model repo) | Downloaded at runtime from Hugging Face CDN and cached in IndexedDB. Verify upstream licence terms before commercial redistribution. |
| MediaPipe BlazeFace Short Range | Apache-2.0 | Downloaded at runtime from Google Storage CDN. |

## Design choices recorded

- **Typography**: Sora (headings) and Inter (body) loaded from Google Fonts with system sans fallbacks.
- **Colour system**: Strict solid flat colours only — zero gradients, glassmorphism, glowing blobs, or emoji icons. Light theme matches `#FAF9F6`, `#FFFFFF`, `#15171C`, `#2F4BE0`, `#FF6B3D`, `#E4E2DC` with a matching dark theme (`#111318`, `#1B1F27`, `#F4F5F7`, `#5D78FF`, `#FF7A52`, `#2C323E`).
- **Contact address**: Configured in `src/config/site.js` (`hello@pixelkit.example`) and opens the user's email client via `mailto:`.
- **Safe canvas limits**: Conservative 16 MP cap on iOS user agents and 64 MP cap on desktop browsers to prevent silent blank outputs.
- **Inpainting fallback**: Because LaMa ONNX is ~200 MB and fetched from an external CDN, both AI Object Remover and Watermark Remover also expose a "Fast Local Patch" engine mode running in the Web Worker for instant offline repair of small marks.
#   w e s t m e r e _ t o o l s  
 