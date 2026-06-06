import { tauriInvoke } from './client';

export interface Category {
  id: string;
  name: string;
}

export interface VideoItem {
  id: string;
  source_id: string;
  title: string;
  cover_url?: string;
  year?: number;
  video_type?: string;
  area?: string;
  director?: string;
  actors?: string[];
  description?: string;
  rating?: number;
  status?: string;
  tags?: string[];
  updated_at?: number;
}

export interface Episode {
  name: string;
  url: string;
}

export interface PlaySource {
  name: string;
  episodes: Episode[];
}

export interface VideoDetail extends VideoItem {
  play_sources: PlaySource[];
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  has_more: boolean;
}

export async function getCategories(sourceId: string): Promise<Category[]> {
  return tauriInvoke<Category[]>('get_video_categories', { source_id: sourceId });
}

export async function getVideoList(
  sourceId: string,
  catId?: string,
  page?: number,
): Promise<PaginatedResult<VideoItem>> {
  return tauriInvoke<PaginatedResult<VideoItem>>('get_video_list', {
    source_id: sourceId,
    cat: catId,
    page,
  });
}

export async function searchVideos(
  sourceId: string,
  q: string,
  page?: number,
): Promise<PaginatedResult<VideoItem>> {
  return tauriInvoke<PaginatedResult<VideoItem>>('search_videos', {
    source_id: sourceId,
    q,
    page,
  });
}

export async function getVideoDetail(
  sourceId: string,
  videoId: string,
): Promise<VideoDetail> {
  return tauriInvoke<VideoDetail>('get_video_detail', {
    source_id: sourceId,
    video_id: videoId,
  });
}
