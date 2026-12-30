import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function AboutPage() {
  useDocumentMeta(
    `About — ${SITE_CONFIG.name}`,
    `${SITE_CONFIG.name} runs 20 image editing, conversion, and AI tools directly in your browser without uploading files.`
  );

  return (
    <section className="section">
      <div className="container-narrow prose">
        <h1>About {SITE_CONFIG.name}</h1>
        <p>
          {SITE_CONFIG.name} is a collection of 20 image tools built to run directly inside your
          web browser. There is no user account, no payment wall, and no remote server receiving
          your photos.
        </p>

        <h2>Why on-device processing?</h2>
        <p>
          Modern browsers support Web Workers, WebAssembly, Canvas, WebGL, and client-side neural
          networks. Running tools on your own hardware means private scans, personal photos,
          client designs, and passport portraits never leave your computer or phone.
        </p>

        <h2>Architecture</h2>
        <p>
          Every tool is driven by a single registry in the frontend and routed through one
          processing service layer. Heavy encoding, pixel filters, and diffusion inpainting run
          inside Web Workers so the interface remains responsive. Heavy AI models download only
          when you open the corresponding tool and are cached in your browser after the first run.
        </p>

        <h2>Open-source licences &amp; honest limits</h2>
        <p>
          Where a browser-side feature has real constraints—such as canvas size limits during 4×
          upscaling, LaMa ONNX initial download size, vector tracing suitability, or passport
          verification—we state them directly inside the tool interface. Noticeably, Background
          Remover uses <code>@imgly/background-removal</code> (AGPL-3.0) and HEIC decoding uses{' '}
          <code>heic-to</code> (LGPL-3.0). Both are isolated in dedicated engine modules so they
          can be replaced independently.
        </p>

        <div style={{ marginTop: 12 }}>
          <Link to="/tools" className="btn btn-primary">Explore all 20 tools</Link>
        </div>
      </div>
    </section>
  );
}
