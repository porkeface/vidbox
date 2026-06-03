import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listSources,
  createSource,
  deleteSource,
  updateSource,
  type SourceConfig,
} from '../api/sources';

const SOURCES_KEY = ['sources'] as const;

export function useSources() {
  return useQuery({ queryKey: SOURCES_KEY, queryFn: listSources });
}

export function useCreateSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, config }: { name: string; config: SourceConfig }) =>
      createSource(name, config),
    onSuccess: () => qc.invalidateQueries({ queryKey: SOURCES_KEY }),
  });
}

export function useUpdateSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { name?: string; config?: SourceConfig; enabled?: boolean };
    }) => updateSource(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: SOURCES_KEY }),
  });
}

export function useDeleteSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteSource,
    onSuccess: () => qc.invalidateQueries({ queryKey: SOURCES_KEY }),
  });
}
