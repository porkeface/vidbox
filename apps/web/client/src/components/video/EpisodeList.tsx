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
    <div className="flex flex-col gap-4">
      {/* Play source tabs */}
      {playSources.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {playSources.map((source, idx) => (
            <button
              key={source.name}
              onClick={() => onSourceChange(idx)}
              className={clsx(
                'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                idx === activeSourceIndex
                  ? 'bg-brand-600 text-white'
                  : 'bg-surface-3 text-gray-400 hover:bg-surface-4 hover:text-gray-200',
              )}
            >
              {source.name}
            </button>
          ))}
        </div>
      )}

      {/* Episode grid */}
      {activeSource && (
        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
          {activeSource.episodes.map((ep, idx) => (
            <button
              key={`${ep.url}-${idx}`}
              onClick={() => onEpisodeChange(activeSourceIndex, idx)}
              className={clsx(
                'rounded-md px-2 py-1.5 text-xs font-medium transition-colors truncate',
                idx === activeEpisodeIndex
                  ? 'bg-brand-600 text-white'
                  : 'bg-surface-3 text-gray-400 hover:bg-surface-4 hover:text-gray-200',
              )}
              title={ep.name}
            >
              {formatEpisodeLabel(ep.name, idx)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
