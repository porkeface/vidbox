import { Routes, Route, Link } from 'react-router-dom';

import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface-0">
      <header className="border-b border-gray-800 bg-surface-1">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link
            to="/"
            className="text-base font-bold text-brand-400 hover:text-brand-300 transition-colors"
          >
            VidBox
          </Link>
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="text-sm text-gray-400 hover:text-gray-100 transition-colors"
            >
              Home
            </Link>
            <Link
              to="/settings"
              className="text-sm text-gray-400 hover:text-gray-100 transition-colors"
            >
              Settings
            </Link>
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
        <Route path="/" element={<HomePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </Layout>
  );
}
