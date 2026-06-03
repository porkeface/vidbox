import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listFavorites,
  addFavorite,
  removeFavorite,
  listHistory,
  upsertHistory,
  deleteHistory,
  clearHistory,
} from '../api/userData';

export function useFavorites() {
  return useQuery({ queryKey: ['favorites'], queryFn: listFavorites });
}

export function useAddFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: addFavorite,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
  });
}

export function useRemoveFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: removeFavorite,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
  });
}

export function useHistory() {
  return useQuery({ queryKey: ['history'], queryFn: listHistory });
}

export function useUpsertHistory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: upsertHistory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['history'] }),
  });
}

export function useDeleteHistory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteHistory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['history'] }),
  });
}

export function useClearHistory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: clearHistory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['history'] }),
  });
}
