import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { TOOLS } from '../config/tools';

export function Footer() {
  const aiTools = TOOLS.filter((t) => t.category === 'ai');
  const convertTools = TOOLS.filter((t) => t.category === 'convert');
  const editTools = TOOLS.filter((t) => t.category === 'optimize' || t.category === 'create');

  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <Link to="/" className="brand" style={{ marginBottom: 12 }}>
            <span className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
            <span>{SITE_CONFIG.name}</span>
          </Link>
          <p style={{ fontSize: 14, maxWidth: 320, marginBottom: 14 }}>
            {SITE_CONFIG.tagline} No account, no uploads to a server, no watermarks added.
          </p>
          <span className="privacy-pill">
            <ShieldCheck size={14} aria-hidden="true" />
            Files never leave your device
          </span>
        </div>

        <div>
          <h4>AI Tools</h4>
          <div className="footer-links">
            {aiTools.map((t) => (
              <Link key={t.id} to={`/tools/${t.slug}`}>{t.name}</Link>
            ))}
          </div>
        </div>

        <div>
          <h4>Convert</h4>
          <div className="footer-links">
            {convertTools.map((t) => (
              <Link key={t.id} to={`/tools/${t.slug}`}>{t.name}</Link>
            ))}
          </div>
        </div>

        <div>
          <h4>Edit &amp; Company</h4>
          <div className="footer-links">
            {editTools.slice(0, 5).map((t) => (
              <Link key={t.id} to={`/tools/${t.slug}`}>{t.name}</Link>
            ))}
            <Link to="/about">About</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Use</Link>
            <Link to="/contact">Contact</Link>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <span>&copy; {new Date().getFullYear()} {SITE_CONFIG.name}. All processing runs locally in your browser.</span>
        <span>Built with Web Workers, WebAssembly, and client-side ML.</span>
      </div>
    </footer>
  );
}
