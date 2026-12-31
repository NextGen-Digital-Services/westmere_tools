# WESTMERE TOOLS — Tool Status Matrix

Last updated: **2026-12-31** (Phase 4 complete — **92 live tools**)

Legend:
- **Working** — Implemented and verified locally in the browser with real outputs.
- **Needs API key** — Requires the user's own Gemini or OpenAI key stored in browser settings (Phase 6).
- **Needs backend** — Requires a server or third-party API to run honestly without faking results (Phase 5).
- **Planned (Phase N)** — Scheduled for a later build phase.

## Developer Studio (`/developer-tools`) — 23 tools (Phase 2)

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| JSON Formatter | `/developer-tools/json-formatter` | Working | 2026-12-31 (unit + E2E) | Tree view capped at 250 KB to keep DOM responsive; text runs in worker >80 KB. |
| JSON Validator | `/developer-tools/json-validator` | Working | 2026-12-31 (unit + route) | Strict RFC 8259 JSON; reports line and column. |
| JSON Minifier | `/developer-tools/json-minifier` | Working | 2026-12-31 (unit + route) | Reports original, minified, and saved bytes. |
| JSON to CSV | `/developer-tools/json-to-csv` | Working | 2026-12-31 (unit + route) | Nested objects flattened; formula cells (`= + - @`) escaped when enabled. |
| CSV to JSON | `/developer-tools/csv-to-json` | Working | 2026-12-31 (unit + route) | Powered by PapaParse; supports quoted commas & newlines. |
| Base64 Encode | `/developer-tools/base64-encode` | Working | 2026-12-31 (unit vector + route) | Unicode-safe UTF-8, optional URL-safe. |
| Base64 Decode | `/developer-tools/base64-decode` | Working | 2026-12-31 (unit vector + route) | Unicode-safe UTF-8, handles malformed input cleanly. |
| URL Encode | `/developer-tools/url-encode` | Working | 2026-12-31 (unit vector + route) | Component or Full URL mode. |
| URL Decode | `/developer-tools/url-decode` | Working | 2026-12-31 (unit vector + route) | Catches malformed `%` escapes cleanly. |
| JWT Decoder | `/developer-tools/jwt-decoder` | Working | 2026-12-31 (unit + E2E) | **Signature is NOT verified.** |
| UUID Generator | `/developer-tools/uuid-generator` | Working | 2026-12-31 (unit + route) | v4 and RFC 9562 v7, up to 1,000 per run via Web Crypto. |
| Password Generator | `/developer-tools/password-generator` | Working | 2026-12-31 (unit + route) | Rejection sampling via `crypto.getRandomValues` (zero modulo bias). |
| Hash Generator | `/developer-tools/hash-generator` | Working | 2026-12-31 (unit vectors + E2E) | MD5 & SHA-1 flagged unsafe for security; supports text & files. |
| Regex Tester | `/developer-tools/regex-tester` | Working | 2026-12-31 (unit + route) | Runs in dedicated Web Worker with 1.5 s timeout to stop runaway backtracking. |
| HTML Formatter | `/developer-tools/html-formatter` | Working | 2026-12-31 (unit + route) | Powered by `js-beautify`. |
| CSS Minifier | `/developer-tools/css-minifier` | Working | 2026-12-31 (unit + route) | Powered by `csso`. |
| JS Minifier | `/developer-tools/js-minifier` | Working | 2026-12-31 (unit + route) | Powered by `terser`; reports syntax error line/col. |
| HTML Entity Encoder | `/developer-tools/html-entity-encoder` | Working | 2026-12-31 (unit + route) | Encode & decode modes (named, decimal, hex). |
| Unix Timestamp | `/developer-tools/unix-timestamp` | Working | 2026-12-31 (unit vector + E2E) | Seconds & ms, UTC & local, both directions. |
| QR Code Generator | `/developer-tools/qr-code-generator` | Working | 2026-12-31 (unit + route) | Text/URL/Wi-Fi/vCard, PNG/SVG, WCAG low-contrast warning. |
| XML Formatter | `/developer-tools/xml-formatter` | Working | 2026-12-31 (unit + route) | Local DOMParser validation (no external DTD fetching). |
| SQL Formatter | `/developer-tools/sql-formatter` | Working | 2026-12-31 (unit + route) | Powered by `sql-formatter` with dialect selector. |
| Color Converter | `/developer-tools/color-converter` | Working | 2026-12-31 (unit vector + E2E) | HEX/RGB/HSL, picker, WCAG AA/AAA contrast checker. |

## Text Studio (`/text-tools`) — 15 tools (Phase 2)

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| Word Counter | `/text-tools/word-counter` | Working | 2026-12-31 (unit + E2E) | `Intl.Segmenter`; Hindi danda `।` and Urdu full stop `۔` supported. |
| Character Counter | `/text-tools/character-counter` | Working | 2026-12-31 (unit + route) | Grapheme-safe (with/without spaces, bytes, code points). |
| Sentence Counter | `/text-tools/sentence-counter` | Working | 2026-12-31 (unit + route) | Punctuation-based across `. ! ? । ॥ ۔ ؟`. |
| Case Converter | `/text-tools/case-converter` | Working | 2026-12-31 (unit + route) | Upper, lower, title, sentence, camel, snake, kebab. |
| Remove Duplicate Lines | `/text-tools/remove-duplicate-lines` | Working | 2026-12-31 (unit + route) | Case-sensitive & trim toggles, reports removed count. |
| Remove Extra Spaces | `/text-tools/remove-extra-spaces` | Working | 2026-12-31 (unit + route) | Collapse spaces, tabs, trim lines, blank lines. |
| Text Sorter | `/text-tools/text-sorter` | Working | 2026-12-31 (unit + route) | A–Z, Z–A, numeric, length, locale-aware `Intl.Collator`. |
| Diff Checker | `/text-tools/diff-checker` | Working | 2026-12-31 (unit + route) | `jsdiff`; inline & side-by-side, lines/words/chars. |
| Lorem Ipsum Generator | `/text-tools/lorem-ipsum-generator` | Working | 2026-12-31 (unit + route) | Paragraphs, sentences, words (up to 100). |
| Slug Generator | `/text-tools/slug-generator` (shared w/ SEO) | Working | 2026-12-31 (unit + E2E) | Separator, lowercase, transliterate or preserve Unicode. |
| Keyword Density Checker | `/text-tools/keyword-density-checker` (shared w/ SEO) | Working | 2026-12-31 (unit + route) | 1-, 2-, 3-word phrases, stop-word toggle, CSV export. |
| Reading Time Calculator | `/text-tools/reading-time-calculator` | Working | 2026-12-31 (unit + route) | Adjustable reading & speaking WPM. |
| Markdown to HTML | `/text-tools/markdown-to-html` | Working | 2026-12-31 (unit + route) | `marked` + `DOMPurify` sanitized preview & source. |
| HTML to Markdown | `/text-tools/html-to-markdown` | Working | 2026-12-31 (unit + route) | `turndown` ATX Markdown output. |
| Text Reverser | `/text-tools/text-reverser` | Working | 2026-12-31 (unit + route) | Grapheme-safe characters, words, or lines (keeps emoji intact). |

## Image Studio (`/image-tools`) — 20 tools (Phase 1)

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| AI Image Upscaler | `/image-tools/ai-image-upscaler` | Working | 2026-12-31 (route/build) | ESRGAN Slim 2×/4×; blocks outputs exceeding canvas limit. |
| Image Compressor | `/image-tools/image-compressor` | Working | 2026-12-31 (E2E) | AVIF encoding is slow in WASM; PNG is lossless. |
| Image Resizer | `/image-tools/image-resizer` | Working | 2026-12-31 (unit + E2E) | Rejects outputs exceeding canvas limit. |
| Image Converter | `/image-tools/image-converter` | Working | 2026-12-31 (route/build) | Flattens transparency onto fill colour for JPG. |
| Background Remover | `/image-tools/background-remover` | Working | 2026-12-31 (route/build) | `@imgly/background-removal` (**AGPL-3.0**, isolated). |
| AI Image Enhancer | `/image-tools/ai-image-enhancer` | Working | 2026-12-31 (route/build) | Scaled preview; optional 2× AI upscale pass. |
| Image Cropper | `/image-tools/image-cropper` | Working | 2026-12-31 (E2E) | EXIF-aware, lossless pixel extraction. |
| Image Rotator | `/image-tools/image-rotator` | Working | 2026-12-31 (E2E) | Free angles resample pixels. |
| HEIC to JPG | `/image-tools/heic-to-jpg` | Working | 2026-12-31 (route/build) | `heic-to` (**LGPL-3.0**). Primary frame only. |
| WebP to PNG | `/image-tools/webp-to-png` | Working | 2026-12-31 (route/build) | Animated WebP exports first frame. |
| PNG to JPG | `/image-tools/png-to-jpg` | Working | 2026-12-31 (route/build) | Flattens transparency onto chosen colour. |
| JPG to PDF | `/image-tools/jpg-to-pdf` (shared w/ PDF) | Working | 2026-12-31 (E2E) | Large batches increase PDF memory usage. |
| SVG to PNG | `/image-tools/svg-to-png` | Working | 2026-12-31 (unit + E2E) | External URLs, scripts & foreignObject blocked. |
| PNG to SVG | `/image-tools/png-to-svg` | Working | 2026-12-31 (E2E) | Best for logos and flat art, not photos. |
| Photo Restoration | `/image-tools/photo-restoration` | Working | 2026-12-31 (route/build) | No face reconstruction or colourisation. |
| AI Object Remover | `/image-tools/ai-object-remover` | Working | 2026-12-31 (route/build) | First run downloads LaMa ONNX (~200 MB); local patch fallback. |
| Passport Photo Maker | `/image-tools/passport-photo-maker` | Working | 2026-12-31 (unit + route) | Always verify official government requirements. |
| Bulk Image Resizer | `/image-tools/bulk-image-resizer` | Working | 2026-12-31 (route/build) | Soft limit of 50 files per run. |
| Social Media Resizer | `/image-tools/social-media-resizer` (shared w/ Creator) | Working | 2026-12-31 (route/build) | Crop mode centres automatically. |
| Image Watermark Remover | `/image-tools/watermark-remover` | Working | 2026-12-31 (E2E) | Requires permission checkbox; no auto stock-watermark removal. |

## Business Studio (`/business-tools`) — 17 tools (Phase 3)

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| Invoice Generator | `/business-tools/invoice-generator` | Working | 2026-12-31 (unit + E2E PDF) | Drafts/clients stored locally; export JSON backups. Print CSS recommended for complex Hindi/Urdu shaping. |
| Quotation Generator | `/business-tools/quotation-generator` | Working | 2026-12-31 (unit + E2E PDF + convert) | 1-click Convert to Invoice copies into Invoice draft. |
| Purchase Order Generator | `/business-tools/purchase-order-generator` | Working | 2026-12-31 (E2E multi-page PDF) | Repeats table header across pages with no cut rows. |
| GST Calculator | `/business-tools/gst-calculator` | Working | 2026-12-31 (unit vector + E2E) | Exact `decimal.js` math; verify HSN/SAC rates. |
| Profit Margin Calculator | `/business-tools/profit-margin-calculator` | Working | 2026-12-31 (unit vector + E2E) | Margin vs markup + solve from target margin. |
| Discount Calculator | `/business-tools/discount-calculator` | Working | 2026-12-31 (unit vector + route) | Sequential stacked discounts. |
| Percentage Calculator | `/business-tools/percentage-calculator` | Working | 2026-12-31 (unit + route) | Rejects division by zero. |
| Loan EMI Calculator | `/business-tools/loan-emi-calculator` | Working | 2026-12-31 (unit vectors + E2E) | Handles 0% interest; amortisation table + CSV export. |
| Salary Calculator | `/business-tools/salary-calculator` | Working | 2026-12-31 (unit + route) | Editable components only; no hardcoded tax slabs. |
| Age Calculator | `/business-tools/age-calculator` | Working | 2026-12-31 (unit vector + E2E) | Leap-day safe UTC calendar math. |
| Date Difference Calculator | `/business-tools/date-difference-calculator` | Working | 2026-12-31 (unit vector + route) | Editable weekend days; public holidays not subtracted. |
| Time Zone Converter | `/business-tools/time-zone-converter` | Working | 2026-12-31 (unit vector + E2E) | `Intl` IANA DST-safe multi-city conversion. |
| Currency Converter | `/business-tools/currency-converter` | Working | 2026-12-31 (unit + route) | Fetches `open.er-api.com` (indicative rates), caches last rates offline. |
| Payment QR Generator | `/business-tools/payment-qr-generator` | Working | 2026-12-31 (unit + route) | Builds `upi://pay` QR; payment is **NOT verified**. |
| Business Card Maker | `/business-tools/business-card-maker` | Working | 2026-12-31 (route/build) | 3.5 × 2 in front/back PNG & print PDF with vCard QR. |
| Barcode Generator | `/business-tools/barcode-generator` | Working | 2026-12-31 (unit vector + E2E) | CODE128, EAN-13, UPC, CODE39 with check digit validation. |
| Expense Calculator | `/business-tools/expense-calculator` | Working | 2026-12-31 (unit + E2E) | Saved locally in `localStorage`; category chart + CSV import/export. |

## PDF Studio (`/pdf-tools`) — 18 tools (17 new + shared `jpg-to-pdf`, Phase 4)

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| Merge PDF | `/pdf-tools/merge-pdf` | Working | 2026-12-31 (unit + E2E 3+4=7p) | Encrypted inputs must be unlocked first; 50 MB/file guard. |
| Split PDF | `/pdf-tools/split-pdf` | Working | 2026-12-31 (unit 10÷3=3,3,3,1 + route) | ZIP via `fflate`; 50 MB guard. |
| Compress PDF | `/pdf-tools/compress-pdf` | Working | 2026-12-31 (route/build) | Lossless (qpdf) & Strong (JPEG); keeps original if not smaller. Strong removes text/links. |
| Rotate PDF | `/pdf-tools/rotate-pdf` | Working | 2026-12-31 (unit + E2E corrupt check) | Adds +90°/180°/270° modulo 360°. |
| Delete PDF Pages | `/pdf-tools/delete-pages` | Working | 2026-12-31 (unit + route) | Never allows deleting every page. |
| Extract PDF Pages | `/pdf-tools/extract-pages` | Working | 2026-12-31 (unit + route) | Combined PDF or separate ZIP. |
| Reorder PDF Pages | `/pdf-tools/reorder-pages` | Working | 2026-12-31 (unit + route) | Lazy thumbnails + arrow/reverse controls. |
| PDF to JPG | `/pdf-tools/pdf-to-jpg` | Working | 2026-12-31 (route/build) | 72/150/300 DPI; mobile canvas cap. |
| JPG to PDF | `/image-tools/jpg-to-pdf` (shared) | Working | 2026-12-31 (E2E redirect + PDF) | Canonical URL lives in Image Studio. |
| PDF to Word | `/pdf-tools/pdf-to-word` | Working | 2026-12-31 (route/build) | Rebuilds paragraphs/headings; optional Tesseract OCR (`eng`/`hin`/`urd`). Tables may change. |
| Word to PDF | `/pdf-tools/word-to-pdf` | Working | 2026-12-31 (unit + E2E .doc reject) | DOCX only (rejects `.doc`). Print recommended for selectable text. |
| PDF Watermark | `/pdf-tools/pdf-watermark` | Working | 2026-12-31 (unit rotated + Hindi/Urdu) | Hindi/Urdu rendered via canvas image (non-selectable). |
| Page Numbers | `/pdf-tools/page-numbers` | Working | 2026-12-31 (unit rotated + route) | CropBox + rotation aware. |
| Protect PDF | `/pdf-tools/protect-pdf` | Working | 2026-12-31 (unit qpdf AES-256) | Lost passwords cannot be recovered. |
| Unlock PDF | `/pdf-tools/unlock-pdf` | Working | 2026-12-31 (unit qpdf exact/wrong pw) | Requires valid password + authorisation checkbox; no cracking. |
| Sign PDF | `/pdf-tools/sign-pdf` | Working | 2026-12-31 (route/build) | Visual signature only (NOT certificate-based digital signature). |
| PDF Editor | `/pdf-tools/pdf-editor` | Working | 2026-12-31 (route/build) | Overlay only; whiteout is NOT secure redaction. |
| PDF Metadata Remover | `/pdf-tools/metadata-remover` | Working | 2026-12-31 (unit XMP + E2E) | Removes Info dict & XMP; re-reads output to verify. |

## Upcoming Studios (Phases 5–7)

| Studio | Route | Planned Phase |
|---|---|---|
| SEO Studio | `/seo-tools` | Phase 5 (`slug-generator` & `keyword-density-checker` live via `/text-tools/*`) |
| AI Studio | `/ai-tools` | Phase 6 |
| Creator Studio | `/creator-tools` | Phase 7 (`social-media-resizer` live via `/image-tools/social-media-resizer`) |
