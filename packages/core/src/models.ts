export enum SourceType {
  MacCMS = 'maccms',
  Emby = 'emby',
  Jellyfin = 'jellyfin',
  Alist = 'alist',
  WebDAV = 'webdav',
  SMB = 'smb',
  Local = 'local',
}

export interface MacCMSConfig {
  type: SourceType.MacCMS;
  baseUrl: string;
  userAgent?: string;
}

export interface EmbyConfig {
  type: SourceType.Emby | SourceType.Jellyfin;
  serverUrl: string;
  apiKey: string;
  userId: string;
}

export interface AlistConfig {
  type: SourceType.Alist;
  serverUrl: string;
  token: string;
  rootPath: string;
}

export interface WebDAVConfig {
  type: SourceType.WebDAV;
  url: string;
  username?: string;
  password?: string;
}

export interface SMBConfig {
  type: SourceType.SMB;
  host: string;
  share: string;
  username?: string;
  password?: string;
  path: string;
}

export interface LocalConfig {
  type: SourceType.Local;
  rootPath: string;
}

export type SourceConfig =
  | MacCMSConfig
  | EmbyConfig
  | AlistConfig
  | WebDAVConfig
  | SMBConfig
  | LocalConfig;

export interface SourceMeta {
  id: string;
  name: string;
  type: SourceType;
  enabled: boolean;
  config: SourceConfig;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface VideoItem {
  id: string;
  sourceId: string;
  title: string;
  coverUrl?: string;
  year?: number;
  type?: string;
  area?: string;
  director?: string;
  actors?: string[];
  description?: string;
  rating?: number;
  status?: string;
  tags?: string[];
  updatedAt?: number;
}

export interface PlaySource {
  name: string;
  episodes: Episode[];
}

export interface Episode {
  name: string;
  url: string;
}

export interface VideoDetail extends VideoItem {
  playSources: PlaySource[];
}
