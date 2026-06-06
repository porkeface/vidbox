import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSources } from '../hooks/useSources';
import { useCategories, useVideoList, useSearchVideos } from '../hooks/useVideos';
import { useSourceStore } from '../stores/source';
import { SourceSelector } from '../components/source/SourceSelector';
import { SearchBar } from '../components/video/SearchBar';
import { CategoryTabs } from '../components/video/CategoryTabs';
import { VideoGrid } from '../components/video/VideoGrid';
import { Spinner } from '../components/ui/Spinner';
import { searchVideos, type VideoItem } from '../api/videos';
import { useQueries } from '@tanstack/react-query';
import { cn } from '../lib/utils';

export function BrowsePage() {
  const navigate = useNavigate();
  const { data: sources } = useSources();
  const activeSourceId = useSourceStore((s) => s.activeSourceId);
  const setActiveSourceId = useSourceStore((s) => s.setActiveSourceId);

  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const isSearching = searchQuery.length > 0;

  const [isGlobalSearch, setIsGlobalSearch] = useState(true);
  const [deduplicate, setDeduplicate] = useState(true);

  // Auto-select first source if none selected
  useEffect(() => {
    if (!activeSourceId && sources && sources.length > 0) {
      setActiveSourceId(sources[0].id);
    }
  }, [activeSourceId, sources, setActiveSourceId]);

  // Reset category when source changes
  useEffect(() => {
    setActiveCategoryId(null);
    setSearchQuery('');
  }, [activeSourceId]);

  // Fetch categories
  const { data: categories = [] } = useCategories(activeSourceId);

  // Fetch videos by category
  const {
    data: videoListData,
    fetchNextPage: fetchNextVideoPage,
    hasNextPage: hasNextVideoPage,
    isFetchingNextPage: isFetchingNextVideoPage,
    isLoading: isLoadingVideos,
  } = useVideoList(activeSourceId, activeCategoryId ?? undefined);

  // Fetch search results (only for single-source search)
  const {
    data: searchData,
    fetchNextPage: fetchNextSearchPage,
    hasNextPage: hasNextSearchPage,
    isFetchingNextPage: isFetchingNextSearchPage,
    isLoading: isLoadingSearch,
  } = useSearchVideos(isGlobalSearch ? null : activeSourceId, searchQuery);

  // Filter active/enabled sources
  const enabledSources = useMemo(() => {
    return sources?.filter((s) => s.enabled) ?? [];
  }, [sources]);

  // Execute parallel queries for global search
  const globalSearchQueries = useQueries({
    queries: enabledSources.map((source) => ({
      queryKey: ['globalSearch', source.id, searchQuery],
      queryFn: () => searchVideos(source.id, searchQuery, 1),
      enabled: isSearching && isGlobalSearch && !!source.id,
      staleTime: 5 * 60 * 1000,
    })),
  });

  const isGlobalSearchLoading = useMemo(() => {
    if (!isSearching || !isGlobalSearch) return false;
    return globalSearchQueries.some((q) => q.isLoading);
  }, [isSearching, isGlobalSearch, globalSearchQueries]);

  const hasAnyGlobalResults = useMemo(() => {
    if (!isSearching || !isGlobalSearch) return false;
    return globalSearchQueries.some((q) => (q.data?.items.length ?? 0) > 0);
  }, [isSearching, isGlobalSearch, globalSearchQueries]);

  // Process and optionally deduplicate global search results
  const renderedVideos = useMemo(() => {
    const seen = new Set<string>();
    return enabledSources.map((source, index) => {
      const queryResult = globalSearchQueries[index];
      const items = queryResult?.data?.items ?? [];
      
      const filteredItems = deduplicate
        ? items.filter((video) => {
            const normalizedTitle = video.title.trim().toLowerCase();
            if (seen.has(normalizedTitle)) {
              return false;
            }
            seen.add(normalizedTitle);
            return true;
          })
        : items;

      return {
        source,
        queryResult,
        videos: filteredItems,
      };
    });
  }, [globalSearchQueries, enabledSources, deduplicate]);

  // Flatten paginated results (for single source search or list)
  const videos = useMemo(() => {
    if (isSearching) {
      return searchData?.pages.flatMap((p) => p.items) ?? [];
    }
    return videoListData?.pages.flatMap((p) => p.items) ?? [];
  }, [isSearching, searchData, videoListData]);

  const isLoading = isSearching ? isLoadingSearch : isLoadingVideos;
  const hasNextPage = isSearching
    ? isGlobalSearch
      ? false // No pagination for parallel global search
      : hasNextSearchPage
    : hasNextVideoPage;
  const isFetchingNextPage = isSearching
    ? isFetchingNextSearchPage
    : isFetchingNextVideoPage;

  const handleLoadMore = useCallback(() => {
    if (isSearching) {
      fetchNextSearchPage();
    } else {
      fetchNextVideoPage();
    }
  }, [isSearching, fetchNextSearchPage, fetchNextVideoPage]);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          handleLoadMore();
        }
      },
      { rootMargin: '250px' }
    );

    const currentSentinel = sentinelRef.current;
    if (currentSentinel) {
      observer.observe(currentSentinel);
    }

    return () => {
      if (currentSentinel) {
        observer.unobserve(currentSentinel);
      }
    };
  }, [hasNextPage, isFetchingNextPage, handleLoadMore]);

  const handleVideoClick = useCallback(
    (video: VideoItem) => {
      // Use the active source UUID, not the adapter's source_id
      navigate(`/watch/${activeSourceId}/${video.id}`);
    },
    [navigate, activeSourceId],
  );

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-6 py-8 space-y-7">
      {/* Hero Banner - hidden during search */}
      {!isSearching && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-tr from-brand-950/40 via-purple-950/20 to-surface-1 border border-white/[0.03] p-8 md:p-12 shadow-2xl shadow-brand-500/5">
          <div className="absolute right-0 top-0 -mr-20 -mt-20 h-80 w-80 rounded-full bg-brand-500/10 blur-3xl animate-pulse-glow" />
          <div className="absolute left-1/3 bottom-0 -mb-20 h-60 w-60 rounded-full bg-purple-500/10 blur-3xl" />
          <div className="relative z-10 max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-300 border border-brand-500/20">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 text-brand-400">
                <path fillRule="evenodd" d="M12.969 8.97a.75.75 0 0 1 1.06 0l3 3a.75.75 0 0 1 0 1.06l-3 3a.75.75 0 1 1-1.06-1.06l1.72-1.72H9a3.75 3.75 0 0 0-3.75 3.75a.75.75 0 0 1-1.5 0A5.25 5.25 0 0 1 9 8.25h5.69l-1.72-1.72a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
              </svg>
              <span>Unified Media Hub</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white">
              Discover <span className="bg-gradient-to-r from-brand-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">Endless</span> Videos
            </h1>
            <p className="text-sm md:text-base text-gray-400 max-w-lg leading-relaxed">
              Browse, search, and stream from multiple MacCMS, Emby, and cloud sources in one sleek, unified cinema interface.
            </p>
          </div>
        </section>
      )}

      {/* Source selector - hidden during global search results */}
      {!(isSearching && isGlobalSearch) && (
        <section>
          <SourceSelector />
        </section>
      )}

      {/* Search bar & Global Search Settings */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex-1 w-full">
            <SearchBar 
              onSearch={handleSearch} 
              placeholder={isGlobalSearch ? "Search across all active video sources..." : "Search current video source..."} 
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Global Search Switch */}
            <div className="flex items-center gap-2.5 bg-surface-2/40 border border-white/[0.04] px-4 py-2.5 rounded-2xl backdrop-blur-sm shadow-sm">
              <span className="text-xs font-semibold text-gray-300">全局搜索</span>
              <button
                type="button"
                onClick={() => setIsGlobalSearch(!isGlobalSearch)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-500/20",
                  isGlobalSearch ? "bg-brand-500" : "bg-gray-700"
                )}
                role="switch"
                aria-checked={isGlobalSearch}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                    isGlobalSearch ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>

            {/* Deduplicate Switch (only visible when global search is on) */}
            {isGlobalSearch && (
              <div className="flex items-center gap-2.5 bg-surface-2/40 border border-white/[0.04] px-4 py-2.5 rounded-2xl backdrop-blur-sm shadow-sm animate-fade-in">
                <span className="text-xs font-semibold text-gray-300">去重合并</span>
                <button
                  type="button"
                  onClick={() => setDeduplicate(!deduplicate)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-500/20",
                    deduplicate ? "bg-brand-500" : "bg-gray-700"
                  )}
                  role="switch"
                  aria-checked={deduplicate}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                      deduplicate ? "translate-x-5" : "translate-x-0"
                    )}
                  />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Category tabs - hidden during search */}
      {!isSearching && (
        <section>
          <CategoryTabs
            categories={categories}
            activeId={activeCategoryId}
            onChange={setActiveCategoryId}
          />
        </section>
      )}

      {/* Video grid / Search results */}
      <section>
        {isSearching && isGlobalSearch ? (
          <div className="space-y-8">
            {isGlobalSearchLoading && !hasAnyGlobalResults ? (
              <div className="flex flex-col items-center justify-center py-24 bg-surface-2/10 rounded-3xl border border-white/[0.02]">
                <Spinner className="h-8 w-8 text-brand-500" />
                <span className="mt-3 text-sm text-gray-500 animate-pulse">Searching all active video sources...</span>
              </div>
            ) : !hasAnyGlobalResults && globalSearchQueries.every((q) => !q.isLoading) ? (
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
                  </svg>
                </div>
                <p className="text-sm font-semibold text-gray-300 text-glow">No results found.</p>
                <p className="text-xs text-gray-500 text-center max-w-[320px]">
                  No videos matched "{searchQuery}" across any of your active video sources. Try checking spelling or search keywords.
                </p>
              </div>
            ) : (
              <div className="space-y-8">
                {renderedVideos.map(({ source, queryResult, videos: sourceVideos }) => {
                  const isLoadingSource = queryResult?.isLoading;
                  const isErrorSource = queryResult?.isError;

                  // Hide source section if not loading, has no results, and no error
                  if (!isLoadingSource && sourceVideos.length === 0 && !isErrorSource) {
                    return null;
                  }

                  return (
                    <div key={source.id} className="space-y-4 bg-surface-2/10 p-5 rounded-2xl border border-white/[0.02] backdrop-blur-sm">
                      <div className="flex items-center justify-between border-b border-white/[0.04] pb-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="relative flex h-2 w-2">
                            {isLoadingSource ? (
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
                            ) : null}
                            <span className={cn(
                              "relative inline-flex rounded-full h-2 w-2",
                              isLoadingSource ? "bg-brand-500" : "bg-emerald-500"
                            )}></span>
                          </span>
                          <h2 className="text-base font-bold text-white tracking-wide">
                            {source.name}
                          </h2>
                          <span className="rounded-md bg-white/[0.03] border border-white/[0.05] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-gray-400">
                            {source.type}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-gray-400">
                          {isLoadingSource ? (
                            <span className="flex items-center gap-1.5 text-brand-400">
                              <Spinner className="h-3.5 w-3.5" />
                              Searching...
                            </span>
                          ) : isErrorSource ? (
                            <span className="text-rose-400">Query failed</span>
                          ) : (
                            `${sourceVideos.length} matches`
                          )}
                        </span>
                      </div>
                      
                      {isLoadingSource && sourceVideos.length === 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                          {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="aspect-[3/4] rounded-xl bg-surface-2/20 animate-pulse border border-white/[0.01]" />
                          ))}
                        </div>
                      ) : isErrorSource ? (
                        <div className="text-xs text-gray-500 py-2">
                          An error occurred while fetching results from this video source.
                        </div>
                      ) : (
                        <VideoGrid
                          videos={sourceVideos}
                          onVideoClick={(video) => navigate(`/watch/${source.id}/${video.id}`)}
                          loading={false}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <VideoGrid
            videos={videos}
            onVideoClick={handleVideoClick}
            loading={isLoading}
            emptyMessage={
              isSearching
                ? `No results for "${searchQuery}".`
                : 'No videos available for this source.'
            }
            hasNextPage={hasNextPage}
          />
        )}
      </section>

      {/* Sentinel for infinite scroll */}
      {hasNextPage && (
        <div ref={sentinelRef} className="flex justify-center py-8">
          <div className="flex items-center gap-2 text-sm text-gray-400 bg-surface-2/40 border border-white/[0.03] px-4 py-2.5 rounded-2xl backdrop-blur-sm shadow-sm animate-pulse">
            <Spinner className="h-4 w-4 text-brand-500 animate-spin" />
            <span>Loading more videos...</span>
          </div>
        </div>
      )}
    </main>
  );
}
