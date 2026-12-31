import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function PrivacyPage() {
  useDocumentMeta(
    `Privacy Policy — ${SITE_CONFIG.name}`,
    `How ${SITE_CONFIG.name} handles local browser processing, localStorage, and external services.`
  );

  return (
    <section className="section">
      <div className="container-narrow prose">
        <h1>Privacy Policy</h1>
        <p>
          {SITE_CONFIG.name} has no backend server and does not collect, store, or inspect your
          files. Because different studios have different capabilities, privacy behaviour is stated
          clearly on each studio and tool page:
        </p>

        <h2>On-device file &amp; text tools</h2>
        <ul>
          <li>Files you drop, select, or paste stay inside browser memory and local Web Workers.</li>
          <li>Temporary preview URLs (<code>blob:</code>) are revoked when you reset or leave a tool.</li>
          <li>Outputs are generated and downloaded directly in your browser.</li>
        </ul>

        <h2>Model downloads &amp; caching</h2>
        <p>
          On-device AI tools (Background Remover, Upscaler, Object Remover, and Passport Photo
          Maker face detection) fetch static model weights from public CDNs such as Hugging Face or
          jsDelivr the first time you run them. Your images are never included in those requests.
          Weights are cached locally for faster repeat runs.
        </p>

        <h2>External services (future studios)</h2>
        <p>
          When AI provider tools (using your own Gemini or OpenAI API key), DNS-over-HTTPS, IP
          lookup, or live currency-rate tools are enabled, those requests go directly from your
          browser to the named service. API keys entered by the user are stored only in browser
          storage and never bundled into the site.
        </p>

        <h2>Local storage</h2>
        <p>
          {SITE_CONFIG.name} stores only your theme choice (<code>westmere-theme</code>), recent
          tools (<code>westmere-recent-tools</code>), and saved favourites (
          <code>westmere-favorite-tools</code>) in browser <code>localStorage</code>.
        </p>
      </div>
    </section>
  );
}
