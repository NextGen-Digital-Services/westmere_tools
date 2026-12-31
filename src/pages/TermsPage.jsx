import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function TermsPage() {
  useDocumentMeta(
    `Terms of Use — ${SITE_CONFIG.name}`,
    `Terms of use for ${SITE_CONFIG.name}.`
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
          <li>Only process images, documents, or media you own or have permission to edit.</li>
          <li>
            Do not use Image Watermark Remover to remove third-party copyright notices or
            stock-agency watermarks without authorization.
          </li>
          <li>
            If you use Passport Photo Maker, verify sizing, background, head-height, and recency
            rules against your official government authority before submitting or printing.
          </li>
          <li>Keep backups of original files before running edits or conversions.</li>
        </ul>
      </div>
    </section>
  );
}
