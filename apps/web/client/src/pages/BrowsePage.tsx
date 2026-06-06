import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSources } from '../hooks/useSources';
import { useCategories, useVideoList, useSearchVideos } from '../hooks/useVideos';
import { useSourceStore } from '../stores/source';
import { SourceSelector } from '../components/source/SourceSelector';
import { SearchBar } from '../components/video/SearchBar';
import { CategoryTabs } from '../components/video/CategoryTabs';
import { VideoGrid } from '../components/video/VideoGrid';
import { Spinner } from '../components/ui/Spinner';
import type { VideoItem } from '../api/videos';

export function BrowsePage() {
  const navigate = useNavigate();
  const { data: sources } = useSources();
  const activeSourceId = useSourceStore((s) => s.activeSourceId);
  const setActiveSourceId = useSourceStore((s) => s.setActiveSourceId);

  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const isSearching = searchQuery.length > 0;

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

  // Fetch search results
  const {
    data: searchData,
    fetchNextPage: fetchNextSearchPage,
    hasNextPage: hasNextSearchPage,
    isFetchingNextPage: isFetchingNextSearchPage,
    isLoading: isLoadingSearch,
  } = useSearchVideos(activeSourceId, searchQuery);

  // Flatten paginated results
  const videos = useMemo(() => {
    if (isSearching) {
      return searchData?.pages.flatMap((p) => p.items) ?? [];
    }
    return videoListData?.pages.flatMap((p) => p.items) ?? [];
  }, [isSearching, searchData, videoListData]);

  const isLoading = isSearching ? isLoadingSearch : isLoadingVideos;
  const hasNextPage = isSearching ? hasNextSearchPage : hasNextVideoPage;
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

      {/* Source selector */}
      <section>
        <SourceSelector />
      </section>

      {/* Search bar */}
      <section>
        <SearchBar onSearch={handleSearch} />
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

      {/* Video grid */}
      <section>
        <VideoGrid
          videos={videos}
          onVideoClick={handleVideoClick}
          loading={isLoading}
          emptyMessage={
            isSearching
              ? `No results for "${searchQuery}".`
              : 'No videos available for this source.'
          }
        />
      </section>

      {/* Load more */}
      {hasNextPage && (
        <div className="flex justify-center py-4">
          <button
            onClick={handleLoadMore}
            disabled={isFetchingNextPage}
            className="rounded-lg border border-gray-700 bg-surface-2 px-6 py-2 text-sm font-medium text-gray-300 transition-colors hover:border-brand-500/50 hover:text-brand-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isFetchingNextPage ? (
              <span className="flex items-center gap-2">
                <Spinner className="h-4 w-4" />
                Loading...
              </span>
            ) : (
              'Load More'
            )}
          </button>
        </div>
      )}
    </main>
  );
}
