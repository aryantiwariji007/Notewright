'use client';

import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { formatDate } from '@/lib/utils';
import type { NoteListItem } from '@/types/note';
import { ExternalLink } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface DraggableNoteProps {
    note: NoteListItem;
}

export function DraggableNote({ note }: DraggableNoteProps) {
    const router = useRouter();
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
        id: `note-${note.id}`,
        data: {
            type: 'note',
            note: note,
        },
    });

    const style = transform ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        opacity: isDragging ? 0.3 : 1,
        zIndex: isDragging ? 50 : 1,
    } : undefined;

    const handleOpen = (e: React.MouseEvent) => {
        // Prevent event propagation to avoid conflicts
        e.stopPropagation();
        router.push(`/notes/${note.id}`);
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...listeners}
            {...attributes}
            className="p-4 bg-white border border-gray-100 rounded-2xl text-sm hover:border-primary-300 hover:shadow-md cursor-grab active:cursor-grabbing transition-all group relative overflow-hidden shrink-0 select-none"
        >
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-gray-100 group-hover:bg-primary-400 transition-colors" />

            <div className="flex justify-between items-start gap-2 min-w-0">
                <p className="font-semibold text-gray-800 truncate flex-1 min-w-0">{note.title || 'Untitled Note'}</p>
                <button
                    onClick={handleOpen}
                    onPointerDown={(e) => e.stopPropagation()} // Prevent drag start when clicking the button
                    className="p-1 -mt-1 -mr-1 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-primary-600 transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                    title="Open Note"
                >
                    <ExternalLink className="w-3.5 h-3.5" />
                </button>
            </div>

            <div className="flex items-center justify-between mt-2">
                <p className="text-[10px] text-gray-400 font-medium uppercase tracking-tighter">{formatDate(note.created_at)}</p>
                <div className="w-2 h-2 rounded-full bg-gray-200 group-hover:bg-primary-200" />
            </div>
        </div>
    );
}
