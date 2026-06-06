import Hls from 'hls.js';
import { useEffect, useRef, useState, useCallback } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';

interface VideoPlayerProps {
  src: string;
  poster?: string;
  autoPlay?: boolean;
  /** If true, omit crossOrigin attribute (for local file playback) */
  localFile?: boolean;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
}

type PlayerState = 'idle' | 'loading' | 'playing' | 'error';

export function VideoPlayer({
  src,
  poster,
  autoPlay = true,
  localFile = false,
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
  
  // Custom play/pause animation overlay state
  const [overlayState, setOverlayState] = useState<'play' | 'pause' | null>(null);
  const overlayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerOverlay = useCallback((type: 'play' | 'pause') => {
    if (overlayTimeoutRef.current) clearTimeout(overlayTimeoutRef.current);
    setOverlayState(type);
    overlayTimeoutRef.current = setTimeout(() => {
      setOverlayState(null);
    }, 500);
  }, []);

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

  // Keyboard controls listener
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      switch (e.key) {
        case ' ':
          e.preventDefault();
          if (video.paused) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
          break;
        case 'ArrowLeft':
          e.preventDefault();
          video.currentTime = Math.max(0, video.currentTime - 10);
          break;
        case 'ArrowRight':
          e.preventDefault();
          video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          video.volume = Math.min(1, video.volume + 0.1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          video.volume = Math.max(0, video.volume - 0.1);
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          } else {
            video.requestFullscreen().catch(() => {});
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) {
      setState('idle');
      return;
    }

    cleanup();
    setState('loading');
    setErrorMsg('');

    console.log('[VideoPlayer] Loading src:', src);
    const isHls = src.toLowerCase().includes('.m3u8')
      || src.includes('/share/')
      || src.includes('/play/')
      || (!src.toLowerCase().includes('.mp4') && !src.toLowerCase().includes('.mkv') && !src.toLowerCase().includes('.webm') && !src.toLowerCase().includes('.ts'));

    const isRemote = src.startsWith('http://') || src.startsWith('https://');
    const tauriMode = isTauri();

    const handlePlaying = () => setState('playing');
    const handleError = () => {
      const err = video.error;
      console.error('[VideoPlayer] Video error:', err?.code, err?.message, 'src:', video.src);
      setState('error');
      setErrorMsg('Failed to load video. The source may be unavailable.');
    };
    const handleTimeUpdate = () => {
      onTimeUpdateRef.current?.(video.currentTime, video.duration);
    };
    const handleEnded = () => onEndedRef.current?.();

    // Trigger overlay on play/pause
    const handlePlay = () => triggerOverlay('play');
    const handlePause = () => triggerOverlay('pause');

    video.addEventListener('playing', handlePlaying);
    video.addEventListener('error', handleError);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);

    // Resolve the playable source URL
    let cancelled = false;

    async function resolveAndPlay(proxiedSrc: string) {
      if (cancelled || !video) return;

      if (isHls && Hls.isSupported()) {
        const hls = new Hls({
          maxBufferLength: 30,
          maxMaxBufferLength: 60,
          manifestLoadingRetryDelay: 1000,
          levelLoadingRetryDelay: 1000,
          fragLoadingRetryDelay: 1000,
        });
        hlsRef.current = hls;

        hls.loadSource(proxiedSrc);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (autoPlay && !cancelled) video!.play().catch(() => {});
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              console.warn('[HLS] Fatal network error, retrying...', data.details);
              setTimeout(() => hls.startLoad(), 1000);
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              console.warn('[HLS] Fatal media error, recovering...', data.details);
              hls.recoverMediaError();
            } else {
              setState('error');
              setErrorMsg(`Playback error: ${data.details}`);
            }
          }
        });
      } else if (isHls && video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = proxiedSrc;
        if (autoPlay) video.play().catch(() => {});
      } else {
        video.src = proxiedSrc;
        if (autoPlay) video.play().catch(() => {});
      }
    }

    if (tauriMode && isRemote) {
      // In Tauri mode, use proxy_fetch command for remote streams (bypasses CORS)
      invoke<{ type: string; content: string; content_type: string }>('proxy_fetch', { url: src })
        .then((result) => {
          if (cancelled) return;
          if (result.type === 'Text') {
            const blob = new Blob([result.content], { type: result.content_type });
            const blobUrl = URL.createObjectURL(blob);
            resolveAndPlay(blobUrl);
          } else {
            // For binary content, use the URL directly (Tauri WebView can load it)
            resolveAndPlay(src);
          }
        })
        .catch((err) => {
          if (cancelled) return;
          console.error('[VideoPlayer] proxy_fetch failed, falling back to direct URL:', err);
          resolveAndPlay(src);
        });
    } else if (isRemote) {
      // Web dev mode: route through the proxy endpoint
      const proxiedSrc = `/api/proxy?url=${encodeURIComponent(src)}`;
      resolveAndPlay(proxiedSrc);
    } else {
      // Local file, use directly
      resolveAndPlay(src);
    }

    return () => {
      cancelled = true;
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('error', handleError);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      cleanup();
    };
  }, [src, autoPlay, cleanup, triggerOverlay]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#09090b]">
      <video
        ref={videoRef}
        className="h-full w-full object-contain"
        poster={poster}
        controls
        playsInline
        {...(localFile ? {} : { crossOrigin: 'anonymous' as const })}
      />

      {/* Centered play/pause animate overlay */}
      {overlayState && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10 z-20">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md border border-white/10 scale-0 animate-[ping_0.5s_ease-out_forwards]">
            {overlayState === 'play' ? (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-brand-400">
                <path fillRule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-brand-400">
                <path fillRule="evenodd" d="M6.75 5.25a.75.75 0 0 1 .75-.75H9a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V5.25Zm7.5 0A.75.75 0 0 1 15 4.5h1.5a.75.75 0 0 1 .75.75v13.5a.75.75 0 0 1-.75.75H15a.75.75 0 0 1-.75-.75V5.25Z" clipRule="evenodd" />
              </svg>
            )}
          </div>
        </div>
      )}

      {state === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm z-30">
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent shadow-[0_0_15px_rgba(99,102,241,0.4)]" />
            <span className="text-xs font-semibold text-gray-400 tracking-wider animate-pulse">LOADING STREAM</span>
          </div>
        </div>
      )}

      {state === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 backdrop-blur-sm z-30 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.15)]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" x2="12" y1="8" y2="12" />
              <line x1="12" x2="12.01" y1="16" y2="16" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-200">{errorMsg}</p>
          <p className="text-xs text-gray-500 max-w-[280px] text-center">The streaming server might be slow, rate-limited, or temporarily offline. Try another video line.</p>
          <button
            onClick={() => {
              const video = videoRef.current;
              if (video) {
                setState('loading');
                video.load();
                video.play().catch(() => {});
              }
            }}
            className="mt-2 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-brand-500/25 hover:opacity-95 transition-all cursor-pointer transform active:scale-95"
          >
            Retry Connection
          </button>
        </div>
      )}
    </div>
  );
}
