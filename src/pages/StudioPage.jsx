import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShieldCheck, ArrowRight, Star, Clock, Layers } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { STUDIOS_BY_ID } from '../config/studios';
import {
  TOOLS_BY_ID,
  getToolsForStudio,
  getFiltersForStudio,
  getCanonicalToolUrl,
} from '../config/tools';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { ToolCard } from '../components/ToolCard';
import { ToolIcon } from '../components/Icon';

export function StudioPage({ studioId }) {
  const studio = STUDIOS_BY_ID[studioId];
  const { recentToolIds, favoriteToolIds } = useApp();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  useDocumentMeta(
    studio ? `${studio.name} — ${SITE_CONFIG.name}` : SITE_CONFIG.name,
    studio ? studio.description : SITE_CONFIG.description
  );

  const studioTools = useMemo(() => (studio ? getToolsForStudio(studio.id) : []), [studio]);
  const filters = useMemo(() => (studio ? getFiltersForStudio(studio.id) : []), [studio]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return studioTools.filter((t) => {
      if (filter !== 'all' && t.category !== filter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [studioTools, filter, query]);

  const studioFavs = useMemo(
    () =>
      favoriteToolIds
        .map((id) => TOOLS_BY_ID[id])
        .filter((t) => t && (t.studio === studioId || t.alsoIn?.includes(studioId))),
    [favoriteToolIds, studioId]
  );

  const studioRecent = useMemo(
    () =>
      recentToolIds
        .map((id) => TOOLS_BY_ID[id])
        .filter((t) => t && (t.studio === studioId || t.alsoIn?.includes(studioId)))
        .slice(0, 5),
    [recentToolIds, studioId]
  );

  if (!studio) return null;

  return (
    <>
      <section className="tool-page-head">
        <div className="tool-page-head-inner">
          <div className="tool-head-row">
            <div className="tool-head-title">
              <div className="tool-icon" style={{ width: 50, height: 50 }}>
                <ToolIcon name={studio.icon} size={24} />
              </div>
              <div>
                <h1>{studio.name}</h1>
                <p style={{ fontSize: 14.5, marginTop: 2 }}>{studio.description}</p>
              </div>
            </div>
            <span className="privacy-pill">
              <ShieldCheck size={14} aria-hidden="true" />
              {studio.privacy}
            </span>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{studio.privacyNote}</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {(studioFavs.length > 0 || studioRecent.length > 0) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
              {studioFavs.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 700, color: 'var(--gold-text)' }}>
                    <Star size={14} fill="currentColor" /> Saved
                  </span>
                  {studioFavs.map((t) => (
                    <Link key={t.id} to={getCanonicalToolUrl(t)} className="tool-chip">
                      <ToolIcon name={t.icon} size={14} /> {t.name}
                    </Link>
                  ))}
                </div>
              )}
              {studioRecent.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                    <Clock size={14} /> Recent
                  </span>
                  {studioRecent.map((t) => (
                    <Link key={t.id} to={getCanonicalToolUrl(t)} className="tool-chip">
                      <ToolIcon name={t.icon} size={14} /> {t.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {studioTools.length > 0 && (
            <>
              <div className="filter-bar">
                <div className="tabs-row" role="tablist" aria-label={`${studio.name} filters`}>
                  {filters.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={filter === cat.id}
                      className={`tab-btn ${filter === cat.id ? 'active' : ''}`}
                      onClick={() => setFilter(cat.id)}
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
                    placeholder={`Search ${studio.name}…`}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label={`Search ${studio.name}`}
                  />
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="alert alert-info">
                  <span>No tools match “{query}”. Try clearing the search or choosing All.</span>
                </div>
              ) : (
                <div className="tools-grid">
                  {filtered.map((tool, i) => (
                    <ToolCard key={tool.id} tool={tool} index={i} />
                  ))}
                </div>
              )}
            </>
          )}

          {studio.phase > 6 && (
            <div
              className="info-card"
              style={{ marginTop: studioTools.length > 0 ? 32 : 0, maxWidth: 680 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div className="tool-icon">
                  <Layers size={20} aria-hidden="true" />
                </div>
                <div>
                  <span className="badge badge-accent">Scheduled — Phase {studio.phase}</span>
                  <h2 style={{ fontSize: '1.2rem', marginTop: 4 }}>
                    {studioTools.length > 0
                      ? `Remaining ${studio.name} tools are built in Phase ${studio.phase}`
                      : `${studio.name} is scheduled for Phase ${studio.phase}`}
                  </h2>
                </div>
              </div>
              <p style={{ fontSize: 14, marginBottom: 16 }}>
                {studioTools.length > 0
                  ? 'Shared tools shown above already run live via their canonical URLs. The full studio suite will be added in Phase ' +
                    studio.phase +
                    '.'
                  : 'To keep every tool real and tested before launch, this studio is built in its dedicated phase instead of showing placeholder stubs.'}
              </p>
              <Link to="/image-tools" className="btn btn-primary btn-sm">
                Open live Image Studio <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
