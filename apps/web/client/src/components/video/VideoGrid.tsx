import type { VideoItem } from '../../api/videos';
import { VideoCard } from './VideoCard';
import { Spinner } from '../ui/Spinner';

interface VideoGridProps {
  videos: VideoItem[];
  onVideoClick: (video: VideoItem) => void;
  loading?: boolean;
  emptyMessage?: string;
}

export function VideoGrid({
  videos,
  onVideoClick,
  loading,
  emptyMessage = 'No videos found.',
}: VideoGridProps) {
  if (loading && videos.length === 0) {
    return <Spinner className="py-16" />;
  }

  if (!loading && videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-16 text-gray-500">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-gray-600"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
          <path d="M11 8v6" />
          <path d="M8 11h6" />
        </svg>
        <p className="text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {videos.map((video) => (
        <VideoCard
          key={`${video.source_id}-${video.id}`}
          video={video}
          onClick={() => onVideoClick(video)}
        />
      ))}
    </div>
  );
}
