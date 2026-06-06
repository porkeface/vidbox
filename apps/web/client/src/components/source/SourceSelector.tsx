import { Link } from 'react-router-dom';
import { useSources } from '../../hooks/useSources';
import { useSourceStore } from '../../stores/source';
import { cn } from '../../lib/utils';
import { Spinner } from '../ui/Spinner';

const typeBadgeColor: Record<string, string> = {
  maccms: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
  emby: 'bg-sky-500/10 text-sky-400 border border-sky-500/20',
  jellyfin: 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
  alist: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
  webdav: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
  smb: 'bg-orange-500/10 text-orange-400 border border-orange-500/20',
  local: 'bg-gray-500/10 text-gray-400 border border-gray-500/20',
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
      <div className="flex items-center gap-2 py-3 text-sm text-gray-500 animate-pulse">
        <span>No sources configured.</span>
        <Link
          to="/settings"
          className="text-brand-400 hover:text-brand-300 font-semibold underline decoration-dotted underline-offset-4 transition-colors"
        >
          Add a source
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 13.5V3.75m0 9.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 3.75V16.5m12-3V3.75m0 9.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 3.75V16.5m-6-9V3.75m0 3.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 9.75V10.5" />
        </svg>
        <span>Active Sources</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin no-scrollbar">
        {sources.map((source) => {
          const isActive = source.id === activeSourceId;
          return (
            <button
              key={source.id}
              onClick={() => setActiveSourceId(source.id)}
              className={cn(
                'flex shrink-0 items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all duration-300 transform active:scale-95 touch-target',
                isActive
                  ? 'border-brand-500 bg-brand-500/10 shadow-[0_0_15px_rgba(99,102,241,0.15)] text-white'
                  : 'border-white/[0.04] bg-surface-2/40 text-gray-400 hover:border-white/[0.1] hover:bg-surface-2/70 hover:text-gray-200 shadow-sm',
              )}
            >
              {isActive && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-500"></span>
                </span>
              )}
              <span className="truncate max-w-[140px] font-semibold">{source.name}</span>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                  typeBadgeColor[source.type] ?? 'bg-gray-500/10 text-gray-400',
                )}
              >
                {source.type}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
