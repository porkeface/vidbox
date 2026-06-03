import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <main className="flex flex-col items-center justify-center gap-4 py-32">
      <h1 className="text-4xl font-bold text-brand-400">VidBox</h1>
      <p className="text-gray-400">Video Management Platform</p>
      <Link
        to="/settings"
        className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500 transition-colors"
      >
        Go to Settings
      </Link>
    </main>
  );
}
