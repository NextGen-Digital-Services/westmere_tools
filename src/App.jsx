import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { AppProvider } from './context/AppContext';
import { STUDIOS } from './config/studios';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CommandPalette } from './components/CommandPalette';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { ContactPage } from './pages/ContactPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Lazy-load studio & tool shells so Home never pulls tool libraries
const StudioPage = lazy(() => import('./pages/StudioPage').then((m) => ({ default: m.StudioPage })));
const ToolPage = lazy(() => import('./pages/ToolPage').then((m) => ({ default: m.ToolPage })));
const ApiKeysPage = lazy(() => import('./pages/ApiKeysPage').then((m) => ({ default: m.ApiKeysPage })));
const LegacyToolRedirect = lazy(() =>
  import('./pages/ToolPage').then((m) => ({ default: m.LegacyToolRedirect }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div style={{ padding: '64px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
      <Loader2 size={24} className="spin" style={{ margin: '0 auto 10px' }} aria-hidden="true" />
      <p>Loading…</p>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <BrowserRouter>
          <ScrollToTop />
          <div className="app-shell">
            <Navbar />
            <main className="main-content">
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />

                  {/* Legacy redirects from old PixelKit /tools routes */}
                  <Route path="/tools" element={<Navigate to="/image-tools" replace />} />
                  <Route path="/tools/:slug" element={<LegacyToolRedirect />} />

                  {/* All 8 studio routes & canonical /<studio>/<slug> tool routes */}
                  {STUDIOS.map((studio) => (
                    <Route
                      key={studio.id}
                      path={studio.route}
                      element={<StudioPage studioId={studio.id} />}
                    />
                  ))}
                  {STUDIOS.map((studio) => (
                    <Route
                      key={`${studio.id}-tool`}
                      path={`${studio.route}/:slug`}
                      element={<ToolPage studioId={studio.id} />}
                    />
                  ))}

                  <Route path="/settings/api-keys" element={<ApiKeysPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </main>
            <Footer />
            <CommandPalette />
          </div>
        </BrowserRouter>
      </AppProvider>
    </MotionConfig>
  );
}
