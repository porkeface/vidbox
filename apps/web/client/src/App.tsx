import { lazy, Suspense } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';

import { BrowsePage } from './pages/BrowsePage';
import { HistoryPage } from './pages/HistoryPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { SettingsPage } from './pages/SettingsPage';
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
        'text-sm transition-colors',
        isActive ? 'text-brand-400 font-medium' : 'text-gray-400 hover:text-gray-100',
      )}
    >
      {children}
    </Link>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface-0">
      <header className="sticky top-0 z-50 border-b border-gray-800 bg-surface-1/80 backdrop-blur-sm">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link
            to="/"
            className="text-base font-bold text-brand-400 hover:text-brand-300 transition-colors"
          >
            VidBox
          </Link>
          <div className="flex items-center gap-5">
            <NavLink to="/">Browse</NavLink>
            <NavLink to="/favorites">Favorites</NavLink>
            <NavLink to="/history">History</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </div>
        </nav>
      </header>
      {children}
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
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </Layout>
  );
}
