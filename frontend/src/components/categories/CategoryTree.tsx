'use client';

import React, { useState } from 'react';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragOverlay,
    defaultDropAnimationSideEffects,
    type DragStartEvent,
    type DragEndEvent,
    type DragOverEvent,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Category, CategoryTreeNode } from '@/lib/api';
import { CategoryItem } from './CategoryItem';
import { SortableCategory } from './SortableCategory';

interface CategoryTreeProps {
    categories: CategoryTreeNode[];
    onReorder: (id: string, newPosition: number, newParentId?: string | null) => void;
    onEdit: (category: Category) => void;
    onDelete: (id: string) => void;
    onArchive: (category: Category) => void;
    onPin: (category: Category) => void;
    onAddNote: (categoryId: string) => void;
    onChat: (category: Category) => void;
    onNoteDrop?: (noteId: string, categoryId: string) => void;
}

export function CategoryTree({
    categories,
    onReorder,
    onEdit,
    onDelete,
    onArchive,
    onPin,
    onAddNote,
    onChat,
    onNoteDrop
}: CategoryTreeProps) {
    const [activeId, setActiveId] = useState<string | null>(null);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    function handleDragStart(event: DragStartEvent) {
        setActiveId(event.active.id as string);
    }

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event;

        if (!over) {
            setActiveId(null);
            return;
        }

        // Handle Note Drop onto Category
        if (active.data.current?.type === 'note' && over.data.current?.type === 'category') {
            const noteId = (active.id as string).replace('note-', '');
            const categoryId = over.data.current.category.id;

            if (onNoteDrop) {
                onNoteDrop(noteId, categoryId);
            }
            setActiveId(null);
            return;
        }

        if (active.id !== over.id) {
            // Find positions and parents
            const findNode = (nodes: CategoryTreeNode[], id: string): { node: CategoryTreeNode, index: number, parent: CategoryTreeNode | null } | null => {
                for (let i = 0; i < nodes.length; i++) {
                    if (nodes[i].id === id) return { node: nodes[i], index: i, parent: null };
                    if (nodes[i].children) {
                        const found = findNode(nodes[i].children, id);
                        if (found) return { ...found, parent: found.parent || nodes[i] };
                    }
                }
                return null;
            };

            const activeNode = findNode(categories, active.id as string);
            const overNode = findNode(categories, over.id as string);

            if (activeNode && overNode) {
                onReorder(activeNode.node.id, overNode.index, overNode.parent?.id);
            }
        }

        setActiveId(null);
    }

    const renderSortableNodes = (nodes: CategoryTreeNode[], depth = 0) => {
        return (
            <SortableContext items={nodes.map(n => n.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                    {nodes.map((node) => (
                        <SortableCategory
                            key={node.id}
                            node={node}
                            depth={depth}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            onArchive={onArchive}
                            onPin={onPin}
                            onAddNote={onAddNote}
                            onChat={onChat}
                        >
                            {node.children && node.children.length > 0 && renderSortableNodes(node.children, depth + 1)}
                        </SortableCategory>
                    ))}
                </div>
            </SortableContext>
        );
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
        >
            {renderSortableNodes(categories)}

            <DragOverlay dropAnimation={{
                sideEffects: defaultDropAnimationSideEffects({
                    styles: {
                        active: {
                            opacity: '0.5',
                        },
                    },
                }),
            }}>
                {activeId ? (
                    <div className="opacity-80 grayscale">
                        {/* Find the node to show in overlay */}
                        {(() => {
                            const findCategory = (nodes: CategoryTreeNode[], id: string): CategoryTreeNode | undefined => {
                                for (const node of nodes) {
                                    if (node.id === id) return node;
                                    if (node.children) {
                                        const found = findCategory(node.children, id);
                                        if (found) return found;
                                    }
                                }
                            };
                            const node = findCategory(categories, activeId);
                            return node ? (
                                <CategoryItem
                                    node={node}
                                    onEdit={() => { }}
                                    onDelete={() => { }}
                                    onArchive={() => { }}
                                    onPin={() => { }}
                                    onAddNote={() => { }}
                                    onChat={() => { }}
                                    renderChildren={() => null}
                                />
                            ) : null;
                        })()}
                    </div>
                ) : null}
            </DragOverlay>
        </DndContext>
    );
}
