import { invoke, isTauri } from '@tauri-apps/api/core';

/**
 * Call a Tauri command. Falls back to fetch for web dev mode.
 */
export async function tauriInvoke<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  // Check if running in Tauri
  if (isTauri()) {
    return invoke<T>(command, args);
  }
  // Fallback: web dev mode uses the old API proxy
  // This mapping is only for development - production always uses Tauri
  throw new Error(
    'Not running in Tauri. Use the web dev server with the Rust backend.',
  );
}
