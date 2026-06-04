import Hls from 'hls.js';
import { useEffect, useRef, useState, useCallback } from 'react';

interface VideoPlayerProps {
  src: string;
  poster?: string;
  autoPlay?: boolean;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
}

type PlayerState = 'idle' | 'loading' | 'playing' | 'error';

export function VideoPlayer({
  src,
  poster,
  autoPlay = true,
  onTimeUpdate,
  onEnded,
}: VideoPlayerProps) {
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onEndedRef = useRef(onEnded);

  // Keep callback refs updated to avoid re-binding event listeners on every render
  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
  }, [onTimeUpdate]);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [state, setState] = useState<PlayerState>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const cleanup = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.removeAttribute('src');
      video.load();
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) {
      setState('idle');
      return;
    }

    cleanup();
    setState('loading');
    setErrorMsg('');

    const isHls = src.toLowerCase().includes('.m3u8')
      || src.includes('/share/')
      || src.includes('/play/')
      || (!src.toLowerCase().includes('.mp4') && !src.toLowerCase().includes('.mkv') && !src.toLowerCase().includes('.webm'));

    // Route all remote streams through the proxy to bypass CORS/referer blocks and handle seeking
    const proxiedSrc = src.startsWith('http://') || src.startsWith('https://')
      ? `/api/proxy?url=${encodeURIComponent(src)}`
      : src;

    const handlePlaying = () => setState('playing');
    const handleError = () => {
      setState('error');
      setErrorMsg('Failed to load video. The source may be unavailable.');
    };
    const handleTimeUpdate = () => {
      onTimeUpdateRef.current?.(video.currentTime, video.duration);
    };
    const handleEnded = () => onEndedRef.current?.();

    video.addEventListener('playing', handlePlaying);
    video.addEventListener('error', handleError);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        // Increase max retries for network errors
        manifestLoadingRetryDelay: 1000,
        levelLoadingRetryDelay: 1000,
        fragLoadingRetryDelay: 1000,
      });
      hlsRef.current = hls;

      hls.loadSource(proxiedSrc);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoPlay) video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            // Network error — retry loading after a short delay
            console.warn('[HLS] Fatal network error, retrying...', data.details);
            setTimeout(() => hls.startLoad(), 1000);
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            // Media error — try to recover
            console.warn('[HLS] Fatal media error, recovering...', data.details);
            hls.recoverMediaError();
          } else {
            // Unrecoverable error
            setState('error');
            setErrorMsg(`Playback error: ${data.details}`);
          }
        }
      });
    } else if (isHls && video.canPlayType('application/vnd.apple.mpegurl')) {
      // Native HLS support (Safari)
      video.src = proxiedSrc;
      if (autoPlay) video.play().catch(() => {});
    } else {
      // Direct MP4 or other format
      video.src = proxiedSrc;
      if (autoPlay) video.play().catch(() => {});
    }

    return () => {
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('error', handleError);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      cleanup();
    };
  }, [src, autoPlay, cleanup]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
      <video
        ref={videoRef}
        className="h-full w-full"
        poster={poster}
        controls
        playsInline
        crossOrigin="anonymous"
      />

      {state === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        </div>
      )}

      {state === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-red-400"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
          </svg>
          <p className="text-sm text-gray-300">{errorMsg}</p>
          <button
            onClick={() => {
              const video = videoRef.current;
              if (video) {
                setState('loading');
                video.load();
                video.play().catch(() => {});
              }
            }}
            className="mt-2 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-500 transition-colors"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
