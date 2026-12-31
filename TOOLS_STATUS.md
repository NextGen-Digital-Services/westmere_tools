# WESTMERE TOOLS — Tool Status Matrix

Last updated: **2026-12-31** (Phase 7 complete — **All 8 studios live: 120 Working + 3 Needs backend + 20 Needs API key = 143 total unique tools**)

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

## SEO Studio (`/seo-tools`) — 20 shown (15 new Working + 2 shared Working + 3 Needs backend, Phase 5)

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| Meta Title Checker | `/seo-tools/meta-title-checker` | Working | 2026-12-31 (unit + route) | Guidance only (50–60 chars / ~600 px), not strict Google rules. |
| Meta Description Checker | `/seo-tools/meta-description-checker` | Working | 2026-12-31 (unit + route) | Guidance only; search engines may rewrite snippets. |
| SERP Preview | `/seo-tools/serp-preview` | Working | 2026-12-31 (route/build) | Simulation only; Google may rewrite titles/snippets. |
| Meta Tag Generator | `/seo-tools/meta-tag-generator` | Working | 2026-12-31 (unit + route) | Escapes HTML; does not fetch canonical/og:image URLs. |
| Robots.txt Generator | `/seo-tools/robots-txt-generator` | Working | 2026-12-31 (unit + E2E) | Path tester supports `*` and `$`; warns on `Disallow: /`. |
| Sitemap Generator | `/seo-tools/sitemap-generator` | Working | 2026-12-31 (unit 50,001 split + E2E) | Does NOT crawl websites; splits at 50,000 URLs or 50 MB with index. |
| Schema Markup Generator | `/seo-tools/schema-generator` | Working | 2026-12-31 (unit 7 types + XSS escape) | `</script>` escaped safely; rich results not guaranteed. |
| Open Graph Generator | `/seo-tools/open-graph-generator` | Working | 2026-12-31 (route/build) | FB/LinkedIn/X previews; live `og:image` needs public HTTPS URL. |
| UTM Builder | `/seo-tools/utm-builder` | Working | 2026-12-31 (unit exact + E2E + bulk CSV) | Preserves query & `#hash`; history stored locally. |
| Favicon Generator | `/seo-tools/favicon-generator` | Working | 2026-12-31 (unit ICO + route) | Real PNG-in-ICO (16/32/48) + 180/192/512 PNG + manifest ZIP. |
| Keyword Density Checker | `/text-tools/keyword-density-checker` (shared) | Working | 2026-12-31 (E2E redirect) | Canonical route in Text Studio (no duplicated engine). |
| Slug Generator | `/text-tools/slug-generator` (shared) | Working | 2026-12-31 (E2E redirect) | Canonical route in Text Studio (no duplicated engine). |
| Canonical Checker | `/seo-tools/canonical-checker` | Working | 2026-12-31 (unit + route) | Pasted HTML via `DOMParser`; no live URL fetching. |
| Broken Link Checker | `/seo-tools/broken-link-checker` | Working | 2026-12-31 (unit + route) | Static HTML syntax/anchors only; **external/live links NOT verified**. |
| SEO Audit | `/seo-tools/seo-audit` | Working | 2026-12-31 (unit + E2E responsive) | Transparent formula; PDF/CSV export; speed/indexing/backlinks NOT checked. |
| DNS Lookup | `/seo-tools/dns-lookup` | Working | 2026-12-31 (unit mocked DoH + route) | Uses `cloudflare-dns.com` or `dns.google` DoH directly. |
| IP Lookup | `/seo-tools/ip-lookup` | Working | 2026-12-31 (unit mocked + E2E private) | Uses `ipwho.is`; private/reserved IPs stay local (zero request). |
| Redirect Checker | `/seo-tools/redirect-checker` | **Needs backend** | 2026-12-31 (contract + disabled UI) | CORS hides cross-origin redirect hops. NOT counted as Working. |
| Website Status Checker | `/seo-tools/website-status-checker` | **Needs backend** | 2026-12-31 (contract + disabled UI) | CORS blocks reading cross-origin HTTP status codes. NOT counted as Working. |
| Website Screenshot | `/seo-tools/website-screenshot` | **Needs backend** | 2026-12-31 (contract + disabled UI) | Requires headless browser backend. NOT counted as Working. |

## AI Studio (`/ai-tools`) — 20 tools + `/settings/api-keys` (Phase 6)

> **Live-key verification note:** No Gemini or OpenAI API key was supplied in this build environment. All 17 key-dependent tools are verified via mocked adapter unit tests (success, streaming, cancel, 401, 429 quota, timeout, offline) and Playwright no-key flows, and are honestly marked **Untested with live key** below.

| Tool | Canonical URL | Status | Live Key | Known limits |
|---|---|---|---|---|
| Text Humanizer | `/ai-tools/text-humanizer` | **Needs API key** | Untested with live key | No detector-bypass claims. |
| AI Summarizer | `/ai-tools/ai-summarizer` | **Needs API key** | Untested with live key | TXT/DOCX/PDF upload; lossless chunking >6,000 chars. |
| Paragraph Rewriter | `/ai-tools/paragraph-rewriter` | **Needs API key** | Untested with live key | 3 variants by tone; English/Hindi/Urdu(RTL)/Hinglish. |
| Grammar Checker | `/ai-tools/grammar-checker` | **Needs API key** | Untested with live key | Word diff with Accept / Reject controls. |
| Email Writer | `/ai-tools/email-writer` | **Needs API key** | Untested with live key | Drafts Subject + body; does not send mail. |
| Blog Title Generator | `/ai-tools/blog-title-generator` | **Needs API key** | Untested with live key | 10 titles with character counts. |
| Product Description | `/ai-tools/product-description-generator` | **Needs API key** | Untested with live key | Grounded in supplied facts only. |
| Hashtag Generator | `/ai-tools/hashtag-generator` (shared w/ Creator) | **Needs API key** | Untested with live key | Deduplicated locally; shared engine. |
| Caption Generator | `/ai-tools/caption-generator` | **Needs API key** | Untested with live key | Platform, mood & CTA controls. |
| YouTube Description | `/ai-tools/youtube-description-generator` | **Needs API key** | Untested with live key | Chapters only from supplied timestamps. |
| Cover Letter Generator | `/ai-tools/cover-letter-generator` | **Needs API key** | Untested with live key | Grounded in provided experience. |
| Meeting Summarizer | `/ai-tools/meeting-summarizer` | **Needs API key** | Untested with live key | Missing owners/dates marked "Not stated". |
| FAQ Generator | `/ai-tools/faq-generator` | **Needs API key** | Untested with live key | Optional escaped `FAQPage` JSON-LD. |
| Business Name Generator | `/ai-tools/business-name-generator` | **Needs API key** | Untested with live key | Domains & trademarks NOT checked. |
| Ad Copy Generator | `/ai-tools/ad-copy-generator` | **Needs API key** | Untested with live key | Enforces/flags Google, Meta, LinkedIn, X char limits. |
| Resume Builder | `/ai-tools/resume-builder` | **Working** | No key required | 3 templates, photo, reorder, selectable-text PDF, JSON backup. Optional AI wording suggestion. |
| AI Image Generator | `/ai-tools/ai-image-generator` | **Needs API key** | Untested with live key | Requires image-capable model on user key. |
| AI Background Generator | `/ai-tools/ai-background-generator` | **Needs API key** | Untested with live key | Local `bgRemove` (AGPL-3.0) keeps product pixels untouched. |
| Voice to Text | `/ai-tools/voice-to-text` | **Working** | Local (no key) | Whisper via `@huggingface/transformers` worker; downloads ~40–75 MB ONNX model on first run (cached). Tested SRT/TXT pipeline; live CDN download untested offline. |
| Text to Speech | `/ai-tools/text-to-speech` | **Working** | Local (no key) | `kokoro-js` English WAV (~80 MB model cached); non-English via browser voices (**playback only**). Tested WAV encoding; live CDN download untested offline. |

## Creator Studio (`/creator-tools`) — 15 shown (10 new Working + 3 new Needs API key + 2 shared, Phase 7)

| Tool | Canonical URL | Status | Tested | Known limits |
|---|---|---|---|---|
| Video Compressor | `/creator-tools/video-compressor` | Working | 2026-12-31 (unit probe + route) | Self-hosted `ffmpeg.wasm`; 250 MB desktop / 75 MB mobile limit. Target size approx.; keeps original if not smaller. |
| Video to GIF | `/creator-tools/video-to-gif` | Working | 2026-12-31 (route/build) | Two-pass palette; warns on clips >15 s. |
| GIF Compressor | `/creator-tools/gif-compressor` | Working | 2026-12-31 (route/build) | Palette colours, FPS, scale; preserves transparency. |
| Audio Converter | `/creator-tools/audio-converter` | Working | 2026-12-31 (route/build) | Batch MP3/WAV/AAC + ZIP via `ffmpeg.wasm`. |
| Audio Trimmer | `/creator-tools/audio-trimmer` | Working | 2026-12-31 (route/build) | Waveform canvas, typed start/end, fade in/out. |
| Video to MP3 | `/creator-tools/video-to-mp3` | Working | 2026-12-31 (unit no-audio probe + route) | Refuses videos with no audio track. |
| Subtitle Generator | `/creator-tools/subtitle-generator` | Working | 2026-12-31 (unit SRT/VTT/split/merge + route) | FFmpeg extract → Whisper worker; accuracy varies. |
| YouTube Thumbnail Resizer | `/creator-tools/youtube-thumbnail-resizer` | Working | 2026-12-31 (route/build) | 1280×720 (16:9), timestamp safe-area overlay, ≤2 MB target. |
| YouTube Thumbnail Downloader | `/creator-tools/youtube-thumbnail-downloader` | Working | 2026-12-31 (unit 5 URL forms + E2E) | Filters 120×90 placeholder; user must have reuse rights. |
| Instagram Grid Maker | `/creator-tools/instagram-grid-maker` | Working | 2026-12-31 (unit 3×3 order + route) | Default **3:4** current IG profile grid; numbered ZIP (#1 bottom-right). |
| Social Media Post Resizer | `/image-tools/social-media-resizer` (shared) | Working | 2026-12-31 (E2E redirect) | Canonical route in Image Studio. |
| Hashtag Generator | `/ai-tools/hashtag-generator` (shared) | **Needs API key** | 2026-12-31 (E2E redirect) | Canonical route in AI Studio. |
| Instagram Bio Generator | `/creator-tools/instagram-bio-generator` | **Needs API key** | Untested with live key | Enforces 150-char IG limit; no trending claims. |
| YouTube Tags Generator | `/creator-tools/youtube-tags-generator` | **Needs API key** | Untested with live key | Exact 500-char total limit + dedupe; no ranking claims. |
| Thumbnail Text Generator | `/creator-tools/thumbnail-text-generator` | **Needs API key** | Untested with live key | Short readable hook lines; copy one or all. |

> **Browser QA note:** Automated Playwright tests verified **Desktop Chromium** (`360px`, `768px`, `1440px`, light & dark). Android Chrome and Safari physical device runs and live 10-job heavy video transcode soak tests were **not executed** in this headless Windows CI environment.
