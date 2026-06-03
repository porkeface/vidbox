export function SettingsPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-bold text-gray-100">Settings</h1>
      <p className="text-gray-400">Application settings will go here.</p>
      <a
        href="/"
        className="mt-4 rounded-lg bg-surface-3 px-4 py-2 text-sm font-medium text-gray-200 hover:bg-surface-4 transition-colors"
      >
        Back to Home
      </a>
    </main>
  );
}
