import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import {
  getCategories,
  getVideoList,
  searchVideos,
  getVideoDetail,
} from '../api/videos';

export function useCategories(sourceId: string | null) {
  return useQuery({
    queryKey: ['categories', sourceId],
    queryFn: () => getCategories(sourceId!),
    enabled: !!sourceId,
  });
}

export function useVideoList(sourceId: string | null, catId?: string) {
  return useInfiniteQuery({
    queryKey: ['videos', sourceId, catId],
    queryFn: ({ pageParam = 1 }) => getVideoList(sourceId!, catId, pageParam),
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.page + 1 : undefined,
    initialPageParam: 1,
    enabled: !!sourceId,
  });
}

export function useSearchVideos(sourceId: string | null, query: string) {
  return useInfiniteQuery({
    queryKey: ['search', sourceId, query],
    queryFn: ({ pageParam = 1 }) =>
      searchVideos(sourceId!, query, pageParam),
    getNextPageParam: (lastPage) =>
      lastPage.has_more ? lastPage.page + 1 : undefined,
    initialPageParam: 1,
    enabled: !!sourceId && query.length > 0,
  });
}

export function useVideoDetail(
  sourceId: string | null,
  videoId: string | null,
) {
  return useQuery({
    queryKey: ['videoDetail', sourceId, videoId],
    queryFn: () => getVideoDetail(sourceId!, videoId!),
    enabled: !!sourceId && !!videoId,
  });
}
