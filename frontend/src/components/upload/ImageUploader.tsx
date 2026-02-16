'use client';

import { useState, useCallback } from 'react';
import { X, Upload, Crop, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { UploadZone, ACCEPT_IMAGES } from './UploadZone';
import { cn } from '@/lib/utils';

interface CropData {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ImageUploaderProps {
  onUpload: (file: File, title?: string, cropData?: CropData) => Promise<void>;
  isUploading?: boolean;
  progress?: number;
}

export function ImageUploader({
  onUpload,
  isUploading = false,
  progress = 0,
}: ImageUploaderProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [showCropper, setShowCropper] = useState(false);

  const handleFileSelected = useCallback((files: File[]) => {
    if (files.length === 0) return;

    const file = files[0];
    setSelectedFile(file);

    // Create preview URL
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  }, []);

  const handleClear = useCallback(() => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setTitle('');
    setShowCropper(false);
  }, [previewUrl]);

  const handleUpload = useCallback(async () => {
    if (!selectedFile) return;

    try {
      await onUpload(selectedFile, title);
      handleClear();
    } catch (error) {
      console.error('Upload failed:', error);
    }
  }, [selectedFile, title, onUpload, handleClear]);

  if (!selectedFile) {
    return (
      <UploadZone
        onFilesSelected={handleFileSelected}
        accept={ACCEPT_IMAGES}
        multiple={false}
        maxSize={20 * 1024 * 1024}
        disabled={isUploading}
      />
    );
  }

  return (
    <Card>
      <CardContent className="p-4">
        {/* Preview */}
        <div className="relative mb-4">
          <img
            src={previewUrl!}
            alt="Preview"
            className="w-full max-h-96 object-contain rounded-lg bg-gray-100"
          />
          <button
            onClick={handleClear}
            className="absolute top-2 right-2 p-1 bg-white rounded-full shadow-md hover:bg-gray-100"
            disabled={isUploading}
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Title input */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Title (optional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter a title for this note"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            disabled={isUploading}
          />
        </div>

        {/* File info */}
        <div className="mb-4 text-sm text-gray-600">
          <p>
            <span className="font-medium">File:</span> {selectedFile.name}
          </p>
          <p>
            <span className="font-medium">Size:</span>{' '}
            {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
          </p>
        </div>

        {/* Progress bar */}
        {isUploading && (
          <div className="mb-4">
            <div className="flex justify-between text-sm text-gray-600 mb-1">
              <span>Uploading...</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary-600 h-2 rounded-full transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={handleClear}
            disabled={isUploading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleUpload}
            disabled={isUploading}
          >
            {isUploading ? (
              'Processing...'
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload & Process
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
