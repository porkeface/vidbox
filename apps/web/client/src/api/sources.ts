import { tauriInvoke } from './client';

export interface SourceResponse {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

export interface MacCMSConfig {
  type: 'maccms';
  base_url: string;
  user_agent?: string;
}

export interface EmbyConfig {
  type: 'emby';
  server_url: string;
  api_key: string;
  user_id: string;
}

export interface JellyfinConfig {
  type: 'jellyfin';
  server_url: string;
  api_key: string;
  user_id: string;
}

export interface AlistConfig {
  type: 'alist';
  server_url: string;
  token: string;
  root_path: string;
}

export interface WebDAVConfig {
  type: 'webdav';
  url: string;
  username?: string;
  password?: string;
}

export interface SMBConfig {
  type: 'smb';
  host: string;
  share: string;
  username?: string;
  password?: string;
  path: string;
}

export interface LocalConfig {
  type: 'local';
  root_path: string;
}

export type SourceConfig =
  | MacCMSConfig
  | EmbyConfig
  | JellyfinConfig
  | AlistConfig
  | WebDAVConfig
  | SMBConfig
  | LocalConfig;

export async function listSources(): Promise<SourceResponse[]> {
  return tauriInvoke<SourceResponse[]>('list_sources');
}

export async function createSource(
  name: string,
  config: SourceConfig,
): Promise<SourceResponse> {
  return tauriInvoke<SourceResponse>('create_source', { name, config });
}

export async function getSource(id: string): Promise<SourceResponse> {
  return tauriInvoke<SourceResponse>('get_source', { id });
}

export async function updateSource(
  id: string,
  data: { name?: string; config?: SourceConfig; enabled?: boolean },
): Promise<SourceResponse> {
  return tauriInvoke<SourceResponse>('update_source', { id, ...data });
}

export async function deleteSource(id: string): Promise<void> {
  return tauriInvoke<void>('delete_source', { id });
}
