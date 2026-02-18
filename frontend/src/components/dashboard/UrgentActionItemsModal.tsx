'use client';

import { usePendingActionItems, useUpdateActionItem, useDeleteActionItem } from '@/hooks/useActionItems';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { X, CheckCircle, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { formatDate, getPriorityColor } from '@/lib/utils';
import Link from 'next/link';

interface UrgentActionItemsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function UrgentActionItemsModal({ isOpen, onClose }: UrgentActionItemsModalProps) {
    const { data: actionItems, isLoading } = usePendingActionItems(100, 'urgent');
    const updateActionItem = useUpdateActionItem();
    const deleteActionItem = useDeleteActionItem();

    if (!isOpen) return null;

    const handleComplete = (id: string) => {
        updateActionItem.mutate({ id, data: { status: 'completed' } });
    };

    const handleDelete = (id: string) => {
        if (confirm('Delete this urgent action item?')) {
            deleteActionItem.mutate(id);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-2xl bg-white rounded-xl shadow-2xl max-h-[80vh] flex flex-col">
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-red-100 rounded-lg text-red-600">
                            <AlertCircle className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">Urgent Action Items</h2>
                            <p className="text-sm text-gray-500">
                                {isLoading ? 'Loading...' : `${actionItems?.total || 0} items requiring immediate attention`}
                            </p>
                        </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={onClose} className="rounded-full h-8 w-8 p-0">
                        <X className="w-5 h-5" />
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-0">
                    {isLoading ? (
                        <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                            <Loader2 className="w-8 h-8 animate-spin mb-2" />
                            <p>Loading urgent items...</p>
                        </div>
                    ) : actionItems?.total === 0 ? (
                        <div className="p-12 text-center text-gray-500">
                            <CheckCircle className="w-12 h-12 mx-auto text-green-400 mb-4" />
                            <p className="text-lg font-medium text-gray-900">All caught up!</p>
                            <p className="text-sm">No urgent action items found.</p>
                        </div>
                    ) : (
                        <ul className="divide-y divide-gray-100">
                            {actionItems?.items.map((item) => (
                                <li key={item.id} className="p-4 hover:bg-gray-50 transition-colors group">
                                    <div className="flex items-start gap-3">
                                        <div className="flex-shrink-0 flex flex-col gap-1 pt-1 opacity-100 transition-opacity">
                                            <button
                                                onClick={() => handleComplete(item.id)}
                                                className="w-6 h-6 rounded-full border border-green-200 flex items-center justify-center text-green-600 hover:bg-green-500 hover:text-white hover:border-green-500 transition-all shadow-sm"
                                                title="Mark as completed"
                                            >
                                                <CheckCircle className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(item.id)}
                                                className="w-6 h-6 rounded-full border border-red-200 flex items-center justify-center text-red-500 hover:bg-red-500 hover:text-white hover:border-red-500 transition-all shadow-sm"
                                                title="Delete item"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <p className="text-base font-medium text-gray-900 leading-snug">{item.content}</p>
                                            <div className="mt-2 flex items-center gap-2 flex-wrap text-xs text-gray-500">
                                                <Badge className={getPriorityColor(item.priority)}>
                                                    {item.priority}
                                                </Badge>
                                                {item.due_date && (
                                                    <span className="font-medium">
                                                        Due {formatDate(item.due_date)}
                                                    </span>
                                                )}
                                                <span className="text-gray-300">|</span>
                                                <Link href={`/notes/${item.note_id}`} className="text-primary-600 hover:underline">
                                                    View Context
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="p-4 border-t border-gray-100 bg-gray-50 rounded-b-xl flex justify-end">
                    <Button onClick={onClose}>Close</Button>
                </div>
            </div>
        </div>
    );
}
