import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function AboutPage() {
  useDocumentMeta(
    `About — ${SITE_CONFIG.name}`,
    `${SITE_CONFIG.name} organizes Image, PDF, AI, Developer, Text, SEO, Business, and Creator tools into one privacy-first browser workspace.`
  );

  return (
    <section className="section">
      <div className="container-narrow prose">
        <h1>About {SITE_CONFIG.name}</h1>
        <p>
          <strong>{SITE_CONFIG.tagline}</strong> {SITE_CONFIG.name} is a frontend-only platform
          organized into eight focused studios: Image, PDF, AI, Developer, Text, SEO, Business, and
          Creator. There is no user account, no payment wall, and no backend database.
        </p>

        <h2>Architecture</h2>
        <p>
          One tool registry drives routes, navigation, search, studio counts, and SEO metadata.
          Processing engines live under <code>src/engines/&lt;category&gt;/</code> and are accessed
          exclusively through <code>src/services/processor.js</code> so individual tools can move
          to a backend later without rewriting the UI. Every heavy engine lazy-loads only when you
          open a tool, and every tool is wrapped in an error boundary.
        </p>

        <h2>Honest scope &amp; licences</h2>
        <p>
          Tools that run locally say so. Tools that need your own API key (such as Gemini or
          OpenAI) or a server backend are labelled honestly and never simulate results. Open-source
          licences—including copyleft components such as <code>@imgly/background-removal</code>{' '}
          (AGPL-3.0) and <code>heic-to</code> (LGPL-3.0)—are documented in <code>LICENSES.md</code>.
        </p>

        <div style={{ marginTop: 12 }}>
          <Link to="/image-tools" className="btn btn-primary">Open Image Studio</Link>
        </div>
      </div>
    </section>
  );
}
