import { useNavigate } from 'react-router-dom';
import { useHistory, useDeleteHistory, useClearHistory } from '../hooks/useUserData';
import { Spinner } from '../components/ui/Spinner';

export function HistoryPage() {
  const { data: history, isLoading, isError, error } = useHistory();
  const deleteMutation = useDeleteHistory();
  const clearMutation = useClearHistory();
  const navigate = useNavigate();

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
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-100">Watch History</h1>
          <p className="text-sm text-gray-500">
            {history ? `${history.length} entries` : 'Your viewing history'}
          </p>
        </div>
        {history && history.length > 0 && (
          <button
            onClick={() => {
              if (confirm('Clear all watch history?')) clearMutation.mutate();
            }}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
          >
            Clear All
          </button>
        )}
      </div>

      {isLoading && <Spinner className="py-12" />}

      {isError && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">
          Failed to load history: {error.message}
        </div>
      )}

      {history && history.length === 0 && !isLoading && (
        <div className="rounded-lg border border-gray-800 bg-surface-1 px-4 py-12 text-center">
          <p className="text-sm text-gray-500">No watch history yet.</p>
          <button
            onClick={() => navigate('/')}
            className="mt-3 text-sm text-brand-400 hover:text-brand-300 transition-colors"
          >
            Browse videos →
          </button>
        </div>
      )}

      {history && history.length > 0 && (
        <div className="space-y-2">
          {history.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-4 rounded-lg border border-gray-800 bg-surface-2 px-4 py-3 transition-colors hover:border-gray-700 cursor-pointer"
              onClick={() => navigate(`/watch/${item.source_id}/${item.video_id}`)}
            >
              {item.cover_url ? (
                <img
                  src={item.cover_url}
                  alt={item.title}
                  className="h-14 w-10 shrink-0 rounded object-cover"
                />
              ) : (
                <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded bg-surface-3 text-xs text-gray-500">
                  {item.title.charAt(0)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-100">{item.title}</p>
                <div className="mt-0.5 flex items-center gap-3 text-xs text-gray-500">
                  {item.episode_name && <span>{item.episode_name}</span>}
                  {item.play_position > 0 && (
                    <span>
                      {formatTime(item.play_position)}
                      {item.duration ? ` / ${formatTime(item.duration)}` : ''}
                    </span>
                  )}
                  <span>{formatWatchedAt(item.watched_at)}</span>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteMutation.mutate(item.id);
                }}
                className="shrink-0 rounded p-1.5 text-gray-600 hover:text-red-400 transition-colors"
                aria-label="Remove from history"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
