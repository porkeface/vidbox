import { apiFetch } from './client';

export interface FavoriteItem {
  id: string;
  source_id: string;
  video_id: string;
  title: string;
  cover_url?: string;
  video_type?: string;
  added_at: number;
}

export interface HistoryItem {
  id: string;
  source_id: string;
  video_id: string;
  title: string;
  cover_url?: string;
  episode_name?: string;
  episode_index?: number;
  play_position: number;
  duration?: number;
  watched_at: number;
}

export async function listFavorites(): Promise<FavoriteItem[]> {
  return apiFetch('/favorites');
}

export async function addFavorite(data: {
  source_id: string;
  video_id: string;
  title: string;
  cover_url?: string;
  video_type?: string;
}): Promise<FavoriteItem> {
  return apiFetch('/favorites', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function removeFavorite(id: string): Promise<void> {
  await apiFetch(`/favorites/${id}`, { method: 'DELETE' });
}

export async function listHistory(): Promise<HistoryItem[]> {
  return apiFetch('/history');
}

export async function upsertHistory(data: {
  source_id: string;
  video_id: string;
  title: string;
  cover_url?: string;
  episode_name?: string;
  episode_index?: number;
  play_position: number;
  duration?: number;
}): Promise<HistoryItem> {
  return apiFetch('/history', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteHistory(id: string): Promise<void> {
  await apiFetch(`/history/${id}`, { method: 'DELETE' });
}

export async function clearHistory(): Promise<void> {
  await apiFetch('/history', { method: 'DELETE' });
}
