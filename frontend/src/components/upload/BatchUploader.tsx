'use client';

import { useState, useCallback } from 'react';
import { X, Upload, FileImage, FileAudio, FileText, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { UploadZone, ACCEPT_ALL } from './UploadZone';
import { cn } from '@/lib/utils';

interface BatchUploaderProps {
  onUpload: (files: File[], titlePrefix?: string) => Promise<void>;
  isUploading?: boolean;
  progress?: number;
}

export function BatchUploader({
  onUpload,
  isUploading = false,
  progress = 0,
}: BatchUploaderProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [titlePrefix, setTitlePrefix] = useState('');

  const handleFilesSelected = useCallback((selectedFiles: File[]) => {
    setFiles((prev) => {
      const newFiles = [...prev, ...selectedFiles];
      // Limit to 20 files
      return newFiles.slice(0, 20);
    });
  }, []);

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearAll = useCallback(() => {
    setFiles([]);
    setTitlePrefix('');
  }, []);

  const handleUpload = useCallback(async () => {
    if (files.length === 0) return;

    try {
      await onUpload(files, titlePrefix || undefined);
      clearAll();
    } catch (error) {
      console.error('Batch upload failed:', error);
    }
  }, [files, titlePrefix, onUpload, clearAll]);

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) {
      return <FileImage className="w-5 h-5 text-blue-500" />;
    }
    if (file.type === 'application/pdf') {
      return <FileText className="w-5 h-5 text-red-500" />;
    }
    return <FileAudio className="w-5 h-5 text-purple-500" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-4">
      {/* Upload zone */}
      <UploadZone
        onFilesSelected={handleFilesSelected}
        accept={ACCEPT_ALL}
        multiple={true}
        maxFiles={20 - files.length}
        disabled={isUploading || files.length >= 20}
      />

      {/* Selected files list */}
      {files.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-gray-900">
                Selected Files ({files.length}/20)
              </h3>
              <button
                onClick={clearAll}
                className="text-sm text-red-600 hover:text-red-700"
                disabled={isUploading}
              >
                Clear all
              </button>
            </div>

            {/* Title prefix input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title Prefix (optional)
              </label>
              <input
                type="text"
                value={titlePrefix}
                onChange={(e) => setTitlePrefix(e.target.value)}
                placeholder="e.g., 'Meeting Notes' → 'Meeting Notes - Page 1'"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                disabled={isUploading}
              />
            </div>

            {/* File list */}
            <ul className="space-y-2 max-h-60 overflow-y-auto mb-4">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between p-2 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {getFileIcon(file)}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {file.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeFile(index)}
                    className="p-1 text-gray-400 hover:text-red-600 transition-colors flex-shrink-0"
                    disabled={isUploading}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>

            {/* Progress bar */}
            {isUploading && (
              <div className="mb-4">
                <div className="flex justify-between text-sm text-gray-600 mb-1">
                  <span>Processing files...</span>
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
                onClick={clearAll}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button onClick={handleUpload} disabled={isUploading}>
                {isUploading ? (
                  'Processing...'
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    Upload {files.length} File{files.length !== 1 ? 's' : ''}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
