'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notesApi } from '@/lib/api';
import type { NoteFilters, NoteCreateInput, NoteUpdateInput, PaginatedNotes, Note, AnalyzeRequest, EmailDraftRequest, EmailDraftResponse } from '@/types/note';

export function useNotes(page = 1, pageSize = 20, filters?: NoteFilters) {
  return useQuery({
    queryKey: ['notes', page, pageSize, filters],
    queryFn: () => notesApi.list(page, pageSize, filters),
  });
}

export function useNote(id: string) {
  return useQuery({
    queryKey: ['notes', id],
    queryFn: () => notesApi.get(id),
    enabled: !!id,
    // Poll every 3 seconds if the note is still processing or pending
    refetchInterval: (query) => {
      const note = query.state.data as Note | undefined;
      if (note && (note.processing_status === 'processing' || note.processing_status === 'pending')) {
        return 3000;
      }
      return false;
    },
  });
}

export function useCreateNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: NoteCreateInput) => notesApi.create(data),
    onMutate: async () => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['notes'] });
      // Snapshot the previous value
      const previous = queryClient.getQueryData<PaginatedNotes>(['notes', 1, 20, undefined]);
      return { previous };
    },
    onError: (_err, _newNote, context) => {
      // Rollback on error
      if (context?.previous) {
        queryClient.setQueryData(['notes', 1, 20, undefined], context.previous);
      }
    },
    onSettled: () => {
      // Always refetch after error or success
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });
}

export function useUpdateNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: NoteUpdateInput }) =>
      notesApi.update(id, data),
    onMutate: async ({ id, data }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['notes', id] });
      // Snapshot the previous value
      const previousNote = queryClient.getQueryData<Note>(['notes', id]);
      // Optimistically update the note
      if (previousNote) {
        queryClient.setQueryData<Note>(['notes', id], {
          ...previousNote,
          ...data,
          updated_at: new Date().toISOString(),
        });
      }
      return { previousNote };
    },
    onError: (_err, variables, context) => {
      // Rollback on error
      if (context?.previousNote) {
        queryClient.setQueryData(['notes', variables.id], context.previousNote);
      }
    },
    onSettled: (_data, _error, variables) => {
      // Invalidate the specific note and list queries
      queryClient.invalidateQueries({ queryKey: ['notes', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['notes'], exact: false });
    },
  });
}

export function useDeleteNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notesApi.delete(id),
    onMutate: async (id) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['notes'] });
      // Snapshot the previous list
      const previousList = queryClient.getQueryData<PaginatedNotes>(['notes', 1, 20, undefined]);
      // Optimistically remove from list
      if (previousList) {
        queryClient.setQueryData<PaginatedNotes>(['notes', 1, 20, undefined], {
          ...previousList,
          items: previousList.items.filter((note) => note.id !== id),
          total: previousList.total - 1,
        });
      }
      return { previousList };
    },
    onError: (_err, _id, context) => {
      // Rollback on error
      if (context?.previousList) {
        queryClient.setQueryData(['notes', 1, 20, undefined], context.previousList);
      }
    },
    onSettled: () => {
      // Refetch list queries
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });
}

export function useAnalyzeNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, request }: { id: string; request?: AnalyzeRequest }) =>
      notesApi.analyze(id, request),
    onSuccess: (_, { id }) => {
      // Invalidate the specific note first (higher priority)
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
      // Then invalidate list queries
      queryClient.invalidateQueries({ queryKey: ['notes'], exact: false });
    },
  });
}

export function useReprocessNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notesApi.reprocess(id),
    onSuccess: (_, id) => {
      // Invalidate the specific note first (higher priority)
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
      // Then invalidate list queries
      queryClient.invalidateQueries({ queryKey: ['notes'], exact: false });
    },
  });
}

export function useGenerateEmailDraft() {
  return useMutation({
    mutationFn: ({ id, request }: { id: string; request: EmailDraftRequest }) =>
      notesApi.generateEmailDraft(id, request),
  });
}
