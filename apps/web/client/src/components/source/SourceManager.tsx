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
    maccms: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
    emby: 'bg-sky-500/10 text-sky-400 border border-sky-500/20',
    jellyfin: 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
    alist: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
    webdav: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
    smb: 'bg-orange-500/10 text-orange-400 border border-orange-500/20',
    local: 'bg-gray-500/10 text-gray-400 border border-gray-500/20',
  };

  return (
    <div className="flex items-center justify-between rounded-2xl border border-white/[0.03] bg-surface-2/20 px-5 py-4 transition-all duration-300 hover:border-white/[0.08] hover:bg-surface-2/40 shadow-sm">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-sm font-bold text-brand-400 border border-brand-500/20 shadow-inner">
          {source.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-gray-200">
            {source.name}
          </p>
          <div className="mt-1 flex items-center gap-2.5">
            <span
              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${typeBadgeColor[source.type] ?? 'bg-gray-500/10 text-gray-400 border border-gray-500/20'}`}
            >
              {source.type}
            </span>
            <span
              className={`inline-block h-2 w-2 rounded-full shadow-[0_0_8px_rgba(52,211,153,0.5)] ${source.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`}
            />
          </div>
        </div>
      </div>

      {confirmDelete ? (
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-gray-400 font-medium">Delete?</span>
          <button
            onClick={() => onDelete(source.id)}
            className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/30 transition-colors cursor-pointer"
          >
            Yes
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            className="rounded-lg bg-surface-3 px-3 py-1.5 text-xs font-semibold text-gray-400 hover:text-gray-200 transition-colors cursor-pointer"
          >
            No
          </button>
        </div>
      ) : (
        <button
          onClick={() => setConfirmDelete(true)}
          className="shrink-0 rounded-xl p-2 text-gray-500 hover:bg-red-500/10 hover:text-red-400 transition-all duration-300 cursor-pointer"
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
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.08] bg-surface-2/10 px-4 py-4.5 text-sm font-semibold text-gray-400 transition-all duration-300 hover:border-brand-500/50 hover:bg-brand-500/5 hover:text-brand-300 cursor-pointer shadow-sm transform active:scale-[0.99]"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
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
      className="rounded-2xl border border-white/[0.04] bg-surface-2/30 p-5 shadow-xl backdrop-blur-sm"
    >
      <h3 className="mb-4 text-sm font-bold tracking-wide text-gray-200">
        New MacCMS Source
      </h3>

      <div className="space-y-4">
        <div>
          <label
            htmlFor="source-name"
            className="mb-1.5 block text-xs font-semibold text-gray-500 uppercase tracking-wider"
          >
            Source Name
          </label>
          <input
            id="source-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Quantum Cinema Source"
            required
            className="w-full rounded-xl border border-white/[0.06] bg-surface-3/20 px-3.5 py-2.5 text-sm text-gray-100 placeholder-gray-600 outline-none transition-all duration-300 focus:border-brand-500 focus:bg-surface-3/50 focus:shadow-[0_0_15px_rgba(99,102,241,0.12)] focus:ring-1 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="source-base-url"
            className="mb-1.5 block text-xs font-semibold text-gray-500 uppercase tracking-wider"
          >
            API Base URL
          </label>
          <input
            id="source-base-url"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://example.com/api.php/provide/vod/"
            required
            className="w-full rounded-xl border border-white/[0.06] bg-surface-3/20 px-3.5 py-2.5 text-sm text-gray-100 placeholder-gray-600 outline-none transition-all duration-300 focus:border-brand-500 focus:bg-surface-3/50 focus:shadow-[0_0_15px_rgba(99,102,241,0.12)] focus:ring-1 focus:ring-brand-500/20"
          />
        </div>
      </div>

      {createMutation.isError && (
        <p className="mt-3 text-xs font-medium text-red-400">
          {createMutation.error.message}
        </p>
      )}

      <div className="mt-5 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="rounded-xl px-4 py-2 text-xs font-semibold text-gray-400 hover:text-gray-200 hover:bg-white/[0.02] border border-transparent hover:border-white/[0.05] transition-all cursor-pointer transform active:scale-95"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-brand-500/25 hover:opacity-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transform active:scale-95"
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
    <div className="space-y-6">
      <div className="flex flex-col xs:flex-row items-start xs:items-center justify-between gap-3 border-b border-white/[0.04] pb-4">
        <div>
          <h2 className="text-fluid-2xl font-extrabold text-white">Video Sources</h2>
          <p className="text-fluid-sm text-gray-500 mt-1">
            Manage video api connections (MacCMS supported)
          </p>
        </div>
        {sources && sources.length > 0 && (
          <span className="rounded-full bg-brand-500/10 border border-brand-500/30 px-3 py-1 text-xs font-semibold text-brand-300">
            {sources.length} active
          </span>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400 shadow-md">
          Failed to load sources: {error.message}
        </div>
      )}

      {sources && sources.length === 0 && !isLoading && (
        <div className="rounded-3xl border border-white/[0.02] bg-surface-2/10 backdrop-blur-sm p-12 text-center shadow-xl">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.02] border border-white/[0.04] text-gray-400 mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-6 h-6 text-gray-500">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 13.5V3.75m0 9.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 3.75V16.5m12-3V3.75m0 9.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 3.75V16.5m-6-9V3.75m0 3.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 9.75V10.5" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-300">No sources configured yet</p>
          <p className="text-xs text-gray-500 mt-1 max-w-[240px] mx-auto">Add your first video source using the form below to begin indexing.</p>
        </div>
      )}

      {sources && sources.length > 0 && (
        <div className="space-y-3">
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
        <p className="text-xs font-semibold text-red-400">
          Failed to delete: {deleteMutation.error.message}
        </p>
      )}

      <div className="pt-2">
        <AddSourceForm />
      </div>
    </div>
  );
}
