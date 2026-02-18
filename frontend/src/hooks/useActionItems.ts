'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { actionItemsApi } from '@/lib/api';
import type { ActionItemUpdateInput, ActionItemCreateInput } from '@/types/note';

export function usePendingActionItems(limit = 50, priority?: string) {
  return useQuery({
    queryKey: ['actionItems', 'pending', limit, priority],
    queryFn: () => actionItemsApi.getPending(limit, priority),
  });
}

export function useUpdateActionItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ActionItemUpdateInput }) =>
      actionItemsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actionItems'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });
}

export function useCreateActionItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ActionItemCreateInput) => actionItemsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actionItems'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });
}

export function useDeleteActionItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => actionItemsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actionItems'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });
}
