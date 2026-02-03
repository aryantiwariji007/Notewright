'use client';

import { useState, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notesApi } from '@/lib/api';
import type { Note } from '@/types/note';

interface UploadState {
  isUploading: boolean;
  progress: number;
  error: string | null;
}

interface CropData {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function useUploadNote() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<UploadState>({
    isUploading: false,
    progress: 0,
    error: null,
  });

  const uploadMutation = useMutation({
    mutationFn: async ({
      file,
      title,
      cropData,
    }: {
      file: File;
      title?: string;
      cropData?: CropData;
    }) => {
      setState({ isUploading: true, progress: 0, error: null });

      return notesApi.upload(file, {
        title,
        cropData,
        onProgress: (progress) => {
          setState((prev) => ({ ...prev, progress }));
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setState({ isUploading: false, progress: 100, error: null });
    },
    onError: (error: Error) => {
      setState({ isUploading: false, progress: 0, error: error.message });
    },
  });

  const reset = useCallback(() => {
    setState({ isUploading: false, progress: 0, error: null });
  }, []);

  return {
    upload: uploadMutation.mutateAsync,
    ...state,
    reset,
  };
}

export function useUploadBatch() {
  const queryClient = useQueryClient();
  const [state, setState] = useState<UploadState>({
    isUploading: false,
    progress: 0,
    error: null,
  });

  const uploadMutation = useMutation({
    mutationFn: async ({
      files,
      titlePrefix,
    }: {
      files: File[];
      titlePrefix?: string;
    }) => {
      setState({ isUploading: true, progress: 0, error: null });

      return notesApi.uploadBatch(files, {
        titlePrefix,
        onProgress: (progress) => {
          setState((prev) => ({ ...prev, progress }));
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setState({ isUploading: false, progress: 100, error: null });
    },
    onError: (error: Error) => {
      setState({ isUploading: false, progress: 0, error: error.message });
    },
  });

  const reset = useCallback(() => {
    setState({ isUploading: false, progress: 0, error: null });
  }, []);

  return {
    uploadBatch: uploadMutation.mutateAsync,
    ...state,
    reset,
  };
}
