import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function NotFoundPage() {
  useDocumentMeta(`Page Not Found — ${SITE_CONFIG.name}`, 'This page does not exist.');

  return (
    <section className="section">
      <div className="container-narrow" style={{ textAlign: 'center', padding: '48px 0' }}>
        <span className="badge badge-accent" style={{ marginBottom: 14 }}>404</span>
        <h1 style={{ marginBottom: 12 }}>Page not found</h1>
        <p style={{ maxWidth: 440, margin: '0 auto 24px' }}>
          The page or tool you requested does not exist. Head back home or open Image Studio.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-primary">Go home</Link>
          <Link to="/image-tools" className="btn btn-secondary">Image Studio</Link>
        </div>
      </div>
    </section>
  );
}
