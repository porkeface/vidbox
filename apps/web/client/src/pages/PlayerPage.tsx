import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';

import { VideoPlayer } from '../components/video/VideoPlayer';
import { EpisodeList } from '../components/video/EpisodeList';
import { useVideoDetail } from '../hooks/useVideos';
import { useHistory, useUpsertHistory } from '../hooks/useUserData';

export function PlayerPage() {
  const { sourceId, videoId } = useParams<{ sourceId: string; videoId: string }>();
  const navigate = useNavigate();

  const { data: detail, isLoading, isError, error } = useVideoDetail(sourceId ?? null, videoId ?? null);
  const { data: history } = useHistory();
  const upsertHistory = useUpsertHistory();

  const [activeSourceIndex, setActiveSourceIndex] = useState(0);
  const [activeEpisodeIndex, setActiveEpisodeIndex] = useState(0);

  // Auto-select the source with playable URLs (m3u8/mp4 preferred over share links)
  useEffect(() => {
    if (!detail?.play_sources?.length) return;
    const playableIdx = detail.play_sources.findIndex((s) =>
      s.episodes.some((ep) => ep.url.includes('.m3u8') || ep.url.endsWith('.mp4')),
    );
    if (playableIdx > 0) {
      setActiveSourceIndex(playableIdx);
    }
  }, [detail?.play_sources]);

  // Track whether we've restored resume position
  const resumedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestProgressRef = useRef({
    currentTime: 0,
    duration: 0,
    episodeIndex: 0,
    episodeName: undefined as string | undefined,
  });

  // Get current episode URL
  const currentEpisode = detail?.play_sources?.[activeSourceIndex]?.episodes?.[activeEpisodeIndex];
  const currentSrc = currentEpisode?.url ?? '';

  // Restore resume position from history
  useEffect(() => {
    if (!detail || !history || resumedRef.current) return;

    const historyItem = history.find(
      (h) => h.source_id === sourceId && h.video_id === videoId,
    );

    if (historyItem) {
      // Find matching source by name, fallback to 0
      let sourceIdx = detail.play_sources.findIndex(
        (s) => s.name === historyItem.episode_name,
      );
      if (sourceIdx < 0) sourceIdx = 0;

      const epIdx = historyItem.episode_index ?? 0;
      // Validate episode index is within bounds
      const maxEp = detail.play_sources[sourceIdx]?.episodes?.length ?? 0;
      const safeEpIdx = maxEp > 0 ? Math.min(epIdx, maxEp - 1) : 0;

      setActiveSourceIndex(sourceIdx);
      setActiveEpisodeIndex(safeEpIdx);
    }

    resumedRef.current = true;
  }, [detail, history, sourceId, videoId]);

  // Debounced history save — store episode info in ref to avoid stale closure
  const scheduleHistorySave = useCallback(
    (currentTime: number, duration: number) => {
      latestProgressRef.current = {
        currentTime,
        duration,
        episodeIndex: activeEpisodeIndex,
        episodeName: currentEpisode?.name,
      };

      if (saveTimerRef.current) return;

      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        const { currentTime: pos, duration: dur, episodeIndex: epIdx, episodeName: epName } =
          latestProgressRef.current;
        if (!detail || !sourceId || !videoId || dur <= 0) return;

        upsertHistory.mutate({
          source_id: sourceId,
          video_id: videoId,
          title: detail.title,
          cover_url: detail.cover_url,
          episode_name: epName,
          episode_index: epIdx,
          play_position: Math.floor(pos),
          duration: Math.floor(dur),
        });
      }, 10_000);
    },
    [detail, sourceId, videoId, activeEpisodeIndex, currentEpisode?.name, upsertHistory],
  );

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Handle episode change
  function handleEpisodeChange(sourceIdx: number, episodeIdx: number) {
    setActiveSourceIndex(sourceIdx);
    setActiveEpisodeIndex(episodeIdx);
    resumedRef.current = true; // Don't auto-resume when user picks manually
  }

  function handleSourceChange(index: number) {
    setActiveSourceIndex(index);
    setActiveEpisodeIndex(0);
  }

  // Loading state
  if (isLoading) {
    return (
      <main className="flex items-center justify-center py-32">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </main>
    );
  }

  // Error state
  if (isError || !detail) {
    return (
      <main className="flex flex-col items-center justify-center gap-4 py-32">
        <p className="text-sm text-red-400">
          Failed to load video: {error?.message ?? 'Unknown error'}
        </p>
        <button
          onClick={() => navigate(-1)}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500 transition-colors"
        >
          Go Back
        </button>
      </main>
    );
  }

  // Build metadata chips
  const metaChips: string[] = [];
  if (detail.video_type) metaChips.push(detail.video_type);
  if (detail.year) metaChips.push(String(detail.year));
  if (detail.area) metaChips.push(detail.area);
  if (detail.rating) metaChips.push(`${detail.rating}`);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="mb-4 flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-100 transition-colors"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m12 19-7-7 7-7" />
          <path d="M19 12H5" />
        </svg>
        Back
      </button>

      {/* Desktop: two-column layout */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left column: video + info */}
        <div className="flex-1 min-w-0 lg:w-2/3">
          {/* Video player */}
          {currentSrc ? (
            <VideoPlayer
              key={currentSrc}
              src={currentSrc}
              poster={detail.cover_url}
              autoPlay
              onTimeUpdate={scheduleHistorySave}
              onEnded={() => {
                // Auto-play next episode
                const eps = detail.play_sources[activeSourceIndex]?.episodes;
                if (eps && activeEpisodeIndex < eps.length - 1) {
                  setActiveEpisodeIndex((prev) => prev + 1);
                }
              }}
            />
          ) : (
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black flex items-center justify-center">
              <p className="text-sm text-gray-500">No playable source available</p>
            </div>
          )}

          {/* Video title + metadata */}
          <div className="mt-4">
            <h1 className="text-xl font-bold text-gray-100">{detail.title}</h1>

            {metaChips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {metaChips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-surface-3 px-2.5 py-0.5 text-xs font-medium text-gray-400"
                  >
                    {chip}
                  </span>
                ))}
                {detail.status && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                    {detail.status}
                  </span>
                )}
              </div>
            )}

            {/* Director + Actors */}
            {(detail.director || detail.actors?.length) && (
              <div className="mt-3 space-y-1 text-sm text-gray-400">
                {detail.director && (
                  <p>
                    <span className="text-gray-500">Director: </span>
                    {detail.director}
                  </p>
                )}
                {detail.actors && detail.actors.length > 0 && (
                  <p>
                    <span className="text-gray-500">Cast: </span>
                    {detail.actors.join(', ')}
                  </p>
                )}
              </div>
            )}

            {/* Description */}
            {detail.description && (
              <p className="mt-3 text-sm leading-relaxed text-gray-500 line-clamp-4">
                {detail.description}
              </p>
            )}

            {/* Tags */}
            {detail.tags && detail.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {detail.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-gray-500"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: episode list */}
        <div className="lg:w-1/3 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
          <EpisodeList
            playSources={detail.play_sources ?? []}
            activeSourceIndex={activeSourceIndex}
            activeEpisodeIndex={activeEpisodeIndex}
            onSourceChange={handleSourceChange}
            onEpisodeChange={handleEpisodeChange}
          />
        </div>
      </div>
    </main>
  );
}
