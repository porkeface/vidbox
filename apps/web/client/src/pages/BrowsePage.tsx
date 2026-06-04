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
    <main className="mx-auto max-w-7xl px-4 py-6 space-y-5">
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
