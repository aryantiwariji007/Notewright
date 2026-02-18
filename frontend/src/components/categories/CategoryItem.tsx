'use client';

import {
    Tag,
    Edit2,
    Trash2,
    ChevronRight,
    ChevronDown,
    FileText,
    CheckSquare,
    MoreVertical,
    Pin,
    Archive,
    Palette,
    FilePlus,
    MessageCircle
} from 'lucide-react';
import { Category, CategoryTreeNode } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { cn, formatDate } from '@/lib/utils';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DraggableNote } from './DraggableNote';

import { useDroppable } from '@dnd-kit/core';

interface CategoryItemProps {
    node: CategoryTreeNode;
    depth?: number;
    onEdit: (category: Category) => void;
    onDelete: (id: string) => void;
    onArchive: (category: Category) => void;
    onPin: (category: Category) => void;
    onAddNote: (categoryId: string) => void;
    onChat: (category: Category) => void;
    renderChildren: (children: CategoryTreeNode[], depth: number) => React.ReactNode;
}

export function CategoryItem({
    node,
    depth = 0,
    onEdit,
    onDelete,
    onArchive,
    onPin,
    onAddNote,
    onChat,
    renderChildren
}: CategoryItemProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const hasChildren = node.children && node.children.length > 0;
    const hasNotes = node.notes && node.notes.length > 0;
    const hasActionItems = node.action_items && node.action_items.length > 0;
    const hasContent = hasChildren || hasNotes || hasActionItems;

    const { setNodeRef, isOver } = useDroppable({
        id: `droppable-${node.id}`,
        data: {
            type: 'category',
            category: node
        }
    });

    return (
        <div className="space-y-1">
            <motion.div
                ref={setNodeRef}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                    "group flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-white hover:border-primary-200 hover:shadow-sm transition-all relative overflow-hidden",
                    node.is_archived && "opacity-60 grayscale",
                    isOver && "ring-2 ring-primary-400 ring-offset-2 bg-primary-50 border-primary-300 scale-[1.02] shadow-lg z-10"
                )}
                style={{ marginLeft: `${depth * 1.5}rem` }}
            >
                {isOver && (
                    <div className="absolute inset-0 bg-primary-500/5 backdrop-blur-[1px] flex items-center justify-center">
                        <p className="text-[10px] font-black text-primary-600 uppercase tracking-widest bg-white/90 px-3 py-1 rounded-full shadow-sm">Drop to Assign</p>
                    </div>
                )}
                {/* Color accent bar */}
                <div
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: node.color || '#3b82f6' }}
                />

                <div className="flex items-center gap-3 min-w-0">
                    {hasContent ? (
                        <button
                            onClick={() => setIsExpanded(!isExpanded)}
                            className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                    ) : (
                        <div className="w-6" />
                    )}

                    <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${node.color}15`, color: node.color || '#3b82f6' }}
                    >
                        <Tag className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-900 truncate">{node.name}</h3>
                            {node.is_archived && <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">Archived</span>}
                        </div>

                        <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500">
                            {node.note_count > 0 && (
                                <span className="flex items-center gap-1">
                                    <FileText className="w-3 h-3" />
                                    {node.note_count}
                                </span>
                            )}
                            {node.action_item_count > 0 && (
                                <span className="flex items-center gap-1">
                                    <CheckSquare className="w-3 h-3" />
                                    {node.action_item_count}
                                </span>
                            )}
                            <span className="truncate">Updated {formatDate(node.updated_at)}</span>
                        </div>
                    </div>
                </div>

                {/* Inline Quick Actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
                    <Button
                        variant="ghost"
                        className="p-1.5 h-auto hover:bg-primary-50 hover:text-primary-600 rounded-lg"
                        title="Add Document"
                        onClick={(e) => {
                            e.stopPropagation();
                            onAddNote(node.id);
                        }}
                    >
                        <FilePlus className="w-4 h-4" />
                    </Button>
                    <Button
                        variant="ghost"
                        className="p-1.5 h-auto hover:bg-indigo-50 hover:text-indigo-600 rounded-lg"
                        title="Chat Context"
                        onClick={(e) => {
                            e.stopPropagation();
                            onChat(node);
                        }}
                    >
                        <MessageCircle className="w-4 h-4" />
                    </Button>
                    <Button
                        variant="ghost"
                        className="p-1.5 h-auto hover:bg-primary-50 hover:text-primary-600 rounded-lg"
                        title="Edit"
                        onClick={(e) => {
                            e.stopPropagation();
                            onEdit(node);
                        }}
                    >
                        <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                        variant="ghost"
                        className="p-1.5 h-auto hover:bg-red-50 hover:text-red-600 rounded-lg"
                        title="Delete"
                        onClick={() => onDelete(node.id)}
                    >
                        <Trash2 className="w-4 h-4" />
                    </Button>
                </div>
            </motion.div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden border-l border-gray-100 ml-4 pl-1 space-y-2"
                    >
                        {/* Render Action Items */}
                        {node.action_items && node.action_items.length > 0 && (
                            <div className="py-2 pl-4 space-y-2">
                                <div className="flex items-center gap-2 px-1 mb-1">
                                    <CheckSquare className="w-3.5 h-3.5 text-gray-400" />
                                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Tasks</h4>
                                </div>
                                {node.action_items.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center gap-3 p-3 bg-white border border-gray-50 rounded-xl hover:border-gray-200 transition-all group"
                                    >
                                        <div className={cn(
                                            "w-2 h-2 rounded-full",
                                            item.status === 'completed' ? "bg-green-500" : "bg-gray-300"
                                        )} />
                                        <div className="flex-1 min-w-0">
                                            <p className={cn(
                                                "text-xs font-semibold text-gray-700 truncate",
                                                item.status === 'completed' && "line-through text-gray-400"
                                            )}>
                                                {item.content}
                                            </p>
                                        </div>
                                        <div className={cn(
                                            "px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-tighter shadow-sm",
                                            item.priority === 'urgent' ? "bg-red-100 text-red-600" :
                                                item.priority === 'high' ? "bg-orange-100 text-orange-600" :
                                                    item.priority === 'medium' ? "bg-blue-100 text-blue-600" :
                                                        "bg-gray-100 text-gray-600"
                                        )}>
                                            {item.priority}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Render Notes */}
                        {hasNotes && (
                            <div className="py-2 pl-4 space-y-2">
                                <div className="flex items-center gap-2 px-1 mb-1">
                                    <FileText className="w-3.5 h-3.5 text-gray-400" />
                                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Documents</h4>
                                </div>
                                {node.notes.map((note) => (
                                    <DraggableNote key={note.id} note={note as any} />
                                ))}
                            </div>
                        )}

                        {/* Render Children Categories */}
                        {hasChildren && renderChildren(node.children, depth + 1)}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
