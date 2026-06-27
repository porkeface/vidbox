import { useState, useEffect } from 'react';
import { SourceManager } from '../components/source/SourceManager';
import { Spinner } from '../components/ui/Spinner';
import { cn } from '../lib/utils';

export function SettingsPage() {
  const [clickCount, setClickCount] = useState(0);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const savedKey = localStorage.getItem('download_key');
    if (savedKey) {
      setIsUnlocked(true);
    }
  }, []);

  const handleVersionClick = () => {
    if (isUnlocked) return;
    const nextCount = clickCount + 1;
    setClickCount(nextCount);

    if (nextCount >= 5) {
      setIsModalOpen(true);
      setClickCount(0);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsVerifying(true);

    try {
      const resp = await fetch('/api/auth/verify-download-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: passcode }),
      });

      if (!resp.ok) {
        throw new Error('Verification failed');
      }

      const data = await resp.json();
      if (data.valid) {
        localStorage.setItem('download_key', passcode);
        window.dispatchEvent(new Event('download-key-changed'));
        setIsUnlocked(true);
        setIsModalOpen(false);
        setPasscode('');
      } else {
        setError('Invalid authorization key');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLock = () => {
    localStorage.removeItem('download_key');
    window.dispatchEvent(new Event('download-key-changed'));
    setIsUnlocked(false);
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <SourceManager />

      {/* Unlocked Settings Status */}
      {isUnlocked && (
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 backdrop-blur-sm shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in">
          <div>
            <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              📥 Download Mode Unlocked (已解锁下载模式)
            </h3>
            <p className="text-xs text-gray-400 mt-1 max-w-md">
              Developer options and batch video download utilities are now enabled on the video play detail pages.
            </p>
          </div>
          <button
            onClick={handleLock}
            className="shrink-0 px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-bold transition-all duration-300 transform active:scale-95 cursor-pointer"
          >
            Lock Downloads (重新锁定)
          </button>
        </div>
      )}

      {/* Hidden Easter Egg Version Text */}
      <div className="pt-8 text-center">
        <button
          onClick={handleVersionClick}
          className="text-[11px] font-medium text-gray-600 hover:text-gray-500 cursor-pointer select-none transition-colors border-none bg-transparent outline-none focus:outline-none"
        >
          VidBox v0.1.0 • Build 2026.06
          {!isUnlocked && clickCount > 0 && clickCount < 5 && (
            <span className="ml-1 text-[10px] text-brand-500/50">({5 - clickCount} more clicks)</span>
          )}
        </button>
      </div>

      {/* Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/[0.04] bg-surface-1/90 p-6 shadow-2xl backdrop-blur-xl animate-zoom-in space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.04] pb-3">
              <h3 className="text-base font-bold text-white">Unlock Premium Tools</h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setClickCount(0);
                  setError(null);
                  setPasscode('');
                }}
                className="rounded-lg p-1 text-gray-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleVerify} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="passcode" className="text-xs font-semibold text-gray-400">
                  Enter authorization passcode to enable file downloads:
                </label>
                <input
                  id="passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  autoFocus
                  required
                  className="w-full rounded-xl border border-white/[0.04] bg-surface-2/40 px-4 py-3 text-sm text-white placeholder-gray-600 outline-none transition-all focus:border-brand-500 focus:bg-surface-3/60 focus:shadow-[0_0_15px_rgba(99,102,241,0.1)] focus:ring-1 focus:ring-brand-500/20"
                />
              </div>

              {error && (
                <div className="text-xs font-semibold text-red-400 animate-shake">
                  ⚠ {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.04]">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setClickCount(0);
                    setError(null);
                    setPasscode('');
                  }}
                  className="rounded-xl bg-surface-2 px-4 py-2.5 text-xs font-semibold text-gray-400 hover:text-gray-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isVerifying}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-brand-500/10 transition-all duration-300 cursor-pointer"
                >
                  {isVerifying ? (
                    <>
                      <Spinner className="h-3.5 w-3.5" />
                      Unlocking...
                    </>
                  ) : (
                    'Unlock'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
