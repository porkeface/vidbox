import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { tauriInvoke } from '../api/client';
import { VideoPlayer } from '../components/video/VideoPlayer';
import { EpisodeList } from '../components/video/EpisodeList';
import { useVideoDetail } from '../hooks/useVideos';
import { useHistory, useUpsertHistory, useFavorites, useAddFavorite, useRemoveFavorite } from '../hooks/useUserData';
import { cn } from '../lib/utils';
import { ConfirmDialog, AlertDialog } from '../components/ui/ConfirmDialog';

export function PlayerPage() {
  const { sourceId, videoId } = useParams<{ sourceId: string; videoId: string }>();
  const navigate = useNavigate();

  const { data: detail, isLoading, isError, error } = useVideoDetail(sourceId ?? null, videoId ?? null);
  const { data: history } = useHistory();
  const upsertHistory = useUpsertHistory();

  const { data: favorites } = useFavorites();
  const addFavoriteMutation = useAddFavorite();
  const removeFavoriteMutation = useRemoveFavorite();

  const isFavorited = favorites?.some(f => f.sourceId === sourceId && f.videoId === videoId);
  const favoriteItem = favorites?.find(f => f.sourceId === sourceId && f.videoId === videoId);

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

  const [isDownloadUnlocked, setIsDownloadUnlocked] = useState(false);
  const [selectedEpisodes, setSelectedEpisodes] = useState<number[]>([]);

  // Quality picker state
  const [qualityPickerOpen, setQualityPickerOpen] = useState(false);
  const [qualityVariants, setQualityVariants] = useState<Array<{ bandwidth: number; resolution: string | null; label: string; url: string }>>([]);
  const [qualityProbing, setQualityProbing] = useState(false);
  const [pendingDownloadIndices, setPendingDownloadIndices] = useState<number[]>([]);

  // Dialog state
  const [confirmState, setConfirmState] = useState<{ open: boolean; message: string; onConfirm: () => void }>({ open: false, message: '', onConfirm: () => {} });
  const [alertState, setAlertState] = useState<{ open: boolean; message: string }>({ open: false, message: '' });

  useEffect(() => {
    setIsDownloadUnlocked(!!localStorage.getItem('download_key'));
  }, []);

  const currentEpisodes = useMemo(() => {
    return detail?.play_sources?.[activeSourceIndex]?.episodes ?? [];
  }, [detail, activeSourceIndex]);

  useEffect(() => {
    setSelectedEpisodes([]);
  }, [activeSourceIndex]);

  const handleToggleEpisode = (index: number) => {
    setSelectedEpisodes((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const handleSelectAll = () => {
    if (selectedEpisodes.length === currentEpisodes.length) {
      setSelectedEpisodes([]);
    } else {
      setSelectedEpisodes(currentEpisodes.map((_, i) => i));
    }
  };

  const startDownloadsWithQuality = async (quality: string, indices: number[]) => {
    if (!detail || indices.length === 0) return;

    // Request storage permission on Android
    try {
      await tauriInvoke('request_storage_permission');
    } catch {
      // Permission request opened settings page, user needs to grant manually
    }

    let successCount = 0;
    for (const idx of indices) {
      const ep = currentEpisodes[idx];
      try {
        await tauriInvoke('start_download', {
          req: {
            url: ep.url,
            title: detail.title,
            episodeName: ep.name,
            quality,
          },
        });
        successCount++;
      } catch (err) {
        console.error('Failed to submit download task:', err);
      }
    }
    if (successCount > 0) {
      setConfirmState({
        open: true,
        message: `已成功将 ${successCount} 个任务加入后台下载队列！是否立即去"下载管理"查看进度？`,
        onConfirm: () => {
          setConfirmState({ open: false, message: '', onConfirm: () => {} });
          navigate('/downloads');
        },
      });
      setSelectedEpisodes([]);
    } else {
      setAlertState({ open: true, message: '添加下载任务失败，请检查后端服务是否正常。' });
    }
  };

  const handleDirectDownload = async () => {
    if (selectedEpisodes.length === 0 || !detail) return;

    // Check if any selected episodes are m3u8
    const m3u8Indices = selectedEpisodes.filter(idx => currentEpisodes[idx]?.url.includes('.m3u8'));
    const nonM3u8Indices = selectedEpisodes.filter(idx => !currentEpisodes[idx]?.url.includes('.m3u8'));

    // Download non-m3u8 episodes directly
    if (nonM3u8Indices.length > 0) {
      await startDownloadsWithQuality("auto", nonM3u8Indices);
    }

    // For m3u8 episodes, probe to check for quality variants
    if (m3u8Indices.length > 0) {
      setQualityProbing(true);
      try {
        const probeUrl = currentEpisodes[m3u8Indices[0]].url;
        const data = await tauriInvoke<{ is_m3u8: boolean; variants: Array<{ bandwidth: number; resolution: string | null; label: string; url: string }> }>('probe_download', { url: probeUrl });
        if (data.is_m3u8 && data.variants.length > 1) {
          // Show quality picker
          setQualityVariants(data.variants);
          setPendingDownloadIndices(m3u8Indices);
          setQualityPickerOpen(true);
          setQualityProbing(false);
          return;
        }
      } catch (err) {
        console.error('Probe failed:', err);
      }
      setQualityProbing(false);
      // No variants found or probe failed — download with auto quality
      await startDownloadsWithQuality("auto", m3u8Indices);
    }
  };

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
      (h) => h.sourceId === sourceId && h.videoId === videoId,
    );

    if (historyItem) {
      // Find matching source by name, fallback to 0
      let sourceIdx = detail.play_sources.findIndex(
        (s) => s.name === historyItem.episodeName,
      );
      if (sourceIdx < 0) sourceIdx = 0;

      const epIdx = historyItem.episodeIndex ?? 0;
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
    <main className="mx-auto max-w-6xl px-4 md:px-6 py-5 md:py-8">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="mb-4 md:mb-5 inline-flex items-center gap-2 rounded-xl bg-surface-2/40 border border-white/[0.03] px-3 py-2 text-sm font-medium text-gray-400 hover:text-white hover:border-white/10 hover:bg-surface-2/70 transition-all duration-300 cursor-pointer shadow-sm transform active:scale-95 touch-target"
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
      <div className="flex flex-col tablet:flex-row gap-5 tablet:gap-7">
        {/* Left column: video + info */}
        <div className="flex-1 min-w-0 tablet:w-2/3">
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
          <div className="mt-4 md:mt-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h1 className="text-fluid-2xl md:text-3xl font-extrabold tracking-tight text-white leading-tight">{detail.title}</h1>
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
              <div className="mt-5 md:mt-6 rounded-2xl border border-white/[0.02] bg-surface-2/15 p-4 md:p-5 backdrop-blur-sm shadow-md">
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

            {/* Download Panel (Only visible when unlocked) */}
            {isDownloadUnlocked && currentEpisodes.length > 0 && (
              <div className="mt-6 rounded-2xl border border-white/[0.03] bg-surface-2/15 p-5 backdrop-blur-sm shadow-md space-y-4 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.04] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                      📥 下载
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      当前视频源：<span className="text-brand-300 font-semibold">{detail.play_sources[activeSourceIndex].name}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleSelectAll}
                      className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 border border-white/5 text-xs font-bold transition-all duration-200 transform active:scale-95 cursor-pointer"
                    >
                      {selectedEpisodes.length === currentEpisodes.length ? 'Deselect All' : 'Select All'}
                    </button>
                    <button
                      onClick={handleDirectDownload}
                      disabled={selectedEpisodes.length === 0 || qualityProbing}
                      className="px-3 py-1.5 rounded-xl bg-brand-500 hover:bg-brand-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-md shadow-brand-500/10 transition-all duration-200 transform active:scale-95 cursor-pointer touch-target"
                    >
                      Download ({selectedEpisodes.length})
                    </button>
                  </div>
                </div>

                {/* Episodes grid with checkboxes */}
                <div className="max-h-[220px] overflow-y-auto pr-1 scrollbar-thin grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {currentEpisodes.map((ep, idx) => {
                    const isSelected = selectedEpisodes.includes(idx);
                    const isM3u8 = ep.url.includes('.m3u8');
                    
                    return (
                      <button
                        key={idx}
                        onClick={() => handleToggleEpisode(idx)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all duration-300 cursor-pointer text-xs select-none",
                          isSelected
                            ? "border-brand-500/45 bg-brand-500/5 text-white shadow-sm"
                            : "border-white/[0.03] bg-surface-2/20 text-gray-400 hover:border-white/10 hover:bg-surface-2/40 hover:text-gray-200"
                        )}
                      >
                        <div className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all duration-200",
                          isSelected
                            ? "border-brand-500 bg-brand-500 text-white"
                            : "border-white/20 bg-black/20"
                        )}>
                          {isSelected && (
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                              <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{ep.name}</p>
                          <p className="text-[10px] text-gray-500 font-mono truncate mt-0.5">
                            {isM3u8 ? 'HLS (m3u8)' : 'Direct (mp4)'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right column: episode list */}
        <div className="tablet:w-1/3 tablet:max-h-[calc(100vh-8rem)] tablet:overflow-y-auto pr-1">
          <EpisodeList
            playSources={detail.play_sources ?? []}
            activeSourceIndex={activeSourceIndex}
            activeEpisodeIndex={activeEpisodeIndex}
            onSourceChange={handleSourceChange}
            onEpisodeChange={handleEpisodeChange}
          />
        </div>
      </div>

      {/* Quality Picker Modal */}
      {qualityPickerOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/[0.04] bg-surface-1/90 p-6 shadow-2xl backdrop-blur-xl animate-zoom-in space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.04] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                🎬 选择画质 (Select Quality)
              </h3>
              <button
                onClick={() => { setQualityPickerOpen(false); setPendingDownloadIndices([]); }}
                className="rounded-lg p-2 text-gray-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer touch-target"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="text-xs text-gray-400">
              检测到 <span className="text-brand-300 font-semibold">{pendingDownloadIndices.length}</span> 个 HLS 流媒体资源，请选择下载画质：
            </p>

            <div className="space-y-2">
              {qualityVariants.map((v, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setQualityPickerOpen(false);
                    startDownloadsWithQuality(idx === 0 ? "auto" : v.label, pendingDownloadIndices);
                    setPendingDownloadIndices([]);
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-white/[0.04] bg-surface-2/20 p-3.5 text-left hover:border-brand-500/40 hover:bg-brand-500/5 transition-all duration-200 cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-400 group-hover:bg-brand-500/20 transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">{v.label}</p>
                      {v.resolution && (
                        <p className="text-[10px] text-gray-500 font-mono">{v.resolution}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-gray-300">{(v.bandwidth / 1000).toFixed(0)} kbps</p>
                    {idx === 0 && (
                      <span className="text-[10px] font-bold text-brand-400 uppercase">推荐</span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-white/[0.04]">
              <button
                onClick={() => {
                  setQualityPickerOpen(false);
                  startDownloadsWithQuality("auto", pendingDownloadIndices);
                  setPendingDownloadIndices([]);
                }}
                className="w-full rounded-xl bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-semibold text-gray-400 hover:text-gray-200 transition-all cursor-pointer"
              >
                自动选择最高画质 (Auto - Highest)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Probing indicator */}
      {qualityProbing && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="flex items-center gap-3 rounded-2xl border border-white/[0.04] bg-surface-1/90 px-6 py-4 shadow-2xl backdrop-blur-xl">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
            <span className="text-sm text-gray-300 font-medium">正在检测可用画质...</span>
          </div>
        </div>
      )}

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirmState.open}
        title="下载任务已添加"
        message={confirmState.message}
        confirmLabel="去下载管理"
        cancelLabel="留在当前页"
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false, message: '', onConfirm: () => {} })}
      />

      {/* Alert dialog */}
      <AlertDialog
        open={alertState.open}
        title="提示"
        message={alertState.message}
        onClose={() => setAlertState({ open: false, message: '' })}
      />
    </main>
  );
}
