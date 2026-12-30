import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  Cpu,
  HardDrive,
  ArrowRight,
  Lock,
  WifiOff,
  FileCode2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { SITE_CONFIG } from '../config/site';
import { TOOLS, TOOL_CATEGORIES, getSuggestedToolsForFile } from '../config/tools';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { UploadDropzone } from '../components/UploadDropzone';
import { ToolCard } from '../components/ToolCard';
import { FaqAccordion } from '../components/FaqAccordion';
import { ToolIcon } from '../components/Icon';
import { formatBytes } from '../utils/format';

const HOME_FAQ = [
  {
    q: 'Are my images uploaded to a server?',
    a: 'No. Every tool runs directly in your browser using Web Workers, WebAssembly codecs, Canvas, and client-side AI models. Your files stay on your device.',
  },
  {
    q: 'Do I need an account or subscription?',
    a: 'No. There is no sign-up, no login, no credit system, and no watermarks added to your downloads.',
  },
  {
    q: 'Why do AI tools download a model the first time?',
    a: 'Because inference runs locally instead of on a cloud GPU, the model weights download once into your browser cache (IndexedDB / Cache API) and are reused on later visits.',
  },
  {
    q: 'Which image formats are supported?',
    a: 'JPG, PNG, WebP, AVIF, HEIC/HEIF (via WebAssembly decoder), and SVG (sanitized before rendering).',
  },
  {
    q: 'Why do large photos sometimes hit a limit?',
    a: 'Browsers cap maximum canvas pixel dimensions to protect device memory. When an output would exceed your browser limit, PixelKit stops cleanly and explains how to proceed.',
  },
];

export function HomePage() {
  useDocumentMeta(
    `${SITE_CONFIG.name} — Free On-Device Image Tools`,
    SITE_CONFIG.description
  );

  const navigate = useNavigate();
  const { setHandoffFiles } = useApp();
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [quickFile, setQuickFile] = useState(null);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS.filter((t) => {
      const catOk = category === 'all' || t.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const suggested = useMemo(
    () => (quickFile ? getSuggestedToolsForFile(quickFile) : []),
    [quickFile]
  );

  const launchToolWithFile = (tool) => {
    if (quickFile) {
      setHandoffFiles([quickFile]);
    }
    navigate(`/tools/${tool.slug}`);
  };

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="hero-grid">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="hero-eyebrow">
              <ShieldCheck size={15} aria-hidden="true" />
              20 local tools · zero server uploads
            </div>
            <h1 className="hero-title">
              Edit images in your browser,{' '}
              <span className="hero-title-accent">never on a server.</span>
            </h1>
            <p className="hero-sub">
              Compress, convert, resize, upscale, remove backgrounds, create passport photos, and
              build PDFs with fast WebAssembly codecs and on-device models. No account, no limits
              beyond your own hardware.
            </p>
            <div className="hero-actions">
              <Link to="/tools" className="btn btn-primary btn-lg">
                Browse all 20 tools
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link to="/tools/image-compressor" className="btn btn-secondary btn-lg">
                Compress an image
              </Link>
            </div>
            <div className="hero-trust">
              <span className="hero-trust-item">
                <Lock size={14} aria-hidden="true" /> Files stay on device
              </span>
              <span className="hero-trust-item">
                <WifiOff size={14} aria-hidden="true" /> Cached models run offline
              </span>
              <span className="hero-trust-item">
                <FileCode2 size={14} aria-hidden="true" /> No sign-up required
              </span>
            </div>
          </motion.div>

          {/* Quick upload suggester */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.06 }}
          >
            {!quickFile ? (
              <UploadDropzone
                compact
                title="Drop any image to get started"
                accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/svg+xml,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.svg"
                acceptLabel="JPG, PNG, WebP, AVIF, HEIC, SVG"
                onFiles={(files) => setQuickFile(files[0])}
              />
            ) : (
              <div className="stage-card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {quickFile.name}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {formatBytes(quickFile.size)} · Pick a tool to open it directly:
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setQuickFile(null)}
                  >
                    Change
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 8 }}>
                  {suggested.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      className="send-to-item"
                      onClick={() => launchToolWithFile(tool)}
                    >
                      <ToolIcon name={tool.icon} size={17} />
                      <span>{tool.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      {/* All 20 Tools Directory */}
      <section className="section" id="tools">
        <div className="container">
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ marginBottom: 6 }}>All image tools</h2>
            <p>Search by task or filter by category. Every tool processes your real file locally.</p>
          </div>

          <div className="filter-bar">
            <div className="tabs-row" role="tablist" aria-label="Tool categories">
              {TOOL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={category === cat.id}
                  className={`tab-btn ${category === cat.id ? 'active' : ''}`}
                  onClick={() => setCategory(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="input-search-wrap">
              <Search size={17} className="input-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="input-field with-icon"
                placeholder="Filter tools…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Filter tools"
              />
            </div>
          </div>

          {filteredTools.length === 0 ? (
            <div className="alert alert-info">
              <span>No tools match “{query}”. Try clearing the search or choosing All Tools.</span>
            </div>
          ) : (
            <div className="tools-grid">
              {filteredTools.map((tool, i) => (
                <ToolCard key={tool.id} tool={tool} index={i} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How On-Device Processing Works */}
      <section className="section section-subtle">
        <div className="container">
          <div style={{ maxWidth: 640, marginBottom: 32 }}>
            <h2 style={{ marginBottom: 8 }}>How on-device processing works</h2>
            <p>
              Instead of uploading your photos to a remote server, PixelKit sends the processing
              code to your browser.
            </p>
          </div>

          <div className="info-grid">
            <div className="info-card">
              <div className="tool-icon">
                <Cpu size={22} aria-hidden="true" />
              </div>
              <h3>Web Workers keep it responsive</h3>
              <p>
                Heavy image encoding, histogram adjustments, denoising, and inpainting run in a
                dedicated background thread so buttons and sliders stay smooth.
              </p>
            </div>

            <div className="info-card">
              <div className="tool-icon cat-convert">
                <HardDrive size={22} aria-hidden="true" />
              </div>
              <h3>Real WebAssembly codecs</h3>
              <p>
                JPG, PNG, WebP, and AVIF compression and conversion use @jsquash WebAssembly builds,
                while HEIC decoding uses libheif via heic-to and resizing uses pica.
              </p>
            </div>

            <div className="info-card">
              <div className="tool-icon cat-ai">
                <ShieldCheck size={22} aria-hidden="true" />
              </div>
              <h3>Cached client-side AI models</h3>
              <p>
                Upscaling (ESRGAN), background removal, object removal (LaMa ONNX), and face
                detection download once into your browser cache and run locally.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section">
        <div className="container-narrow">
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ marginBottom: 6 }}>Frequently asked questions</h2>
            <p>Straight answers about privacy, formats, and browser limits.</p>
          </div>
          <FaqAccordion items={HOME_FAQ} />
        </div>
      </section>
    </>
  );
}
