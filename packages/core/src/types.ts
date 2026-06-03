export interface Category {
  id: string;
  name: string;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export interface WatchHistory {
  id: string;
  sourceId: string;
  videoId: string;
  title: string;
  coverUrl?: string;
  episodeName?: string;
  episodeIndex?: number;
  playPosition: number;
  duration?: number;
  watchedAt: number;
}

export interface Favorite {
  id: string;
  sourceId: string;
  videoId: string;
  title: string;
  coverUrl?: string;
  videoType?: string;
  addedAt: number;
}
