'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, FileText, Image, Mic, Layers, Save } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ImageUploader } from '@/components/upload/ImageUploader';
import { VoiceRecorder } from '@/components/upload/VoiceRecorder';
import { BatchUploader } from '@/components/upload/BatchUploader';
import { useCreateNote } from '@/hooks/useNotes';
import { useUploadNote, useUploadBatch } from '@/hooks/useUpload';
import { cn } from '@/lib/utils';

type InputMode = 'text' | 'image' | 'voice' | 'batch';

const modes = [
  { id: 'text' as const, label: 'Text', icon: FileText },
  { id: 'image' as const, label: 'Image', icon: Image },
  { id: 'voice' as const, label: 'Voice', icon: Mic },
  { id: 'batch' as const, label: 'Batch', icon: Layers },
];

export default function NewNotePage() {
  const router = useRouter();
  const [mode, setMode] = useState<InputMode>('text');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const createNote = useCreateNote();
  const {
    upload: uploadImage,
    isUploading: isUploadingImage,
    progress: imageProgress,
  } = useUploadNote();
  const {
    uploadBatch,
    isUploading: isUploadingBatch,
    progress: batchProgress,
  } = useUploadBatch();

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    try {
      const note = await createNote.mutateAsync({
        title: title || undefined,
        content,
      });
      router.push(`/notes/${note.id}`);
    } catch (error) {
      console.error('Failed to create note:', error);
    }
  };

  const handleImageUpload = async (file: File, imageTitle?: string, cropData?: any) => {
    try {
      const note = await uploadImage({ file, title: imageTitle || title || undefined, cropData });
      router.push(`/notes/${note.id}`);
    } catch (error) {
      console.error('Failed to upload image:', error);
    }
  };

  const handleVoiceUpload = async (file: File, voiceTitle?: string) => {
    try {
      const note = await uploadImage({ file, title: voiceTitle || title || undefined });
      router.push(`/notes/${note.id}`);
    } catch (error) {
      console.error('Failed to upload voice note:', error);
    }
  };

  const handleBatchUpload = async (files: File[], titlePrefix?: string) => {
    try {
      const notes = await uploadBatch({ files, titlePrefix });
      if (notes.length === 1) {
        router.push(`/notes/${notes[0].id}`);
      } else {
        router.push('/notes');
      }
    } catch (error) {
      console.error('Failed to upload batch:', error);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/notes">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">New Note</h1>
      </div>

      {/* Input Mode Selector */}
      <div className="flex gap-2 mb-6">
        {modes.map((m) => (
          <Button
            key={m.id}
            variant={mode === m.id ? 'primary' : 'outline'}
            onClick={() => setMode(m.id)}
            disabled={
              (m.id === 'image' && isUploadingImage) ||
              (m.id === 'batch' && isUploadingBatch)
            }
          >
            <m.icon className="w-4 h-4 mr-2" />
            {m.label}
          </Button>
        ))}
      </div>

      {/* Text Input Form */}
      {mode === 'text' && (
        <form onSubmit={handleTextSubmit}>
          <Card>
            <CardHeader>
              <input
                key="text-title-input"
                type="text"
                placeholder="Note title (optional)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xl font-semibold border-none outline-none placeholder-gray-400"
              />
            </CardHeader>
            <CardContent>
              <textarea
                key="text-content-input"
                placeholder="Start typing your note..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={15}
                className="w-full border-none outline-none resize-none placeholder-gray-400 text-gray-700"
                autoFocus
              />
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3 mt-6">
            <Link href="/notes">
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </Link>
            <Button
              type="submit"
              disabled={!content.trim() || createNote.isPending}
            >
              <Save className="w-4 h-4 mr-2" />
              {createNote.isPending ? 'Saving...' : 'Save Note'}
            </Button>
          </div>
        </form>
      )}

      {/* Image Upload */}
      {mode === 'image' && (
        <div>
          <p className="mb-4 text-gray-600">
            Upload a photo of your handwritten notes. The text will be
            automatically extracted using OCR.
          </p>
          <ImageUploader
            onUpload={handleImageUpload}
            isUploading={isUploadingImage}
            progress={imageProgress}
          />
        </div>
      )}

      {/* Voice Recording */}
      {mode === 'voice' && (
        <div>
          <p className="mb-4 text-gray-600">
            Record a voice note or upload an existing audio file. It will be
            automatically transcribed to text.
          </p>
          <VoiceRecorder
            onUpload={handleVoiceUpload}
            isUploading={isUploadingImage}
            progress={imageProgress}
          />
        </div>
      )}

      {/* Batch Upload */}
      {mode === 'batch' && (
        <div>
          <p className="mb-4 text-gray-600">
            Upload multiple pages at once. Each file will be processed and
            create a separate note.
          </p>
          <BatchUploader
            onUpload={handleBatchUpload}
            isUploading={isUploadingBatch}
            progress={batchProgress}
          />
        </div>
      )}
    </div>
  );
}
