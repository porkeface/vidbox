import { useState, useEffect, useMemo } from 'react';
import type { VideoItem } from '../../api/videos';
import { VideoCard } from './VideoCard';
import { Spinner } from '../ui/Spinner';

interface VideoGridProps {
  videos: VideoItem[];
  onVideoClick: (video: VideoItem) => void;
  loading?: boolean;
  emptyMessage?: string;
  hasNextPage?: boolean;
}

function useColumnCount() {
  const [columnCount, setColumnCount] = useState(6);

  useEffect(() => {
    const updateCount = () => {
      const width = window.innerWidth;
      if (width >= 1280) {
        setColumnCount(6);
      } else if (width >= 1024) {
        setColumnCount(5);
      } else if (width >= 768) {
        setColumnCount(4);
      } else if (width >= 640) {
        setColumnCount(3);
      } else if (width >= 480) {
        setColumnCount(3);
      } else {
        setColumnCount(2);
      }
    };

    updateCount();
    window.addEventListener('resize', updateCount, { passive: true });
    return () => window.removeEventListener('resize', updateCount);
  }, []);

  return columnCount;
}

export function VideoGrid({
  videos,
  onVideoClick,
  loading,
  emptyMessage = 'No videos found.',
  hasNextPage = false,
}: VideoGridProps) {
  const columnCount = useColumnCount();

  const displayVideos = useMemo(() => {
    if (loading || !hasNextPage || videos.length === 0) return videos;
    const remainder = videos.length % columnCount;
    return remainder === 0 ? videos : videos.slice(0, videos.length - remainder);
  }, [videos, columnCount, hasNextPage, loading]);

  if (loading && videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Spinner className="h-8 w-8 text-brand-500" />
        <span className="mt-3 text-sm text-gray-500 animate-pulse">Scanning video files...</span>
      </div>
    );
  }

  if (!loading && videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 px-4 rounded-3xl border border-white/[0.02] bg-surface-2/20 backdrop-blur-sm text-gray-500 max-w-lg mx-auto shadow-inner">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.02] text-gray-400 border border-white/[0.04]">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-gray-500"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
            <path d="M11 8v6" />
            <path d="M8 11h6" />
          </svg>
        </div>
        <p className="text-sm font-semibold text-gray-300 text-glow">{emptyMessage}</p>
        <p className="text-xs text-gray-500 text-center max-w-[280px]">Try searching for other keywords, checking your connection, or selecting another active source.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4">
      {displayVideos.map((video) => (
        <VideoCard
          key={`${video.source_id}-${video.id}`}
          video={video}
          onClick={() => onVideoClick(video)}
        />
      ))}
    </div>
  );
}
