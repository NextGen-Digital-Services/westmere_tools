# WESTMERE TOOLS — Licences & Commercial-Use Flags

This file tracks every third-party library, WebAssembly binary, and runtime AI model used in WESTMERE TOOLS, highlighting copyleft licences (AGPL / GPL / LGPL) that restrict commercial or closed-source redistribution.

## Copyleft / Restricted Licences (Action Required for Commercial Use)

| Package / Component | Licence | Isolation / Notes |
|---|---|---|
| **`@imgly/background-removal`** | **AGPL-3.0** | **RESTRICTIVE.** Commercial SaaS or closed-source redistribution requires AGPL-3.0 compliance (releasing source code of modifications) or obtaining a commercial licence from IMG.LY. Isolated in `src/engines/image/bgRemove.js`. |
| **`heic-to`** | **LGPL-3.0** | **Weak copyleft.** Bundles libheif/libde265 compiled to WASM. Commercial distributors must satisfy LGPL-3.0 obligations for those components. Isolated in `src/engines/image/heic.js`. |
| *`ffmpeg.wasm` core (planned, Phase 7)* | *LGPL-2.1+ or GPL-2.0+ depending on build flags* | *Not yet installed.* Standard `@ffmpeg/core` is LGPL unless built with GPL codecs such as `libx264`. Will be verified and flagged explicitly when Phase 7 installs it. |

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
| `vitest`, `jsdom`, `@playwright/test` | MIT / Apache-2.0 | Testing (devDependencies only) |
