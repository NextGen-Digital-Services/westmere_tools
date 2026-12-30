import { useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { TOOLS, TOOL_CATEGORIES } from '../config/tools';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { ToolCard } from '../components/ToolCard';

export function AllToolsPage() {
  useDocumentMeta(
    `All 20 Image Tools — ${SITE_CONFIG.name}`,
    'Browse all 20 free on-device image tools including AI upscaling, compression, background removal, HEIC conversion, PDF creation, and passport photos.'
  );

  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <section className="section">
      <div className="container">
        <div style={{ maxWidth: 680, marginBottom: 28 }}>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', marginBottom: 8 }}>
            All 20 image tools
          </h1>
          <p>
            Every tool processes files locally inside your browser. Select any tool to open its
            workspace.
          </p>
        </div>

        <div className="filter-bar">
          <div className="tabs-row" role="tablist">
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
              placeholder="Search tools…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="tools-grid">
          {filtered.map((tool, i) => (
            <ToolCard key={tool.id} tool={tool} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
