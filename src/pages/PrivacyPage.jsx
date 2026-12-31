import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function PrivacyPage() {
  useDocumentMeta(
    `Privacy Policy — ${SITE_CONFIG.name}`,
    `How ${SITE_CONFIG.name} handles local browser processing, browser storage, model downloads, and named external services.`
  );

  return (
    <section className="section">
      <div className="container-narrow prose">
        <h1>Privacy Policy</h1>
        <p>
          {SITE_CONFIG.name} has no backend server and does not collect, store, or inspect your
          files. Because different studios have different capabilities, every external service used
          by any tool is listed explicitly below:
        </p>

        <h2>On-device file, media, PDF, developer &amp; text tools</h2>
        <ul>
          <li>Image, PDF, Developer, Text, Business calculator, and Creator media tools run inside browser memory and local Web Workers.</li>
          <li>Self-hosted WebAssembly binaries (<code>pdf.js</code>, <code>qpdf.wasm</code>, and <code>ffmpeg.wasm</code>) load directly from this site (<code>/pdfjs/</code>, <code>/qpdf/</code>, <code>/ffmpeg/</code>) with zero file uploads.</li>
          <li>Temporary preview URLs (<code>blob:</code>) are revoked when you reset or leave a tool.</li>
        </ul>

        <h2>Public model &amp; font downloads (no user data sent)</h2>
        <ul>
          <li><strong>Hugging Face CDN</strong> (<code>huggingface.co</code>, <code>cdn-lfs.huggingface.co</code>): LaMa ONNX object-removal weights, Whisper speech-to-text models, and Kokoro-82M TTS weights (cached locally after first download).</li>
          <li><strong>jsDelivr / IMG.LY / Google Storage</strong> (<code>cdn.jsdelivr.net</code>, <code>staticimgly.com</code>, <code>storage.googleapis.com</code>): Background-removal segmentation weights and MediaPipe face-detection model.</li>
          <li><strong>Google Fonts</strong> (<code>fonts.googleapis.com</code>, <code>fonts.gstatic.com</code>): Inter web font stylesheet and font files.</li>
        </ul>

        <h2>External services called only when you use specific tools</h2>
        <ul>
          <li><strong>Google Gemini API</strong> (<code>generativelanguage.googleapis.com</code>): AI Studio &amp; Creator AI copy tools when you configure a Gemini key. Requests use the <code>x-goog-api-key</code> header.</li>
          <li><strong>OpenAI API</strong> (<code>api.openai.com</code>): AI Studio &amp; Creator AI copy tools when you configure an OpenAI key. Requests use the <code>Authorization: Bearer</code> header.</li>
          <li><strong>Cloudflare DNS-over-HTTPS</strong> (<code>cloudflare-dns.com</code>) &amp; <strong>Google Public DNS</strong> (<code>dns.google</code>): SEO Studio DNS Lookup tool.</li>
          <li><strong>ipwho.is</strong> (<code>ipwho.is</code>): SEO Studio IP Lookup for public IPs (private/reserved ranges such as <code>192.168.1.1</code> are checked locally with zero network call).</li>
          <li><strong>ExchangeRate-API Open Access</strong> (<code>open.er-api.com</code>): Business Studio Currency Converter indicative live exchange rates.</li>
          <li><strong>YouTube Image CDN</strong> (<code>i.ytimg.com</code>): Creator Studio YouTube Thumbnail Downloader previews for public video URLs you enter.</li>
        </ul>

        <h2>Browser storage (localStorage &amp; sessionStorage)</h2>
        <p>Only the following keys are stored locally in your browser:</p>
        <ul>
          <li><code>westmere-theme</code> — light/dark theme preference.</li>
          <li><code>westmere-recent-tools</code>, <code>westmere-favorite-tools</code> — saved and recent tools.</li>
          <li><code>westmere-ai-settings-v1</code> — your optional Gemini/OpenAI API key and model selection (stored in <code>sessionStorage</code> by default, or <code>localStorage</code> only if you select “Remember on device”).</li>
          <li><code>westmere-ai-history-*</code>, <code>westmere-utm-history-v1</code> — local tool histories you can clear anytime.</li>
          <li>Business Studio drafts, saved clients/items, expense tracker rows, and cached currency rates.</li>
        </ul>
      </div>
    </section>
  );
}
