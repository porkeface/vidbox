import { useState } from 'react';
import {
  useSources,
  useCreateSource,
  useDeleteSource,
} from '../../hooks/useSources';
import type { SourceResponse } from '../../api/sources';

function SourceCard({
  source,
  onDelete,
}: {
  source: SourceResponse;
  onDelete: (id: string) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const typeBadgeColor: Record<string, string> = {
    maccms: 'bg-emerald-500/15 text-emerald-400',
    emby: 'bg-sky-500/15 text-sky-400',
    jellyfin: 'bg-purple-500/15 text-purple-400',
    alist: 'bg-amber-500/15 text-amber-400',
    webdav: 'bg-rose-500/15 text-rose-400',
    smb: 'bg-orange-500/15 text-orange-400',
    local: 'bg-gray-500/15 text-gray-400',
  };

  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-800 bg-surface-2 px-4 py-3 transition-colors hover:border-gray-700">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-3 text-sm font-semibold text-brand-400">
          {source.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-gray-100">
            {source.name}
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <span
              className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${typeBadgeColor[source.type] ?? 'bg-gray-500/15 text-gray-400'}`}
            >
              {source.type}
            </span>
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${source.enabled ? 'bg-emerald-400' : 'bg-gray-600'}`}
            />
          </div>
        </div>
      </div>

      {confirmDelete ? (
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-gray-400">Delete?</span>
          <button
            onClick={() => onDelete(source.id)}
            className="rounded bg-red-500/20 px-2 py-1 text-xs font-medium text-red-400 hover:bg-red-500/30 transition-colors"
          >
            Yes
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            className="rounded bg-surface-3 px-2 py-1 text-xs font-medium text-gray-400 hover:text-gray-200 transition-colors"
          >
            No
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirmDelete(true)}
          className="shrink-0 rounded p-1.5 text-gray-500 hover:bg-red-500/10 hover:text-red-400 transition-colors"
          aria-label={`Delete ${source.name}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 6h18" />
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            <line x1="10" x2="10" y1="11" y2="17" />
            <line x1="14" x2="14" y1="11" y2="17" />
          </svg>
        </button>
      )}
    </div>
  );
}

function AddSourceForm() {
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const createMutation = useCreateSource();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !baseUrl.trim()) return;

    createMutation.mutate(
      {
        name: name.trim(),
        config: { type: 'maccms', base_url: baseUrl.trim() },
      },
      {
        onSuccess: () => {
          setName('');
          setBaseUrl('');
          setIsOpen(false);
        },
      },
    );
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-700 bg-surface-1 px-4 py-3 text-sm font-medium text-gray-400 transition-colors hover:border-brand-500/50 hover:text-brand-400"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </svg>
        Add MacCMS Source
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-gray-700 bg-surface-2 p-4"
    >
      <h3 className="mb-3 text-sm font-semibold text-gray-200">
        New MacCMS Source
      </h3>

      <div className="space-y-3">
        <div>
          <label
            htmlFor="source-name"
            className="mb-1 block text-xs font-medium text-gray-400"
          >
            Name
          </label>
          <input
            id="source-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My Video Source"
            required
            className="w-full rounded-md border border-gray-700 bg-surface-3 px-3 py-2 text-sm text-gray-100 placeholder-gray-600 outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30"
          />
        </div>

        <div>
          <label
            htmlFor="source-base-url"
            className="mb-1 block text-xs font-medium text-gray-400"
          >
            Base URL
          </label>
          <input
            id="source-base-url"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://example.com/api.php/provide/vod/"
            required
            className="w-full rounded-md border border-gray-700 bg-surface-3 px-3 py-2 text-sm text-gray-100 placeholder-gray-600 outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500/30"
          />
        </div>
      </div>

      {createMutation.isError && (
        <p className="mt-2 text-xs text-red-400">
          {createMutation.error.message}
        </p>
      )}

      <div className="mt-4 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-400 hover:text-gray-200 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-brand-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {createMutation.isPending ? 'Adding...' : 'Add Source'}
        </button>
      </div>
    </form>
  );
}

export function SourceManager() {
  const { data: sources, isLoading, isError, error } = useSources();
  const deleteMutation = useDeleteSource();

  function handleDelete(id: string) {
    deleteMutation.mutate(id);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-100">Sources</h2>
          <p className="text-sm text-gray-500">
            Manage your video sources. Currently supporting MacCMS.
          </p>
        </div>
        {sources && sources.length > 0 && (
          <span className="rounded-full bg-surface-3 px-2.5 py-0.5 text-xs font-medium text-gray-400">
            {sources.length} source{sources.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-8">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        </div>
      )}

      {isError && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">
          Failed to load sources: {error.message}
        </div>
      )}

      {sources && sources.length === 0 && !isLoading && (
        <div className="rounded-lg border border-gray-800 bg-surface-1 px-4 py-8 text-center">
          <p className="text-sm text-gray-500">
            No sources configured yet. Add your first video source below.
          </p>
        </div>
      )}

      {sources && sources.length > 0 && (
        <div className="space-y-2">
          {sources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {deleteMutation.isError && (
        <p className="text-xs text-red-400">
          Failed to delete: {deleteMutation.error.message}
        </p>
      )}

      <AddSourceForm />
    </div>
  );
}
