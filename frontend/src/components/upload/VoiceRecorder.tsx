'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Mic, Square, Upload, Trash2, Play, Pause } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

interface VoiceRecorderProps {
  onUpload: (file: File, title?: string) => Promise<void>;
  isUploading?: boolean;
  progress?: number;
}

export function VoiceRecorder({
  onUpload,
  isUploading = false,
  progress = 0,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [audioUrl]);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm',
      });

      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setRecordedBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);

        // Stop all tracks
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start(1000); // Collect data every second
      setIsRecording(true);
      setDuration(0);

      // Start duration timer
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);
    } catch (err) {
      console.error('Failed to start recording:', err);
      setError('Could not access microphone. Please allow microphone access.');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);

      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [isRecording]);

  const clearRecording = useCallback(() => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setRecordedBlob(null);
    setAudioUrl(null);
    setDuration(0);
    setTitle('');
    setIsPlaying(false);
  }, [audioUrl]);

  const togglePlayback = useCallback(() => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  }, [isPlaying]);

  const handleUpload = useCallback(async () => {
    if (!recordedBlob) return;

    const file = new File(
      [recordedBlob],
      `voice-note-${Date.now()}.webm`,
      { type: 'audio/webm' }
    );

    try {
      await onUpload(file, title);
      clearRecording();
    } catch (error) {
      console.error('Upload failed:', error);
    }
  }, [recordedBlob, title, onUpload, clearRecording]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <Card>
      <CardContent className="p-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {!recordedBlob ? (
          // Recording state
          <div className="text-center">
            <div
              className={cn(
                'w-24 h-24 mx-auto mb-4 rounded-full flex items-center justify-center transition-all',
                isRecording
                  ? 'bg-red-100 animate-pulse'
                  : 'bg-gray-100'
              )}
            >
              <Mic
                className={cn(
                  'w-12 h-12',
                  isRecording ? 'text-red-600' : 'text-gray-400'
                )}
              />
            </div>

            {isRecording && (
              <p className="text-2xl font-mono mb-4 text-gray-700">
                {formatDuration(duration)}
              </p>
            )}

            <div className="flex justify-center gap-3">
              {!isRecording ? (
                <>
                  <Button onClick={startRecording} disabled={isUploading}>
                    <Mic className="w-4 h-4 mr-2" />
                    Start Recording
                  </Button>
                  <input
                    key="audio-file-input"
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setRecordedBlob(file);
                        const url = URL.createObjectURL(file);
                        setAudioUrl(url);
                      }
                    }}
                  />
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Audio File
                  </Button>
                </>
              ) : (
                <Button onClick={stopRecording} variant="danger">
                  <Square className="w-4 h-4 mr-2" />
                  Stop Recording
                </Button>
              )}
            </div>

            <p className="mt-4 text-sm text-gray-500">
              Click to start recording or upload an existing audio file
            </p>
          </div>
        ) : (
          // Playback state
          <div>
            {/* Audio element */}
            <audio
              ref={audioRef}
              src={audioUrl!}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />

            {/* Playback controls */}
            <div className="flex items-center gap-4 mb-4 p-4 bg-gray-50 rounded-lg">
              <button
                onClick={togglePlayback}
                className="p-3 bg-primary-600 rounded-full text-white hover:bg-primary-700 transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6" />
                ) : (
                  <Play className="w-6 h-6" />
                )}
              </button>
              <div className="flex-1">
                <p className="font-medium text-gray-900">Voice Recording</p>
                <p className="text-sm text-gray-500">
                  Duration: {formatDuration(duration)}
                </p>
              </div>
              <button
                onClick={clearRecording}
                className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                disabled={isUploading}
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            {/* Title input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title (optional)
              </label>
              <input
                key="title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a title for this note"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                disabled={isUploading}
              />
            </div>

            {/* Progress bar */}
            {isUploading && (
              <div className="mb-4">
                <div className="flex justify-between text-sm text-gray-600 mb-1">
                  <span>Uploading & transcribing...</span>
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
                onClick={clearRecording}
                disabled={isUploading}
              >
                Discard
              </Button>
              <Button onClick={handleUpload} disabled={isUploading}>
                {isUploading ? (
                  'Processing...'
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    Upload & Transcribe
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
