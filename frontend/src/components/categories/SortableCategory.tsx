'use client';

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Category, CategoryTreeNode } from '@/lib/api';
import { CategoryItem } from './CategoryItem';

interface SortableCategoryProps {
    node: CategoryTreeNode;
    depth?: number;
    onEdit: (category: Category) => void;
    onDelete: (id: string) => void;
    onArchive: (category: Category) => void;
    onPin: (category: Category) => void;
    onAddNote: (categoryId: string) => void;
    onChat: (category: Category) => void;
    children?: React.ReactNode;
}

export function SortableCategory(props: SortableCategoryProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: props.node.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
        zIndex: isDragging ? 10 : 1,
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
            <CategoryItem
                node={props.node}
                depth={props.depth}
                onEdit={props.onEdit}
                onDelete={props.onDelete}
                onArchive={props.onArchive}
                onPin={props.onPin}
                onAddNote={props.onAddNote}
                onChat={props.onChat}
                renderChildren={() => props.children}
            />
        </div>
    );
}
