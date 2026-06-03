import { cn } from '../../lib/utils';
import type { VideoItem } from '../../api/videos';

interface VideoCardProps {
  video: VideoItem;
  onClick: () => void;
}

export function VideoCard({ video, onClick }: VideoCardProps) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col overflow-hidden rounded-lg border border-gray-800/50 bg-surface-2 text-left transition-colors hover:border-brand-500/30"
    >
      {/* Cover image */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-surface-3">
        {video.cover_url ? (
          <img
            src={video.cover_url}
            alt={video.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface-3 to-surface-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-gray-600"
            >
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-col gap-1 p-3">
        <h3 className="line-clamp-2 text-sm font-medium text-gray-100 group-hover:text-brand-300 transition-colors">
          {video.title}
        </h3>
        <div className="flex items-center gap-1.5 flex-wrap">
          {video.year && (
            <span className="text-xs text-gray-500">{video.year}</span>
          )}
          {video.video_type && (
            <span className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-medium text-gray-400">
              {video.video_type}
            </span>
          )}
          {video.rating != null && video.rating > 0 && (
            <span className="flex items-center gap-0.5 text-xs text-amber-400">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              {video.rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
