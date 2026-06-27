import { lazy, Suspense, useState, useEffect } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';

import { BrowsePage } from './pages/BrowsePage';
import { HistoryPage } from './pages/HistoryPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { SettingsPage } from './pages/SettingsPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { OfflinePlayerPage } from './pages/OfflinePlayerPage';
import { Spinner } from './components/ui/Spinner';
import { cn } from './lib/utils';

const PlayerPage = lazy(() => import('./pages/PlayerPage').then(m => ({ default: m.PlayerPage })));

function NavLink({ to, children }: { to: string; children: React.ReactNode }) {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link
      to={to}
      className={cn(
        'relative px-3.5 py-1 text-sm font-medium transition-all duration-300 rounded-full',
        isActive
          ? 'text-white bg-brand-500/10 shadow-[inset_0_0_12px_rgba(99,102,241,0.15)] border border-brand-500/30'
          : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.02] border border-transparent',
      )}
    >
      {children}
      {isActive && (
        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-brand-500 shadow-[0_0_8px_#6366f1] animate-pulse" />
      )}
    </Link>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    const checkKey = () => {
      setIsUnlocked(!!localStorage.getItem('download_key'));
    };
    checkKey();
    window.addEventListener('storage', checkKey);
    // Listen for same-tab unlock/lock events
    window.addEventListener('download-key-changed', checkKey);
    return () => {
      window.removeEventListener('storage', checkKey);
      window.removeEventListener('download-key-changed', checkKey);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#07070a] bg-ambient-glow text-gray-100 flex flex-col">
      <header className="sticky top-0 z-50 glass-panel border-b border-white/[0.02]">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link
            to="/"
            className="flex items-center gap-2 group text-lg font-extrabold tracking-tight transition-transform duration-300 active:scale-95"
          >
            {/* Elegant Gradient Box Logo */}
            <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-brand-600 to-purple-600 shadow-md shadow-brand-500/20 group-hover:shadow-brand-500/40 transition-all duration-300">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-4.5 w-4.5 text-white transform group-hover:scale-110 transition-transform duration-300"
              >
                <path d="M12.378 1.602a.75.75 0 00-.756 0L3 6.632l9 5.25 9-5.25-8.622-5.03zM21.75 7.93l-9 5.25v9l8.628-5.032a.75.75 0 00.372-.648V7.93zM11.25 22.18v-9l-9-5.25v8.59a.75.75 0 00.372.648l8.628 5.033z" />
              </svg>
              {/* Pulsing indicator */}
              <div className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-pink-500 border border-white/20 animate-ping opacity-75" />
            </div>
            <span className="bg-gradient-to-r from-white via-brand-200 to-brand-400 bg-clip-text text-transparent group-hover:from-white group-hover:to-brand-300 transition-all duration-300">
              VidBox
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <NavLink to="/">Browse</NavLink>
            <NavLink to="/favorites">Favorites</NavLink>
            <NavLink to="/history">History</NavLink>
            {isUnlocked && <NavLink to="/downloads">Downloads</NavLink>}
            <NavLink to="/settings">Settings</NavLink>
          </div>
        </nav>
      </header>
      <div className="flex-1 w-full animate-fade-in">
        {children}
      </div>
    </div>
  );
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<BrowsePage />} />
        <Route path="/watch/:sourceId/:videoId" element={
          <Suspense fallback={<Spinner className="py-32" />}>
            <PlayerPage />
          </Suspense>
        } />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/downloads" element={<DownloadsPage />} />
        <Route path="/play-offline" element={<OfflinePlayerPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </Layout>
  );
}
