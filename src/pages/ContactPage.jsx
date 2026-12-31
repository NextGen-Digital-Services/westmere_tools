import { Mail } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function ContactPage() {
  useDocumentMeta(
    `Contact — ${SITE_CONFIG.name}`,
    `Get in touch with ${SITE_CONFIG.name}.`
  );

  const mailtoHref = `mailto:${SITE_CONFIG.contactEmail}?subject=${encodeURIComponent(
    `${SITE_CONFIG.name} feedback`
  )}`;

  return (
    <section className="section">
      <div className="container-narrow prose">
        <h1>Contact</h1>
        <p>
          Found a bug, a format that fails to decode, or a preset that needs updating? Use the
          button below to open a draft in your email app.
        </p>

        <div className="info-card" style={{ marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <div className="tool-icon">
              <Mail size={22} aria-hidden="true" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Email</div>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                {SITE_CONFIG.contactEmail}
              </div>
            </div>
          </div>

          <a href={mailtoHref} className="btn btn-primary">
            <Mail size={16} /> Open email app
          </a>
        </div>
      </div>
    </section>
  );
}
