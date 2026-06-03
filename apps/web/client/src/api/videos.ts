import { apiFetch } from './client';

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
  return apiFetch(`/videos/${sourceId}/categories`);
}

export async function getVideoList(
  sourceId: string,
  catId?: string,
  page?: number,
): Promise<PaginatedResult<VideoItem>> {
  const params = new URLSearchParams();
  if (catId) params.set('cat', catId);
  if (page) params.set('page', String(page));
  const qs = params.toString();
  return apiFetch(`/videos/${sourceId}/list${qs ? '?' + qs : ''}`);
}

export async function searchVideos(
  sourceId: string,
  q: string,
  page?: number,
): Promise<PaginatedResult<VideoItem>> {
  const params = new URLSearchParams({ q });
  if (page) params.set('page', String(page));
  return apiFetch(`/videos/${sourceId}/search?${params.toString()}`);
}

export async function getVideoDetail(
  sourceId: string,
  videoId: string,
): Promise<VideoDetail> {
  return apiFetch(`/videos/${sourceId}/detail/${videoId}`);
}
