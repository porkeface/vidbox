import { useNavigate } from 'react-router-dom';
import { useFavorites, useRemoveFavorite } from '../hooks/useUserData';
import { Spinner } from '../components/ui/Spinner';

export function FavoritesPage() {
  const { data: favorites, isLoading, isError, error } = useFavorites();
  const removeMutation = useRemoveFavorite();
  const navigate = useNavigate();

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-100">Favorites</h1>
        <p className="text-sm text-gray-500">
          {favorites ? `${favorites.length} saved` : 'Your saved videos'}
        </p>
      </div>

      {isLoading && <Spinner className="py-12" />}

      {isError && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">
          Failed to load favorites: {error.message}
        </div>
      )}

      {favorites && favorites.length === 0 && !isLoading && (
        <div className="rounded-lg border border-gray-800 bg-surface-1 px-4 py-12 text-center">
          <p className="text-sm text-gray-500">No favorites yet.</p>
          <button
            onClick={() => navigate('/')}
            className="mt-3 text-sm text-brand-400 hover:text-brand-300 transition-colors"
          >
            Browse videos →
          </button>
        </div>
      )}

      {favorites && favorites.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {favorites.map((fav) => (
            <div
              key={fav.id}
              className="group relative cursor-pointer rounded-lg border border-gray-800 bg-surface-2 overflow-hidden transition-colors hover:border-brand-500/30"
              onClick={() => navigate(`/watch/${fav.source_id}/${fav.video_id}`)}
            >
              {fav.cover_url ? (
                <img
                  src={fav.cover_url}
                  alt={fav.title}
                  className="aspect-[2/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[2/3] w-full items-center justify-center bg-surface-3 text-2xl text-gray-600">
                  {fav.title.charAt(0)}
                </div>
              )}
              <div className="p-2">
                <p className="line-clamp-2 text-xs font-medium text-gray-200">{fav.title}</p>
                {fav.video_type && (
                  <span className="mt-1 inline-block rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-gray-400">
                    {fav.video_type}
                  </span>
                )}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeMutation.mutate(fav.id);
                }}
                className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-gray-400 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
                aria-label="Remove favorite"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  <path d="m12 13-1-1 2-2-3-3 1.5-1.5 4 4-3.5 3.5" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
