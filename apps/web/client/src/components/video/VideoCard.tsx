import { cn } from '../../lib/utils';
import type { VideoItem } from '../../api/videos';

interface VideoCardProps {
  video: VideoItem;
  onClick: () => void;
}

export function VideoCard({ video, onClick }: VideoCardProps) {
  const hasRating = video.rating != null && video.rating > 0;

  return (
    <button
      onClick={onClick}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.03] bg-surface-2/30 text-left transition-all duration-300 hover:-translate-y-1.5 hover:border-brand-500/40 hover:bg-surface-2/60 hover:shadow-lg hover:shadow-brand-500/5 cursor-pointer active:scale-[0.98] tablet:active:scale-100 tablet:hover:-translate-y-1.5"
    >
      {/* Cover image area */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-surface-3">
        {video.cover_url ? (
          <img
            src={video.cover_url}
            alt={video.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface-3 to-surface-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-gray-600 group-hover:text-brand-400 transition-colors duration-300"
            >
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
        )}

        {/* Ambient bottom gradient overlay on image */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

        {/* Floating Category Badge (Top-Left) */}
        {video.video_type && (
          <span className="absolute top-2 left-2 z-10 rounded-lg bg-brand-600/80 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-white tracking-wide uppercase shadow-sm">
            {video.video_type}
          </span>
        )}

        {/* Floating Rating Badge (Top-Right) */}
        {hasRating && (
          <span className="absolute top-2 right-2 z-10 flex items-center gap-0.5 bg-black/60 backdrop-blur-md px-1.5 py-0.5 rounded-lg text-[10.5px] font-bold text-amber-400 border border-white/5 shadow-sm">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="text-amber-400"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            {video.rating!.toFixed(1)}
          </span>
        )}

        {/* Floating Video Status (Bottom-Left overlay) */}
        {video.status && (
          <span className="absolute bottom-2 left-2 right-2 z-10 truncate text-[10px] font-medium text-brand-200 bg-brand-500/10 border border-brand-500/20 backdrop-blur-md px-2 py-0.5 rounded-md text-center">
            {video.status}
          </span>
        )}
      </div>

      {/* Info Body */}
      <div className="flex flex-col gap-1 p-3">
        <h3 className="line-clamp-1 text-sm font-semibold text-gray-200 group-hover:text-brand-300 transition-colors duration-300">
          {video.title}
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          {video.year && <span>{video.year}</span>}
          {video.year && video.area && <span className="text-gray-700">•</span>}
          {video.area && <span className="truncate max-w-[80px]">{video.area}</span>}
        </div>
      </div>
    </button>
  );
}
