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

/* ────────────── Desktop top-nav link ────────────── */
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

/* ────────────── Mobile bottom-tab item ────────────── */
function TabItem({
  to,
  icon,
  label,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
}) {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link
      to={to}
      className={cn(
        'flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 transition-colors duration-200',
        isActive ? 'text-brand-400' : 'text-gray-500 active:text-gray-300',
      )}
    >
      <span className="relative">
        {icon}
        {isActive && (
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-brand-500 shadow-[0_0_6px_#6366f1]" />
        )}
      </span>
      <span className="text-[10px] font-semibold tracking-wide">{label}</span>
    </Link>
  );
}

/* ────────────── SVG icons (inline, no extra deps) ────────────── */
const IconBrowse = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
  </svg>
);
const IconHeart = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);
const IconHistory = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <path d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
  </svg>
);
const IconDownload = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" />
  </svg>
);
const IconSettings = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" />
  </svg>
);

/* ────────────── Logo component ────────────── */
function Logo() {
  return (
    <Link
      to="/"
      className="flex items-center gap-2 group text-lg font-extrabold tracking-tight transition-transform duration-300 active:scale-95"
    >
      <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-brand-600 to-purple-600 shadow-md shadow-brand-500/20 group-hover:shadow-brand-500/40 transition-all duration-300">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-4.5 w-4.5 text-white transform group-hover:scale-110 transition-transform duration-300"
        >
          <path d="M12.378 1.602a.75.75 0 00-.756 0L3 6.632l9 5.25 9-5.25-8.622-5.03zM21.75 7.93l-9 5.25v9l8.628-5.032a.75.75 0 00.372-.648V7.93zM11.25 22.18v-9l-9-5.25v8.59a.75.75 0 00.372.648l8.628 5.033z" />
        </svg>
        <div className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-pink-500 border border-white/20 animate-ping opacity-75" />
      </div>
      <span className="bg-gradient-to-r from-white via-brand-200 to-brand-400 bg-clip-text text-transparent group-hover:from-white group-hover:to-brand-300 transition-all duration-300">
        VidBox
      </span>
    </Link>
  );
}

/* ────────────── Layout ────────────── */
function Layout({ children }: { children: React.ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const checkKey = () => {
      setIsUnlocked(!!localStorage.getItem('download_key'));
    };
    checkKey();
    window.addEventListener('storage', checkKey);
    return () => window.removeEventListener('storage', checkKey);
  }, [location.pathname]);

  // Hide chrome on the offline player (immersive)
  const isImmersive = location.pathname === '/play-offline';

  return (
    <div className="min-h-screen bg-[#07070a] bg-ambient-glow text-gray-100 flex flex-col">
      {/* ── Top header: visible on tablet & desktop only ── */}
      {!isImmersive && (
        <header className="hidden md:block sticky top-0 z-50 glass-panel border-b border-white/[0.02]">
          <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
            <Logo />
            <div className="flex items-center gap-2">
              <NavLink to="/">Browse</NavLink>
              <NavLink to="/favorites">Favorites</NavLink>
              <NavLink to="/history">History</NavLink>
              {isUnlocked && <NavLink to="/downloads">Downloads</NavLink>}
              <NavLink to="/settings">Settings</NavLink>
            </div>
          </nav>
        </header>
      )}

      {/* ── Main content ── */}
      <div className={cn(
        'flex-1 w-full animate-fade-in',
        // Bottom padding for mobile tab bar
        !isImmersive && 'pb-[calc(4rem+env(safe-area-inset-bottom,0px))] md:pb-0',
      )}>
        {children}
      </div>

      {/* ── Mobile bottom tab bar ── */}
      {!isImmersive && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 glass-panel border-t border-white/[0.06]"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="flex items-stretch h-16">
            <TabItem to="/" icon={IconBrowse} label="Browse" />
            <TabItem to="/favorites" icon={IconHeart} label="Favorites" />
            <TabItem to="/history" icon={IconHistory} label="History" />
            {isUnlocked && <TabItem to="/downloads" icon={IconDownload} label="Downloads" />}
            <TabItem to="/settings" icon={IconSettings} label="Settings" />
          </div>
        </nav>
      )}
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
