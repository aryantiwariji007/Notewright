'use client';

import Link from 'next/link';
import { FileText, Image, Mic, Layers, CheckSquare, Tag, MessageSquare } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate, getNoteTypeLabel, truncate } from '@/lib/utils';
import type { NoteListItem } from '@/types/note';

function getStatusVariant(status: string): 'success' | 'error' | 'info' | 'warning' | 'default' {
  switch (status) {
    case 'completed':
      return 'success';
    case 'failed':
      return 'error';
    case 'processing':
      return 'info';
    case 'awaiting_context':
      return 'warning';
    default:
      return 'warning';
  }
}

function getStatusLabel(status: string): string {
  if (status === 'awaiting_context') {
    return 'needs context';
  }
  return status;
}

interface NoteCardProps {
  note: NoteListItem;
}

function SourceIcon({ sourceType }: { sourceType: string }) {
  switch (sourceType) {
    case 'image':
      return <Image className="w-4 h-4" />;
    case 'voice':
      return <Mic className="w-4 h-4" />;
    case 'batch':
      return <Layers className="w-4 h-4" />;
    default:
      return <FileText className="w-4 h-4" />;
  }
}

export function NoteCard({ note }: NoteCardProps) {
  return (
    <Link href={`/notes/${note.id}`}>
      <Card className="hover:border-primary-300 hover:shadow-md transition-all cursor-pointer">
        <CardContent className="py-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2 text-gray-500">
              <SourceIcon sourceType={note.source_type} />
              <span className="text-xs uppercase">{note.source_type}</span>
            </div>
            <Badge variant={getStatusVariant(note.processing_status)}>
              {getStatusLabel(note.processing_status)}
            </Badge>
          </div>

          <h3 className="mt-2 font-semibold text-gray-900">
            {note.title || 'Untitled Note'}
          </h3>

          {note.summary && (
            <p className="mt-1 text-sm text-gray-600">
              {truncate(note.summary, 150)}
            </p>
          )}

          {/* Labels */}
          {note.note_metadata?.labels && note.note_metadata.labels.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {note.note_metadata.labels.slice(0, 3).map((label, index) => (
                <Badge key={index} variant="primary" className="text-xs py-0 px-1.5">
                  <Tag className="w-2.5 h-2.5 mr-0.5" />
                  {label}
                </Badge>
              ))}
              {note.note_metadata.labels.length > 3 && (
                <Badge variant="default" className="text-xs py-0 px-1.5">
                  +{note.note_metadata.labels.length - 3}
                </Badge>
              )}
            </div>
          )}

          {/* Categories */}
          {note.categories && note.categories.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {note.categories.slice(0, 3).map((cat) => (
                <Badge
                  key={cat.id}
                  variant="outline"
                  className="text-xs py-0 px-1.5"
                  style={{ backgroundColor: `${cat.color}15`, color: cat.color || '#3b82f6', borderColor: `${cat.color}30` }}
                >
                  {cat.name}
                </Badge>
              ))}
              {note.categories.length > 3 && (
                <Badge variant="default" className="text-xs py-0 px-1.5">
                  +{note.categories.length - 3}
                </Badge>
              )}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
            <div className="flex items-center gap-3">
              {note.note_type && (
                <Badge variant="default">{getNoteTypeLabel(note.note_type)}</Badge>
              )}
              {note.action_item_count > 0 && (
                <span className="flex items-center gap-1">
                  <CheckSquare className="w-3 h-3" />
                  {note.action_item_count} action{note.action_item_count !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <span>{formatDate(note.note_date || note.created_at)}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
