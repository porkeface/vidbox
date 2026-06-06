import { clsx } from 'clsx';

interface Episode {
  name: string;
  url: string;
}

interface PlaySource {
  name: string;
  episodes: Episode[];
}

interface EpisodeListProps {
  playSources: PlaySource[];
  activeSourceIndex: number;
  activeEpisodeIndex: number;
  onSourceChange: (index: number) => void;
  onEpisodeChange: (sourceIndex: number, episodeIndex: number) => void;
}

function formatEpisodeLabel(name: string, index: number): string {
  // If name already contains episode indicator like "第X集", use as-is
  if (/第\s*\d+/.test(name)) return name;
  // Otherwise show index + 1
  return `EP${index + 1}`;
}

export function EpisodeList({
  playSources,
  activeSourceIndex,
  activeEpisodeIndex,
  onSourceChange,
  onEpisodeChange,
}: EpisodeListProps) {
  const activeSource = playSources[activeSourceIndex];

  if (!playSources.length) {
    return (
      <div className="rounded-lg border border-gray-800 bg-surface-1 p-4 text-center text-sm text-gray-500">
        No episodes available
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.02] bg-surface-2/10 backdrop-blur-sm p-4 shadow-xl">
      <div className="flex items-center justify-between border-b border-white/[0.04] pb-3">
        <h3 className="text-sm font-semibold tracking-wide text-gray-200">Episodes List</h3>
        <span className="text-xs text-gray-500 font-medium">{activeSource?.episodes.length ?? 0} available</span>
      </div>

      {/* Play source tabs */}
      {playSources.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {playSources.map((source, idx) => (
            <button
              key={source.name}
              onClick={() => onSourceChange(idx)}
              className={clsx(
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer touch-target',
                idx === activeSourceIndex
                  ? 'bg-brand-500/10 text-brand-300 border border-brand-500/30 shadow-inner'
                  : 'bg-surface-3/40 text-gray-400 hover:bg-surface-3/80 hover:text-gray-200 border border-transparent',
              )}
            >
              {source.name}
            </button>
          ))}
        </div>
      )}

      {/* Episode grid:
          - Mobile (< tablet): horizontal scroll strip
          - Tablet/Desktop (>= tablet): grid layout for sidebar
      */}
      {activeSource && (
        <>
          {/* Mobile: horizontal scroll */}
          <div className="tablet:hidden flex gap-2 overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
            {activeSource.episodes.map((ep, idx) => (
              <button
                key={`${ep.url}-${idx}`}
                onClick={() => onEpisodeChange(activeSourceIndex, idx)}
                className={clsx(
                  'shrink-0 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all duration-200 border cursor-pointer touch-target',
                  idx === activeEpisodeIndex
                    ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-500/25 border-brand-500'
                    : 'bg-surface-3/30 border-white/[0.02] text-gray-400 hover:border-white/[0.08] hover:bg-surface-3/60 hover:text-white',
                )}
                title={ep.name}
              >
                {formatEpisodeLabel(ep.name, idx)}
              </button>
            ))}
          </div>

          {/* Tablet/Desktop: grid layout */}
          <div className="hidden tablet:grid tablet:grid-cols-4 xl:grid-cols-5 gap-2">
            {activeSource.episodes.map((ep, idx) => (
              <button
                key={`${ep.url}-${idx}`}
                onClick={() => onEpisodeChange(activeSourceIndex, idx)}
                className={clsx(
                  'rounded-xl px-2 py-2.5 text-xs font-semibold transition-all duration-200 truncate border cursor-pointer touch-target',
                  idx === activeEpisodeIndex
                    ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-500/25 border-brand-500'
                    : 'bg-surface-3/30 border-white/[0.02] text-gray-400 hover:border-white/[0.08] hover:bg-surface-3/60 hover:text-white',
                )}
                title={ep.name}
              >
                {formatEpisodeLabel(ep.name, idx)}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
