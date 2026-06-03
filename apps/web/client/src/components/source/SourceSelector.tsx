import { Link } from 'react-router-dom';
import { useSources } from '../../hooks/useSources';
import { useSourceStore } from '../../stores/source';
import { cn } from '../../lib/utils';
import { Spinner } from '../ui/Spinner';

const typeBadgeColor: Record<string, string> = {
  maccms: 'bg-emerald-500/15 text-emerald-400',
  emby: 'bg-sky-500/15 text-sky-400',
  jellyfin: 'bg-purple-500/15 text-purple-400',
  alist: 'bg-amber-500/15 text-amber-400',
  webdav: 'bg-rose-500/15 text-rose-400',
  smb: 'bg-orange-500/15 text-orange-400',
  local: 'bg-gray-500/15 text-gray-400',
};

export function SourceSelector() {
  const { data: sources, isLoading } = useSources();
  const activeSourceId = useSourceStore((s) => s.activeSourceId);
  const setActiveSourceId = useSourceStore((s) => s.setActiveSourceId);

  if (isLoading) {
    return <Spinner className="py-4" />;
  }

  if (!sources || sources.length === 0) {
    return (
      <div className="flex items-center gap-2 py-3 text-sm text-gray-500">
        <span>No sources configured.</span>
        <Link
          to="/settings"
          className="text-brand-400 hover:text-brand-300 underline transition-colors"
        >
          Add a source
        </Link>
      </div>
    );
  }

  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
      {sources.map((source) => {
        const isActive = source.id === activeSourceId;
        return (
          <button
            key={source.id}
            onClick={() => setActiveSourceId(source.id)}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'border-brand-500 bg-brand-600/15 text-brand-300'
                : 'border-gray-800 bg-surface-2 text-gray-400 hover:border-gray-700 hover:text-gray-200',
            )}
          >
            <span className="truncate max-w-[120px]">{source.name}</span>
            <span
              className={cn(
                'rounded px-1.5 py-0.5 text-[10px] font-medium',
                typeBadgeColor[source.type] ?? 'bg-gray-500/15 text-gray-400',
              )}
            >
              {source.type}
            </span>
          </button>
        );
      })}
    </div>
  );
}
