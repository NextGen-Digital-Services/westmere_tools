import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { TOOLS, getCanonicalToolUrl } from '../config/tools';
import { STUDIOS } from '../config/studios';
import { useApp } from '../context/AppContext';
import { ToolIcon } from './Icon';

export function CommandPalette() {
  const { searchOpen, setSearchOpen } = useApp();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const toolEntries = TOOLS.filter(
      (t) =>
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.studio.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    ).map((tool) => ({
      kind: 'tool',
      key: `tool-${tool.id}`,
      url: getCanonicalToolUrl(tool),
      name: tool.name,
      sub: tool.shortDesc,
      icon: tool.icon,
      badge: 'Tool',
      catClass: tool.category === 'ai' ? 'cat-ai' : tool.category === 'convert' ? 'cat-convert' : '',
    }));

    const studioEntries = STUDIOS.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    ).map((studio) => ({
      kind: 'studio',
      key: `studio-${studio.id}`,
      url: studio.route,
      name: studio.name,
      sub: studio.description,
      icon: studio.icon,
      badge: 'Studio',
      catClass: '',
    }));

    return q ? [...toolEntries, ...studioEntries] : [...studioEntries.slice(0, 4), ...toolEntries];
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const go = (entry) => {
    setSearchOpen(false);
    navigate(entry.url);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(entries.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && entries[selectedIndex]) {
      e.preventDefault();
      go(entries[selectedIndex]);
    }
  };

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <motion.div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Search tools and studios"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.14 }}
          >
            <div className="cmd-header">
              <Search size={18} color="var(--text-muted)" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                className="cmd-input"
                placeholder="Search tools or studios… (e.g. compress, HEIC, PDF)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
              />
              <button
                type="button"
                className="icon-btn"
                style={{ width: 36, height: 36, border: 0 }}
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
              >
                <X size={18} />
              </button>
            </div>
            <div className="cmd-list" role="listbox">
              {entries.length === 0 ? (
                <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
                  No tools or studios match “{query}”.
                </div>
              ) : (
                entries.map((entry, idx) => (
                  <button
                    key={entry.key}
                    type="button"
                    role="option"
                    aria-selected={idx === selectedIndex}
                    className={`cmd-item ${idx === selectedIndex ? 'selected' : ''}`}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => go(entry)}
                  >
                    <div className={`tool-icon ${entry.catClass}`} style={{ width: 36, height: 36 }}>
                      <ToolIcon name={entry.icon} size={18} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="cmd-item-title">{entry.name}</div>
                      <div className="cmd-item-sub">{entry.sub}</div>
                    </div>
                    <span className="badge">{entry.badge}</span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
