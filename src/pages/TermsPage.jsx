import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function TermsPage() {
  useDocumentMeta(
    `Terms of Use — ${SITE_CONFIG.name}`,
    `Terms of use for ${SITE_CONFIG.name} on-device image tools.`
  );

  return (
    <section className="section">
      <div className="container-narrow prose">
        <h1>Terms of Use</h1>
        <p>
          {SITE_CONFIG.name} is provided free of charge, “as is”, without warranties of any kind.
        </p>

        <h2>Your responsibility</h2>
        <ul>
          <li>Only process images that you own or have permission to edit.</li>
          <li>
            Do not use the Image Watermark Remover to remove third-party copyright notices or
            stock-agency watermarks without authorization.
          </li>
          <li>
            If you use Passport Photo Maker, verify all sizing, background, head-height, and
            recency rules against your official government authority before submitting or printing.
          </li>
          <li>Always keep backup copies of irreplaceable original files before editing.</li>
        </ul>

        <h2>Availability &amp; accuracy</h2>
        <p>
          Because processing relies on your browser’s WebAssembly, WebGL, and memory capabilities,
          results and maximum image dimensions vary by device. We make no guarantee that every
          file format variant or corrupted file can be decoded.
        </p>
      </div>
    </section>
  );
}
