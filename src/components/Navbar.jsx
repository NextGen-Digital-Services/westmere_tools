import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Search, Sun, Moon, Menu, X, KeyRound } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SITE_CONFIG } from '../config/site';
import { STUDIOS } from '../config/studios';
import { getToolCountForStudio } from '../config/tools';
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

  return (
    <header className="navbar" ref={megaRef}>
      <div className="navbar-inner">
        <Link to="/" className="brand" aria-label={`${SITE_CONFIG.name} home`}>
          <span className="brand-mark-wt" aria-hidden="true">W</span>
          <span className="brand-wordmark">
            WESTMERE <span className="brand-gold">TOOLS</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <div className="mega-wrapper">
            <button
              type="button"
              className={`nav-link ${megaOpen ? 'active' : ''}`}
              aria-expanded={megaOpen}
              onClick={() => setMegaOpen((o) => !o)}
            >
              Studios <ChevronDown size={15} aria-hidden="true" />
            </button>
          </div>
          <NavLink to="/image-tools" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Image Studio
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

          <Link
            to="/settings/api-keys"
            className="icon-btn nav-apikeys-desktop"
            aria-label="API Key Settings"
            title="API Key Settings"
          >
            <KeyRound size={17} aria-hidden="true" />
          </Link>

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
              {STUDIOS.map((studio) => {
                const count = getToolCountForStudio(studio.id);
                return (
                  <Link
                    key={studio.id}
                    to={studio.route}
                    className="mega-studio-card"
                    onClick={() => setMegaOpen(false)}
                  >
                    <div className="tool-icon" style={{ width: 38, height: 38 }}>
                      <ToolIcon name={studio.icon} size={18} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>
                        {studio.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {count > 0 ? `${count} tool${count === 1 ? '' : 's'}` : `Phase ${studio.phase}`}
                      </div>
                    </div>
                  </Link>
                );
              })}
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
              <Link to="/settings/api-keys" className="btn btn-primary btn-sm">API Keys</Link>
              <Link to="/about" className="btn btn-secondary btn-sm">About</Link>
              <Link to="/privacy" className="btn btn-secondary btn-sm">Privacy</Link>
              <Link to="/terms" className="btn btn-secondary btn-sm">Terms</Link>
              <Link to="/contact" className="btn btn-secondary btn-sm">Contact</Link>
            </div>
            <div>
              <h4 style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 8 }}>
                Studios
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
                {STUDIOS.map((studio) => {
                  const count = getToolCountForStudio(studio.id);
                  return (
                    <Link key={studio.id} to={studio.route} className="send-to-item" style={{ justifyContent: 'space-between' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <ToolIcon name={studio.icon} size={18} />
                        {studio.name}
                      </span>
                      <span className="badge">{count > 0 ? count : `P${studio.phase}`}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
