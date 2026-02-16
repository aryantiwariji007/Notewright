'use client';

import { useCallback, useState } from 'react';
import { Upload, X, FileImage, FileAudio } from 'lucide-react';
import { cn } from '@/lib/utils';

interface UploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  maxSize?: number; // in bytes
  disabled?: boolean;
  className?: string;
}

const ACCEPT_IMAGES = 'image/jpeg,image/png,image/webp,image/gif';
const ACCEPT_AUDIO = 'audio/mpeg,audio/wav,audio/webm,audio/ogg,audio/mp4';
const ACCEPT_PDF = 'application/pdf';
const ACCEPT_ALL = `${ACCEPT_IMAGES},${ACCEPT_AUDIO},${ACCEPT_PDF}`;

export function UploadZone({
  onFilesSelected,
  accept = ACCEPT_ALL,
  multiple = false,
  maxFiles = 20,
  maxSize = 100 * 1024 * 1024, // 100MB default
  disabled = false,
  className,
}: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateFiles = useCallback(
    (files: File[]): File[] => {
      setError(null);

      if (!multiple && files.length > 1) {
        files = [files[0]];
      }

      if (files.length > maxFiles) {
        setError(`Maximum ${maxFiles} files allowed`);
        return files.slice(0, maxFiles);
      }

      const validFiles: File[] = [];
      const acceptedTypes = accept.split(',').map((t) => t.trim());

      for (const file of files) {
        if (!acceptedTypes.includes(file.type)) {
          // Allow all PDF types if generic pdf is accepted
          if (file.type === 'application/pdf' && acceptedTypes.includes('application/pdf')) {
            validFiles.push(file);
            continue;
          }

          setError(`File type ${file.type} not supported`);
          continue;
        }

        if (file.size > maxSize) {
          setError(`File ${file.name} is too large (max ${Math.round(maxSize / 1024 / 1024)}MB)`);
          continue;
        }

        validFiles.push(file);
      }

      return validFiles;
    },
    [accept, maxFiles, maxSize, multiple]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      if (disabled) return;

      const files = Array.from(e.dataTransfer.files);
      const validFiles = validateFiles(files);

      if (validFiles.length > 0) {
        onFilesSelected(validFiles);
      }
    },
    [disabled, onFilesSelected, validateFiles]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled || !e.target.files) return;

      const files = Array.from(e.target.files);
      const validFiles = validateFiles(files);

      if (validFiles.length > 0) {
        onFilesSelected(validFiles);
      }

      // Reset input
      e.target.value = '';
    },
    [disabled, onFilesSelected, validateFiles]
  );

  return (
    <div className={className}>
      <label
        className={cn(
          'flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer transition-colors',
          isDragging
            ? 'border-primary-500 bg-primary-50'
            : 'border-gray-300 hover:border-gray-400 bg-gray-50 hover:bg-gray-100',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <Upload
            className={cn(
              'w-10 h-10 mb-3',
              isDragging ? 'text-primary-500' : 'text-gray-400'
            )}
          />
          <p className="mb-2 text-sm text-gray-600">
            <span className="font-semibold">Click to upload</span> or drag and drop
          </p>
          <p className="text-xs text-gray-500">
            {accept === ACCEPT_IMAGES && 'PNG, JPG, WebP, GIF (max 20MB)'}
            {accept === ACCEPT_AUDIO && 'MP3, WAV, WebM, OGG (max 100MB)'}
            {accept.includes(ACCEPT_PDF) && accept.includes(ACCEPT_IMAGES) && 'Images, PDFs or audio files'}
          </p>
          {multiple && (
            <p className="text-xs text-gray-500 mt-1">
              Up to {maxFiles} files
            </p>
          )}
        </div>
        <input
          type="file"
          className="hidden"
          accept={accept}
          multiple={multiple}
          onChange={handleFileInput}
          disabled={disabled}
        />
      </label>

      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}

// Export accept constants for convenience
export { ACCEPT_IMAGES, ACCEPT_AUDIO, ACCEPT_ALL };
