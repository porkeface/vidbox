import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';

import { VideoPlayer } from '../components/video/VideoPlayer';
import { EpisodeList } from '../components/video/EpisodeList';
import { useVideoDetail } from '../hooks/useVideos';
import { useHistory, useUpsertHistory, useFavorites, useAddFavorite, useRemoveFavorite } from '../hooks/useUserData';
import { cn } from '../lib/utils';

export function PlayerPage() {
  const { sourceId, videoId } = useParams<{ sourceId: string; videoId: string }>();
  const navigate = useNavigate();

  const { data: detail, isLoading, isError, error } = useVideoDetail(sourceId ?? null, videoId ?? null);
  const { data: history } = useHistory();
  const upsertHistory = useUpsertHistory();

  const { data: favorites } = useFavorites();
  const addFavoriteMutation = useAddFavorite();
  const removeFavoriteMutation = useRemoveFavorite();

  const isFavorited = favorites?.some(f => f.source_id === sourceId && f.video_id === videoId);
  const favoriteItem = favorites?.find(f => f.source_id === sourceId && f.video_id === videoId);

  const handleToggleFavorite = () => {
    if (isFavorited && favoriteItem) {
      removeFavoriteMutation.mutate(favoriteItem.id);
    } else if (detail) {
      addFavoriteMutation.mutate({
        source_id: sourceId!,
        video_id: videoId!,
        title: detail.title,
        cover_url: detail.cover_url,
        video_type: detail.video_type,
      });
    }
  };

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

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="mb-5 inline-flex items-center gap-2 rounded-xl bg-surface-2/40 border border-white/[0.03] px-3.5 py-2 text-sm font-medium text-gray-400 hover:text-white hover:border-white/10 hover:bg-surface-2/70 transition-all duration-300 cursor-pointer shadow-sm transform active:scale-95"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-transform duration-300 group-hover:-translate-x-1"
        >
          <path d="m12 19-7-7 7-7" />
          <path d="M19 12H5" />
        </svg>
        Back to Browse
      </button>

      {/* Desktop: two-column layout */}
      <div className="flex flex-col lg:flex-row gap-7">
        {/* Left column: video + info */}
        <div className="flex-1 min-w-0 lg:w-2/3">
          {/* Video player */}
          {currentSrc ? (
            <div className="relative group/player animate-fade-in">
              {/* Ambient glowing backdrop backing the player */}
              <div className="absolute inset-0 -m-3 rounded-3xl bg-gradient-to-tr from-brand-600/10 via-purple-600/5 to-pink-500/10 opacity-70 blur-2xl group-hover/player:opacity-95 transition-opacity duration-500 pointer-events-none" />
              
              <div className="relative rounded-2xl overflow-hidden bg-black shadow-2xl border border-white/[0.03] z-10">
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
              </div>
            </div>
          ) : (
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black border border-white/[0.02] flex items-center justify-center shadow-lg">
              <p className="text-sm text-gray-500">No playable source available</p>
            </div>
          )}

          {/* Video title + metadata */}
          <div className="mt-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white leading-tight">{detail.title}</h1>
              <button
                onClick={handleToggleFavorite}
                disabled={addFavoriteMutation.isPending || removeFavoriteMutation.isPending}
                className={cn(
                  "shrink-0 flex items-center gap-1.5 rounded-xl border px-4.5 py-2.5 text-xs font-bold transition-all duration-300 transform active:scale-95 cursor-pointer shadow-md select-none",
                  isFavorited
                    ? "bg-red-500/10 text-red-400 border-red-500/35 hover:bg-red-500/20 shadow-red-500/5"
                    : "bg-surface-2/40 text-gray-400 border-white/[0.04] hover:text-white hover:border-white/10 hover:bg-surface-2/70 hover:shadow-lg hover:shadow-black/10"
                )}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill={isFavorited ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth={isFavorited ? "0" : "2.5"}
                  className={cn("w-3.5 h-3.5", isFavorited ? "text-red-500 animate-pulse" : "text-gray-400")}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
                </svg>
                <span>{isFavorited ? 'Favorited' : 'Bookmark'}</span>
              </button>
            </div>

            {/* Metadata Pills */}
            <div className="mt-3.5 flex flex-wrap gap-2 items-center">
              {detail.rating != null && detail.rating > 0 && (
                <span className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 text-xs font-bold text-amber-400 shadow-sm">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  {detail.rating.toFixed(1)}
                </span>
              )}
              {detail.video_type && (
                <span className="rounded-lg bg-brand-500/10 border border-brand-500/25 px-2.5 py-1 text-xs font-bold text-brand-300 shadow-sm uppercase tracking-wider">
                  {detail.video_type}
                </span>
              )}
              {detail.year && (
                <span className="rounded-lg bg-white/[0.03] border border-white/[0.05] px-2.5 py-1 text-xs font-semibold text-gray-300 shadow-sm">
                  {detail.year}
                </span>
              )}
              {detail.area && (
                <span className="rounded-lg bg-white/[0.03] border border-white/[0.05] px-2.5 py-1 text-xs font-semibold text-gray-300 shadow-sm">
                  {detail.area}
                </span>
              )}
              {detail.status && (
                <span className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-400 shadow-sm">
                  {detail.status}
                </span>
              )}
            </div>

            {/* Description card */}
            {detail.description && (
              <div className="mt-6 rounded-2xl border border-white/[0.02] bg-surface-2/15 p-5 backdrop-blur-sm shadow-md">
                <h3 className="text-xs font-bold tracking-widest text-gray-400 uppercase mb-2">Overview</h3>
                <p className="text-sm leading-relaxed text-gray-300 font-normal">
                  {detail.description}
                </p>
              </div>
            )}

            {/* Director + Cast Row */}
            {(detail.director || detail.actors?.length) && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-white/[0.02] bg-surface-2/15 p-5 backdrop-blur-sm shadow-md">
                {detail.director && (
                  <div>
                    <span className="block text-[11px] font-bold uppercase tracking-widest text-gray-500 mb-1">Director</span>
                    <span className="text-sm text-gray-200 font-semibold">{detail.director}</span>
                  </div>
                )}
                {detail.actors && detail.actors.length > 0 && (
                  <div>
                    <span className="block text-[11px] font-bold uppercase tracking-widest text-gray-500 mb-1">Cast Members</span>
                    <span className="text-sm text-gray-200 font-medium leading-relaxed">{detail.actors.join(', ')}</span>
                  </div>
                )}
              </div>
            )}

            {/* Tags */}
            {detail.tags && detail.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {detail.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-white/[0.03] bg-surface-2/20 px-3 py-1.5 text-xs font-semibold text-gray-400 hover:border-brand-500/20 hover:text-brand-300 hover:bg-brand-500/5 transition-all duration-300 cursor-default"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: episode list */}
        <div className="lg:w-1/3 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto pr-1">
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
