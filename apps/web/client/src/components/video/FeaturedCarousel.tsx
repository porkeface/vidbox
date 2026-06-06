import { useState, useEffect, useRef, useMemo } from 'react';
import type { VideoItem } from '../../api/videos';
import { Spinner } from '../ui/Spinner';
import { cn } from '../../lib/utils';

interface FeaturedCarouselProps {
  videos: VideoItem[];
  onVideoClick: (video: VideoItem) => void;
  loading?: boolean;
}

export function FeaturedCarousel({
  videos,
  onVideoClick,
  loading,
}: FeaturedCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const autoPlayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Filter out videos without cover images and take the top 5
  const slides = useMemo(() => {
    return videos.filter((v) => !!v.cover_url).slice(0, 5);
  }, [videos]);

  // Handle automatic slide transition every 5 seconds
  useEffect(() => {
    if (slides.length <= 1 || isHovered) {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
      return;
    }

    autoPlayTimerRef.current = setInterval(() => {
      setActiveIndex((prevIndex) => (prevIndex + 1) % slides.length);
    }, 5000);

    return () => {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
    };
  }, [slides, isHovered]);

  // Reset index when video list changes (e.g. source change)
  useEffect(() => {
    setActiveIndex(0);
  }, [slides]);

  if (loading) {
    return (
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.03] bg-surface-2/20 backdrop-blur-sm h-[200px] xs:h-[260px] sm:h-[320px] md:h-[400px] landscape:h-[240px] landscape:xs:h-[280px] landscape:sm:h-[350px] w-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner className="h-8 w-8 text-brand-500" />
          <span className="text-xs text-gray-500 animate-pulse">Curating featured recommendations...</span>
        </div>
      </div>
    );
  }

  if (slides.length === 0) {
    // Hidden if no videos or no videos with covers are loaded
    return null;
  }

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative overflow-hidden rounded-3xl border border-white/[0.03] bg-surface-1 shadow-2xl h-[200px] xs:h-[260px] sm:h-[320px] md:h-[400px] landscape:h-[240px] landscape:xs:h-[280px] landscape:sm:h-[350px] w-full group"
    >
      {/* Slides wrapper */}
      <div className="absolute inset-0 w-full h-full">
        {slides.map((video, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={video.id}
              onClick={() => onVideoClick(video)}
              className={cn(
                "absolute inset-0 w-full h-full transition-all duration-1000 ease-in-out cursor-pointer",
                isActive ? "opacity-100 z-10 scale-100" : "opacity-0 z-0 pointer-events-none scale-105"
              )}
            >
              {/* Blurred background glow */}
              <div
                className="absolute inset-0 bg-cover bg-center scale-110 blur-3xl opacity-20 transition-transform duration-[5000ms]"
                style={{ backgroundImage: `url(${video.cover_url})` }}
              />

              {/* Main Background Image */}
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-[5000ms] group-hover:scale-[1.02]"
                style={{ backgroundImage: `url(${video.cover_url})` }}
              />

              {/* Gradient Overlays */}
              <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/80 via-neutral-950/10 to-transparent" />

              {/* Slide Content */}
              <div className="absolute inset-y-0 left-0 right-0 flex flex-col justify-end p-4 xs:p-6 md:p-12 z-20 max-w-2xl space-y-2 md:space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/10 px-2.5 py-0.5 text-[10px] font-bold text-brand-300 border border-brand-500/20 uppercase tracking-wider">
                    ★ Featured Recommendation
                  </span>
                  {video.video_type && (
                    <span className="rounded-lg bg-white/10 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-gray-300 border border-white/5 uppercase">
                      {video.video_type}
                    </span>
                  )}
                  {video.year && (
                    <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-gray-400">
                      {video.year}
                    </span>
                  )}
                  {video.rating != null && video.rating > 0 && (
                    <span className="flex items-center gap-0.5 bg-amber-500/20 border border-amber-500/30 px-1.5 py-0.5 rounded-lg text-[10px] font-bold text-amber-400">
                      ★ {video.rating.toFixed(1)}
                    </span>
                  )}
                </div>

                <h2 className="text-fluid-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white line-clamp-1 drop-shadow text-glow">
                  {video.title}
                </h2>

                {video.description && (
                  <p className="hidden md:block md:line-clamp-2 text-xs sm:text-sm text-gray-300 leading-relaxed drop-shadow max-w-lg">
                    {video.description}
                  </p>
                )}

                {video.actors && video.actors.length > 0 && (
                  <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400">
                    <span className="font-semibold text-gray-300">Actors:</span>
                    <span className="truncate max-w-[360px]">
                      {video.actors.join(' / ')}
                    </span>
                  </div>
                )}


              </div>
            </div>
          );
        })}
      </div>

      {/* Navigation Dots */}
      {slides.length > 1 && (
        <div className="absolute bottom-3 right-4 sm:bottom-6 sm:right-12 z-30 flex items-center gap-2.5">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex(index);
              }}
              className={cn(
                "relative h-2 rounded-full transition-all duration-300 cursor-pointer after:absolute after:inset-[-14px] after:content-['']",
                index === activeIndex
                  ? "w-7 bg-brand-500 shadow-md shadow-brand-500/30"
                  : "w-2 bg-white/30 hover:bg-white/60"
              )}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      )}

      {/* Navigation Arrows */}
      {slides.length > 1 && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
            }}
            className="absolute left-3 top-1/2 -translate-y-1/2 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 border border-white/5 text-white opacity-0 group-hover:opacity-100 hover:bg-black/50 transition-all duration-300 cursor-pointer touch-target"
            aria-label="Previous slide"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev + 1) % slides.length);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 border border-white/5 text-white opacity-0 group-hover:opacity-100 hover:bg-black/50 transition-all duration-300 cursor-pointer touch-target"
            aria-label="Next slide"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
