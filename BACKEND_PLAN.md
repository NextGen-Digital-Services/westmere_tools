# WESTMERE TOOLS — Backend Architecture Plan (Future Phase)

> **Plan only.** The current application is 100% frontend-only with zero backend endpoints. This document specifies the exact contract when optional server features are added later without rewriting the UI (`services/processor.js`, `services/remote.js`, and `services/ai/` already isolate every boundary).

## 1. What Moves to a Backend (and Why)

| Capability | Current Status | Backend Endpoint | Reason |
|---|---|---|---|
| **Redirect Checker** | Disabled (`Needs backend`) | `POST /api/seo/redirects` | Browser CORS & opaque redirects hide 301/302/307 hops and `Location` headers. |
| **Website Status Checker** | Disabled (`Needs backend`) | `POST /api/seo/status` | Browsers cannot inspect HTTP status codes/headers of arbitrary third-party origins. |
| **Website Screenshot** | Disabled (`Needs backend`) | `POST /api/seo/screenshot` | Requires headless Chromium/Playwright on a server. |
| **AI Studio Proxy (Optional Managed Mode)** | User BYOK | `POST /api/ai/generate`, `POST /api/ai/image`, `GET /api/ai/models` | Eliminates exposing provider keys in browser storage and resolves OpenAI browser CORS limits. |
| **Heavy / Large-File Media Processing (Optional)** | Client WASM (`ffmpeg.wasm`) | `POST /api/media/job`, `GET /api/media/job/:id` | Supports >250 MB files, faster H.264/H.265 encoding, and reliable mobile processing. |
| **BG Removal Replacement (Optional)** | Client `@imgly/background-removal` (AGPL-3.0) | `POST /api/image/remove-bg` | Replaces AGPL client library for proprietary SaaS licensing. |

## 2. Endpoint Contracts

### `POST /api/seo/redirects`
- **Request:** `{ "url": "https://example.com", "maxHops": 10 }`
- **Response:** `{ "ok": true, "chain": [{ "status": 301, "url": "…", "location": "…", "latencyMs": 84 }], "finalUrl": "…" }`
- **SSRF guard:** Reject private/loopback/link-local IPs (`10.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`, `fc00::/7`) after DNS resolution **before** connecting.

### `POST /api/seo/status`
- **Request:** `{ "url": "https://example.com", "method": "HEAD" }`
- **Response:** `{ "ok": true, "status": 200, "statusText": "OK", "responseTimeMs": 142, "headers": { "content-type": "text/html" } }`

### `POST /api/seo/screenshot`
- **Request:** `{ "url": "https://example.com", "width": 1440, "height": 900, "fullPage": false }`
- **Response:** `{ "ok": true, "imageUrl": "https://signed-temp-url/…", "contentType": "image/png", "expiresAt": "…" }`

### `POST /api/ai/generate` (SSE Streaming)
- **Request:** `{ "provider": "gemini" | "openai", "model": "…", "systemInstruction": "…", "prompt": "…", "temperature": 0.7 }`
- **Response:** `text/event-stream` emitting `{ "delta": "…" }` chunks, closing with `{ "done": true }`.

### `POST /api/media/job`
- **Request:** `multipart/form-data` (`file`, `toolId`, `options` JSON)
- **Response:** `{ "jobId": "…", "status": "queued" }` → polled via `GET /api/media/job/:id` returning `{ "status": "done", "downloadUrl": "https://signed-url/…", "expiresAt": "…" }`.

## 3. API Key Protection
- Store provider keys exclusively in server secret manager / environment variables (`GEMINI_API_KEY`, `OPENAI_API_KEY`).
- Never return keys to the client or log them in structured request logs.
- Optional hybrid BYOK mode: encrypt user keys at rest with envelope encryption or keep strictly per-request in memory only.

## 4. Rate Limiting & Abuse Prevention
- Per-IP and per-API-token sliding-window limits (e.g., SEO checks: 20 req/min; Screenshots: 5 req/min; AI proxy: 30 req/min + daily token budget; Media jobs: 3 concurrent/user).
- Enforce strict request timeouts (10 s for HTTP checks, 25 s for screenshots, 60 s for AI).
- Return standard `HTTP 429` with `Retry-After`.

## 5. Temporary File Deletion & Privacy
- Store uploaded/generated files in ephemeral object storage with bucket lifecycle auto-delete **<= 1 hour** (or immediately after download).
- Never index or share signed URLs; use unguessable UUID keys.
- Publish explicit server retention terms on `/privacy` before enabling any upload endpoint.

## 6. Cost Drivers
1. **AI tokens & image generation** (variable per request; enforce quotas and prefer smaller models).
2. **Headless browser screenshots** (CPU/RAM heavy; queue workers and cache short-TTL results).
3. **Video transcoding compute & egress** (highest unit cost; keep small jobs on client WASM and offload only large files).
4. **Bandwidth / CDN egress** for model weights & generated downloads (cache aggressively with immutable headers).
