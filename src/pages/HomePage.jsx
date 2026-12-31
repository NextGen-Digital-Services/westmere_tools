import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  Cpu,
  HardDrive,
  ArrowRight,
  Star,
  Clock,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { SITE_CONFIG } from '../config/site';
import { STUDIOS } from '../config/studios';
import {
  TOOLS,
  TOOLS_BY_ID,
  getToolCountForStudio,
  getPopularTools,
  getCanonicalToolUrl,
} from '../config/tools';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { ToolCard } from '../components/ToolCard';
import { FaqAccordion } from '../components/FaqAccordion';
import { ToolIcon } from '../components/Icon';

const HOME_FAQ = [
  {
    q: 'Are my files uploaded to a server?',
    a: 'File tools in Image Studio process directly inside your browser using Web Workers, WebAssembly codecs, Canvas, and client-side models. Future AI provider and lookup tools will clearly name the external service before sending any data.',
  },
  {
    q: 'Do I need an account or subscription?',
    a: 'No. There is no sign-up, login, or backend database. Preferences such as theme, recent tools, and favourites are stored only in your browser localStorage.',
  },
  {
    q: 'How are the eight studios rolled out?',
    a: 'Image Studio (20 working tools) is live now. Developer, Text, Business, PDF, SEO, AI, and Creator studios are built in structured phases using the same registry and shared templates.',
  },
  {
    q: 'Where did the old /tools/* image URLs go?',
    a: 'All image tools now live inside Image Studio at /image-tools/<tool-slug>. Old /tools and /tools/<slug> links automatically redirect so bookmarks keep working.',
  },
];

export function HomePage() {
  useDocumentMeta(
    `${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`,
    SITE_CONFIG.description
  );

  const navigate = useNavigate();
  const { setSearchOpen, recentToolIds, favoriteToolIds } = useApp();
  const [query, setQuery] = useState('');

  const popularTools = useMemo(() => getPopularTools(), []);
  const totalLiveTools = TOOLS.length;

  const favoriteTools = useMemo(
    () => favoriteToolIds.map((id) => TOOLS_BY_ID[id]).filter(Boolean),
    [favoriteToolIds]
  );

  const recentTools = useMemo(
    () => recentToolIds.map((id) => TOOLS_BY_ID[id]).filter(Boolean).slice(0, 6),
    [recentToolIds]
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.studio.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchResults.length > 0) {
      navigate(getCanonicalToolUrl(searchResults[0]));
    } else {
      setSearchOpen(true);
    }
  };

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="container" style={{ maxWidth: 880, textAlign: 'center', margin: '0 auto' }}>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26 }}
          >
            <div className="hero-eyebrow" style={{ marginLeft: 'auto', marginRight: 'auto' }}>
              <ShieldCheck size={15} aria-hidden="true" />
              {totalLiveTools} live tools across 8 studios
            </div>
            <h1 className="hero-title">
              {SITE_CONFIG.tagline}
            </h1>
            <p className="hero-sub" style={{ marginLeft: 'auto', marginRight: 'auto' }}>
              One calm, privacy-first browser platform organized into eight focused studios. No
              accounts, no clutter, and honest labels for what runs locally versus what uses an
              external service.
            </p>

            <form
              className="hero-search-form"
              style={{ margin: '0 auto' }}
              onSubmit={handleSearchSubmit}
              role="search"
            >
              <div className="input-search-wrap" style={{ maxWidth: 'none', flex: 1 }}>
                <Search size={17} className="input-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="input-field with-icon"
                  style={{ minHeight: 50 }}
                  placeholder="Search tools… (e.g. compress, HEIC, passport, PDF)"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search tools"
                />
              </div>
              <button type="submit" className="btn btn-primary btn-lg">
                Find
              </button>
            </form>

            {query.trim() && (
              <div style={{ marginTop: 16, textAlign: 'left', maxWidth: 640, marginLeft: 'auto', marginRight: 'auto' }}>
                {searchResults.length === 0 ? (
                  <div className="alert alert-info">
                    <span>No live tools match “{query}”. Press Enter to open studio search.</span>
                  </div>
                ) : (
                  <div className="stage-card" style={{ padding: 10 }}>
                    {searchResults.slice(0, 6).map((tool) => (
                      <Link
                        key={tool.id}
                        to={getCanonicalToolUrl(tool)}
                        className="cmd-item"
                      >
                        <div className="tool-icon" style={{ width: 34, height: 34 }}>
                          <ToolIcon name={tool.icon} size={17} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="cmd-item-title">{tool.name}</div>
                          <div className="cmd-item-sub">{tool.shortDesc}</div>
                        </div>
                        <ArrowRight size={15} color="var(--text-muted)" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      </section>

      {/* Saved & Recent Tools (only shown when user has activity) */}
      {(favoriteTools.length > 0 || recentTools.length > 0) && (
        <section className="section section-surface" style={{ paddingTop: 28, paddingBottom: 28 }}>
          <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {favoriteTools.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--gold-text)' }}>
                  <Star size={14} fill="currentColor" aria-hidden="true" /> Saved
                </span>
                <div className="chips-row">
                  {favoriteTools.map((t) => (
                    <Link key={t.id} to={getCanonicalToolUrl(t)} className="tool-chip">
                      <ToolIcon name={t.icon} size={15} />
                      {t.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {recentTools.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>
                  <Clock size={14} aria-hidden="true" /> Recent
                </span>
                <div className="chips-row">
                  {recentTools.map((t) => (
                    <Link key={t.id} to={getCanonicalToolUrl(t)} className="tool-chip">
                      <ToolIcon name={t.icon} size={15} />
                      {t.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 8 Studios */}
      <section className="section" id="studios">
        <div className="container">
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ marginBottom: 6 }}>Eight focused studios</h2>
            <p>Tool counts below are read directly from the single platform registry.</p>
          </div>

          <div className="studio-grid">
            {STUDIOS.map((studio) => {
              const count = getToolCountForStudio(studio.id);
              const isActive = count > 0;
              return (
                <Link
                  key={studio.id}
                  to={studio.route}
                  className={`studio-card ${isActive ? 'studio-card-active' : ''}`}
                >
                  <div className="tool-card-top">
                    <div className="tool-icon">
                      <ToolIcon name={studio.icon} size={22} />
                    </div>
                    <span className={`badge ${isActive ? 'badge-success' : ''}`}>
                      {isActive
                        ? `${count} tool${count === 1 ? '' : 's'}`
                        : `Phase ${studio.phase}`}
                    </span>
                  </div>
                  <h3>{studio.name}</h3>
                  <p>{studio.description}</p>
                  <div className="tool-card-foot">
                    <span>{isActive ? 'Open studio' : 'View roadmap'}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Popular Tools (hand-picked from registry) */}
      <section className="section section-subtle">
        <div className="container">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 24 }}>
            <div>
              <h2 style={{ marginBottom: 6 }}>Popular tools</h2>
              <p>Frequently used on-device utilities from Image Studio.</p>
            </div>
            <Link to="/image-tools" className="btn btn-secondary btn-sm">
              View all Image Studio tools <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="tools-grid">
            {popularTools.map((tool, i) => (
              <ToolCard key={tool.id} tool={tool} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* Architecture / Privacy */}
      <section className="section">
        <div className="container">
          <div style={{ maxWidth: 640, marginBottom: 28 }}>
            <h2 style={{ marginBottom: 8 }}>Built for speed and honesty</h2>
            <p>
              The home page never downloads image, PDF, or AI engines until you actually open a
              tool that needs them.
            </p>
          </div>

          <div className="info-grid">
            <div className="info-card">
              <div className="tool-icon">
                <Cpu size={22} aria-hidden="true" />
              </div>
              <h3>Lazy-loaded engines</h3>
              <p>
                Each category and heavy WebAssembly codec loads only on demand, keeping initial
                navigation light and responsive on mobile devices.
              </p>
            </div>
            <div className="info-card">
              <div className="tool-icon cat-convert">
                <HardDrive size={22} aria-hidden="true" />
              </div>
              <h3>Local-first processing</h3>
              <p>
                Image compression, conversion, resizing, cropping, PDF creation, and on-device
                models keep your files inside your browser memory.
              </p>
            </div>
            <div className="info-card">
              <div className="tool-icon cat-ai">
                <ShieldCheck size={22} aria-hidden="true" />
              </div>
              <h3>Isolated failure boundaries</h3>
              <p>
                Every tool runs inside its own error boundary so one corrupt file or browser limit
                never blanks the rest of the platform.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section section-subtle">
        <div className="container-narrow">
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ marginBottom: 6 }}>Frequently asked questions</h2>
            <p>Clear answers about privacy, architecture, and rollout.</p>
          </div>
          <FaqAccordion items={HOME_FAQ} />
        </div>
      </section>
    </>
  );
}
