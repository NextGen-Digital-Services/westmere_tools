import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Search, Sun, Moon, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SITE_CONFIG } from '../config/site';
import { TOOLS, TOOL_CATEGORIES } from '../config/tools';
import { useApp } from '../context/AppContext';
import { ToolIcon } from './Icon';

export function Navbar() {
  const { theme, toggleTheme, setSearchOpen } = useApp();
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const megaRef = useRef(null);

  useEffect(() => {
    setMegaOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (megaRef.current && !megaRef.current.contains(e.target)) {
        setMegaOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const groups = TOOL_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => ({
    ...cat,
    items: TOOLS.filter((t) => t.category === cat.id),
  }));

  return (
    <header className="navbar" ref={megaRef}>
      <div className="navbar-inner">
        <Link to="/" className="brand" aria-label={`${SITE_CONFIG.name} home`}>
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>{SITE_CONFIG.name}</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <div className="mega-wrapper">
            <button
              type="button"
              className={`nav-link ${megaOpen ? 'active' : ''}`}
              aria-expanded={megaOpen}
              onClick={() => setMegaOpen((o) => !o)}
            >
              Tools <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>
          <NavLink to="/tools" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            All Tools
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            About
          </NavLink>
          <NavLink to="/privacy" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Privacy
          </NavLink>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="search-trigger"
            onClick={() => setSearchOpen(true)}
            aria-label="Search tools (Ctrl+K)"
          >
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search tools</span>
            <span className="search-kbd">Ctrl K</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>

          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {megaOpen && (
          <motion.div
            className="mega-menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
          >
            <div className="mega-grid">
              {groups.map((group) => (
                <div key={group.id} className="mega-col">
                  <h4>{group.label}</h4>
                  {group.items.map((tool) => (
                    <Link
                      key={tool.id}
                      to={`/tools/${tool.slug}`}
                      className="mega-item"
                      onClick={() => setMegaOpen(false)}
                    >
                      <ToolIcon name={tool.icon} size={16} />
                      <span>{tool.name}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="mobile-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Link to="/tools" className="btn btn-secondary btn-sm">All Tools</Link>
              <Link to="/about" className="btn btn-secondary btn-sm">About</Link>
              <Link to="/privacy" className="btn btn-secondary btn-sm">Privacy</Link>
              <Link to="/contact" className="btn btn-secondary btn-sm">Contact</Link>
            </div>
            {groups.map((group) => (
              <div key={group.id}>
                <h4 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 8 }}>
                  {group.label}
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 4 }}>
                  {group.items.map((tool) => (
                    <Link
                      key={tool.id}
                      to={`/tools/${tool.slug}`}
                      className="send-to-item"
                    >
                      <ToolIcon name={tool.icon} size={18} />
                      <span>{tool.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
