import { tauriInvoke } from './client';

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
  return tauriInvoke<FavoriteItem[]>('list_favorites');
}

export async function addFavorite(data: {
  source_id: string;
  video_id: string;
  title: string;
  cover_url?: string;
  video_type?: string;
}): Promise<FavoriteItem> {
  return tauriInvoke<FavoriteItem>('add_favorite', {
    sourceId: data.source_id,
    videoId: data.video_id,
    title: data.title,
    coverUrl: data.cover_url,
    videoType: data.video_type,
  });
}

export async function removeFavorite(id: string): Promise<void> {
  return tauriInvoke<void>('remove_favorite', { id });
}

export async function listHistory(): Promise<HistoryItem[]> {
  return tauriInvoke<HistoryItem[]>('list_history');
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
  return tauriInvoke<HistoryItem>('upsert_history', {
    req: {
      sourceId: data.source_id,
      videoId: data.video_id,
      title: data.title,
      coverUrl: data.cover_url,
      episodeName: data.episode_name,
      episodeIndex: data.episode_index,
      playPosition: data.play_position,
      duration: data.duration,
    },
  });
}

export async function deleteHistory(id: string): Promise<void> {
  return tauriInvoke<void>('delete_history', { id });
}

export async function clearHistory(): Promise<void> {
  return tauriInvoke<void>('clear_history');
}
