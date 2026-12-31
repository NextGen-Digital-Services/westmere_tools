import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ChevronRight, Star } from 'lucide-react';
import { STUDIOS_BY_ID } from '../config/studios';
import { useApp } from '../context/AppContext';
import { ToolIcon } from '../components/Icon';
import { FaqAccordion } from '../components/FaqAccordion';
import { ToolErrorBoundary } from '../components/ToolErrorBoundary';

/**
 * Shared outer frame for every WESTMERE TOOLS tool across all 8 studios:
 * breadcrumb, title, favorite star toggle, accurate privacy pill,
 * per-tool ErrorBoundary, how-to steps, limitations, and FAQ.
 */
export function ToolShell({ tool, activeStudioId, children }) {
  const { recordRecentTool, favoriteToolIds, toggleFavoriteTool } = useApp();
  const studio = STUDIOS_BY_ID[activeStudioId || tool.studio] || STUDIOS_BY_ID[tool.studio];
  const isFav = favoriteToolIds.includes(tool.id);

  useEffect(() => {
    recordRecentTool(tool.id);
  }, [tool.id, recordRecentTool]);

  const catClass =
    tool.category === 'ai' ? 'cat-ai' : tool.category === 'convert' ? 'cat-convert' : '';
  const privacyLabel =
    tool.privacyLabel ||
    (tool.status === 'needs-api-key'
      ? 'Uses your API key'
      : tool.status === 'needs-backend'
      ? 'Needs backend'
      : 'Processed on your device');

  return (
    <>
      <section className="tool-page-head">
        <div className="tool-page-head-inner">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} aria-hidden="true" />
            {studio && (
              <>
                <Link to={studio.route}>{studio.name}</Link>
                <ChevronRight size={14} aria-hidden="true" />
              </>
            )}
            <span style={{ color: 'var(--text)' }}>{tool.name}</span>
          </nav>

          <div className="tool-head-row">
            <div className="tool-head-title">
              <div className={`tool-icon ${catClass}`} style={{ width: 48, height: 48 }}>
                <ToolIcon name={tool.icon} size={24} />
              </div>
              <div>
                <h1>{tool.name}</h1>
                <p style={{ fontSize: 14, marginTop: 2 }}>{tool.shortDesc}</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="privacy-pill">
                <ShieldCheck size={14} aria-hidden="true" />
                {privacyLabel}
              </span>
              <button
                type="button"
                className={`btn btn-sm ${isFav ? 'btn-accent' : 'btn-secondary'}`}
                onClick={() => toggleFavoriteTool(tool.id)}
                aria-pressed={isFav}
                aria-label={isFav ? `Remove ${tool.name} from favourites` : `Add ${tool.name} to favourites`}
              >
                <Star size={15} fill={isFav ? 'currentColor' : 'none'} aria-hidden="true" />
                {isFav ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="workspace-section">
        <div className="workspace-inner">
          <ToolErrorBoundary toolName={tool.name} studioRoute={studio?.route || '/'}>
            {children}
          </ToolErrorBoundary>
        </div>
      </section>

      {(tool.howTo?.length > 0 || tool.faq?.length > 0) && (
        <section className="section section-subtle">
          <div
            className="container"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 32,
            }}
          >
            {tool.howTo?.length > 0 && (
              <div>
                <h2 style={{ fontSize: '1.35rem', marginBottom: 14 }}>How to use {tool.name}</h2>
                <ol
                  style={{
                    margin: 0,
                    paddingLeft: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    color: 'var(--text-secondary)',
                    fontSize: 14.5,
                  }}
                >
                  {tool.howTo.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
                {tool.formula && (
                  <div className="alert alert-info" style={{ marginTop: 12, fontSize: 12.5, fontFamily: 'var(--font-mono)' }}>
                    <span><strong>Formula:</strong> {tool.formula}</span>
                  </div>
                )}
                {tool.limitation && (
                  <div className="alert alert-info" style={{ marginTop: 16, fontSize: 13 }}>
                    <span>
                      <strong>Limits &amp; notes:</strong> {tool.limitation}
                    </span>
                  </div>
                )}
              </div>
            )}

            {tool.faq?.length > 0 && (
              <div>
                <h2 style={{ fontSize: '1.35rem', marginBottom: 14 }}>FAQ</h2>
                <FaqAccordion items={tool.faq} />
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
