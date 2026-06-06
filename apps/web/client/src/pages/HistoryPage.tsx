import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHistory, useDeleteHistory, useClearHistory } from '../hooks/useUserData';
import { Spinner } from '../components/ui/Spinner';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export function HistoryPage() {
  const { data: history, isLoading, isError, error } = useHistory();
  const deleteMutation = useDeleteHistory();
  const clearMutation = useClearHistory();
  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);

  function formatTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function formatWatchedAt(ts: number): string {
    const d = new Date(ts * 1000);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `${diffH}h ago`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 7) return `${diffD}d ago`;
    return d.toLocaleDateString();
  }

  return (
    <main className="mx-auto max-w-6xl px-4 md:px-6 py-5 md:py-8">
      <div className="mb-6 md:mb-8 flex flex-col xs:flex-row items-start xs:items-baseline justify-between gap-3 border-b border-white/[0.04] pb-4">
        <div>
          <h1 className="text-fluid-2xl font-extrabold text-white">Watch History</h1>
          <p className="text-sm text-gray-500 mt-1">Keep track of your viewing progress</p>
        </div>
        <div className="flex items-center gap-3">
          {history && history.length > 0 && (
            <>
              <span className="rounded-full bg-brand-500/10 border border-brand-500/30 px-3 py-1 text-xs font-semibold text-brand-300">
                {history.length} entries
              </span>
              <button
                onClick={() => setConfirmClear(true)}
                className="rounded-xl border border-red-500/20 px-4 py-2 text-xs font-bold text-red-400 hover:bg-red-500/10 hover:border-red-500/30 transition-all duration-300 transform active:scale-95 cursor-pointer touch-target"
              >
                Clear All
              </button>
            </>
          )}
        </div>
      </div>

      {isLoading && (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8 text-brand-500" />
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400 shadow-md">
          Failed to load history: {error.message}
        </div>
      )}

      {history && history.length === 0 && !isLoading && (
        <div className="rounded-3xl border border-white/[0.02] bg-surface-2/20 backdrop-blur-sm p-12 text-center max-w-md mx-auto shadow-xl">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.02] border border-white/[0.04] text-gray-400 mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-6 h-6 text-gray-500">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-300">No watch history yet</p>
          <p className="text-xs text-gray-500 mt-1 max-w-[240px] mx-auto">Your watched videos will show up here, so you can pick up where you left off.</p>
          <button
            onClick={() => navigate('/')}
            className="mt-5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-brand-500/25 hover:opacity-95 transition-all cursor-pointer transform active:scale-95"
          >
            Browse Videos
          </button>
        </div>
      )}

      {history && history.length > 0 && (
        <div className="space-y-3">
          {history.map((item) => {
            const hasProgress = item.play_position > 0 && item.duration !== undefined && item.duration !== null && item.duration > 0;
            const progressPercent = (hasProgress && item.duration) ? Math.min(100, (item.play_position / item.duration) * 100) : 0;

            return (
              <div
                key={item.id}
                className="group flex items-center gap-4.5 rounded-2xl border border-white/[0.03] bg-surface-2/20 px-5 py-3.5 transition-all duration-300 hover:border-brand-500/30 hover:bg-surface-2/40 hover:shadow-md cursor-pointer"
                onClick={() => navigate(`/watch/${item.source_id}/${item.video_id}`)}
              >
                {item.cover_url ? (
                  <img
                    src={item.cover_url}
                    alt={item.title}
                    className="h-16 w-11 shrink-0 rounded-lg object-cover border border-white/5 group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <div className="flex h-16 w-11 shrink-0 items-center justify-center rounded-lg bg-surface-3 border border-white/5 text-xs text-gray-500 font-bold">
                    {item.title.charAt(0)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold text-gray-200 group-hover:text-brand-300 transition-colors duration-300">{item.title}</p>
                  
                  {/* Info row */}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 font-medium">
                    {item.episode_name && (
                      <span className="text-brand-300 font-semibold">{item.episode_name}</span>
                    )}
                    {item.episode_name && <span>•</span>}
                    {item.play_position > 0 && (
                      <span>
                        {formatTime(item.play_position)}
                        {item.duration ? ` / ${formatTime(item.duration)}` : ''}
                      </span>
                    )}
                    <span>•</span>
                    <span className="text-gray-500">{formatWatchedAt(item.watched_at)}</span>
                  </div>

                  {/* Horizontal progress bar */}
                  {hasProgress && (
                    <div className="mt-2 max-w-[200px] h-1 bg-white/5 rounded-full overflow-hidden shadow-inner">
                      <div
                        className="h-full bg-gradient-to-r from-brand-600 to-indigo-500 rounded-full"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  )}
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteMutation.mutate(item.id);
                  }}
                  className="shrink-0 rounded-xl bg-transparent hover:bg-red-500/10 border border-transparent hover:border-red-500/20 p-2.5 text-gray-600 hover:text-red-400 transition-all duration-300 transform active:scale-90 cursor-pointer touch-target"
                  aria-label="Remove from history"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear Watch History"
        message="Are you sure you want to clear all watch history? This action cannot be undone."
        confirmLabel="Clear All"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => { setConfirmClear(false); clearMutation.mutate(); }}
        onCancel={() => setConfirmClear(false)}
      />
    </main>
  );
}
