import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function PrivacyPage() {
  useDocumentMeta(
    `Privacy Policy — ${SITE_CONFIG.name}`,
    `How ${SITE_CONFIG.name} protects your privacy by processing all images locally on your device.`
  );

  return (
    <section className="section">
      <div className="container-narrow prose">
        <h1>Privacy Policy</h1>
        <p>
          <strong>Short version:</strong> {SITE_CONFIG.name} does not upload, store, inspect, or
          transmit your images to any server. All image processing happens locally inside your
          browser.
        </p>

        <h2>What happens to your files</h2>
        <ul>
          <li>Files you drop, select, or paste are read into browser memory only.</li>
          <li>Processing runs inside your browser tab and local Web Workers.</li>
          <li>Temporary preview URLs (<code>blob:</code>) are revoked when you reset or leave a tool.</li>
          <li>Downloaded results are generated directly in your browser.</li>
        </ul>

        <h2>Model downloads &amp; caching</h2>
        <p>
          Some tools (Background Remover, AI Image Upscaler, AI Object Remover, and Passport Photo
          Maker auto-alignment) fetch public machine-learning model weights from CDNs such as
          Hugging Face or jsDelivr the first time you run them. Those requests fetch only the
          static model files—your images are never included in any request. Weights are cached in
          your browser (IndexedDB or Cache API) so subsequent runs can work offline.
        </p>

        <h2>Local storage</h2>
        <p>
          The only preference saved in <code>localStorage</code> is your light or dark theme choice
          (<code>pixelkit-theme</code>). No advertising cookies or user tracking profiles are used.
        </p>

        <h2>External references in SVGs</h2>
        <p>
          When you convert an SVG to PNG, {SITE_CONFIG.name} sanitizes the SVG markup using
          DOMPurify and strips scripts and external URL references to protect your privacy and
          security.
        </p>
      </div>
    </section>
  );
}
