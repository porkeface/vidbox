import { useNavigate } from 'react-router-dom';
import { useFavorites, useRemoveFavorite } from '../hooks/useUserData';
import { Spinner } from '../components/ui/Spinner';

export function FavoritesPage() {
  const { data: favorites, isLoading, isError, error } = useFavorites();
  const removeMutation = useRemoveFavorite();
  const navigate = useNavigate();

  return (
    <main className="mx-auto max-w-6xl px-4 md:px-6 py-5 md:py-8">
      <div className="mb-6 md:mb-8 flex flex-col xs:flex-row items-start xs:items-baseline justify-between gap-3 border-b border-white/[0.04] pb-4">
        <div>
          <h1 className="text-fluid-2xl font-extrabold text-white">My Favorites</h1>
          <p className="text-sm text-gray-500 mt-1">Keep track of your bookmarked videos</p>
        </div>
        {favorites && favorites.length > 0 && (
          <span className="rounded-full bg-brand-500/10 border border-brand-500/30 px-3 py-1 text-xs font-semibold text-brand-300">
            {favorites.length} saved
          </span>
        )}
      </div>

      {isLoading && (
        <div className="flex justify-center py-20">
          <Spinner className="h-8 w-8 text-brand-500" />
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400 shadow-md">
          Failed to load favorites: {error.message}
        </div>
      )}

      {favorites && favorites.length === 0 && !isLoading && (
        <div className="rounded-3xl border border-white/[0.02] bg-surface-2/20 backdrop-blur-sm p-12 text-center max-w-md mx-auto shadow-xl">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.02] border border-white/[0.04] text-gray-400 mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-6 h-6 text-gray-500">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-300">No favorites yet</p>
          <p className="text-xs text-gray-500 mt-1 max-w-[240px] mx-auto">Click the bookmark icon on video details to keep them saved here.</p>
          <button
            onClick={() => navigate('/')}
            className="mt-5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-brand-500/25 hover:opacity-95 transition-all cursor-pointer transform active:scale-95"
          >
            Browse Videos
          </button>
        </div>
      )}

      {favorites && favorites.length > 0 && (
        <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-5">
          {favorites.map((fav) => (
            <div
              key={fav.id}
              className="group relative cursor-pointer rounded-2xl border border-white/[0.03] bg-surface-2/30 overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:border-brand-500/40 hover:bg-surface-2/60 hover:shadow-lg hover:shadow-brand-500/5 shadow-sm"
              onClick={() => navigate(`/watch/${fav.source_id}/${fav.video_id}`)}
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden bg-surface-3">
                {fav.cover_url ? (
                  <img
                    src={fav.cover_url}
                    alt={fav.title}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface-3 to-surface-4 text-2xl font-bold text-gray-600">
                    {fav.title.charAt(0)}
                  </div>
                )}
                {/* Gradient shade */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                
                {/* Floating tags */}
                {fav.video_type && (
                  <span className="absolute bottom-2.5 left-2.5 z-10 rounded-md bg-brand-500/10 border border-brand-500/20 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-brand-300 tracking-wide uppercase">
                    {fav.video_type}
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="line-clamp-1 text-sm font-semibold text-gray-200 group-hover:text-brand-300 transition-colors duration-300">{fav.title}</p>
              </div>
              {/* Floating heart delete */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeMutation.mutate(fav.id);
                }}
                className="absolute right-2 top-2 z-10 rounded-xl bg-black/60 border border-white/10 p-2.5 text-gray-400 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 backdrop-blur-md transition-all duration-300 transform active:scale-90 cursor-pointer touch-target"
                aria-label="Remove favorite"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
