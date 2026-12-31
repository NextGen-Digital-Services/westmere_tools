import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { SITE_CONFIG } from '../config/site';

const AppContext = createContext(null);
const MAX_RECENT = 8;

function readJsonList(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return document.documentElement.getAttribute('data-theme') || 'light';
    } catch {
      return 'light';
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [handoffFiles, setHandoffFiles] = useState([]);
  const [recentToolIds, setRecentToolIds] = useState(() =>
    readJsonList(SITE_CONFIG.storageKeys.recent)
  );
  const [favoriteToolIds, setFavoriteToolIds] = useState(() =>
    readJsonList(SITE_CONFIG.storageKeys.favorites)
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(SITE_CONFIG.storageKeys.theme, theme);
    } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#081220' : '#F5F1E8');
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const recordRecentTool = useCallback((toolId) => {
    if (!toolId) return;
    setRecentToolIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(SITE_CONFIG.storageKeys.recent, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const toggleFavoriteTool = useCallback((toolId) => {
    if (!toolId) return;
    setFavoriteToolIds((prev) => {
      const exists = prev.includes(toolId);
      const next = exists ? prev.filter((id) => id !== toolId) : [toolId, ...prev];
      try {
        localStorage.setItem(SITE_CONFIG.storageKeys.favorites, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const consumeHandoffFiles = useCallback(() => {
    const files = handoffFiles;
    if (files.length > 0) {
      setHandoffFiles([]);
    }
    return files;
  }, [handoffFiles]);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        searchOpen,
        setSearchOpen,
        handoffFiles,
        setHandoffFiles,
        consumeHandoffFiles,
        recentToolIds,
        favoriteToolIds,
        recordRecentTool,
        toggleFavoriteTool,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
