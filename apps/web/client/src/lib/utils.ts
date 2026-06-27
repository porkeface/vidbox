import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Proxy an external image URL through the backend to avoid CORS issues.
 * Returns a /api/image-proxy?url=<encoded> URL.
 */
export function proxyImageUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  // Already a local/proxy URL
  if (url.startsWith('/') || url.startsWith('data:')) return url;
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}
