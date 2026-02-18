'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileText, CheckSquare, Plus, AlertCircle, Trash2, X, Loader2, CheckCircle, PenLine } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useNotes } from '@/hooks/useNotes';
import { usePendingActionItems, useCreateActionItem, useDeleteActionItem, useUpdateActionItem } from '@/hooks/useActionItems';
import { formatDate, getPriorityColor, truncate } from '@/lib/utils';
import type { ActionItemPriority } from '@/types/note';
import { UrgentActionItemsModal } from '@/components/dashboard/UrgentActionItemsModal';

export default function DashboardPage() {
  const { data: notesData, isLoading: notesLoading } = useNotes(1, 15);
  const { data: actionItems, isLoading: actionsLoading } = usePendingActionItems(10);

  const createActionItem = useCreateActionItem();
  const deleteActionItem = useDeleteActionItem();
  const updateActionItem = useUpdateActionItem();

  const [isAddingTask, setIsAddingTask] = useState(false);
  const [taskContent, setTaskContent] = useState('');
  const [taskNoteId, setTaskNoteId] = useState('');
  const [taskPriority, setTaskPriority] = useState<ActionItemPriority>('medium');
  const [isUrgentModalOpen, setIsUrgentModalOpen] = useState(false);

  const handleAddTask = async () => {
    if (!taskContent.trim() || !taskNoteId) return;

    try {
      await createActionItem.mutateAsync({
        content: taskContent,
        note_id: taskNoteId,
        priority: taskPriority,
      });
      setTaskContent('');
      setTaskPriority('medium');
      setIsAddingTask(false);
    } catch (error) {
      console.error("Failed to add task", error);
    }
  };

  const handleComplete = (id: string) => {
    updateActionItem.mutate({ id, data: { status: 'completed' } });
  };

  const handleDelete = (id: string) => {
    if (confirm('Delete this action item?')) {
      deleteActionItem.mutate(id);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">Welcome to NoteWright</p>
        </div>
        <Link href="/notes/new">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            New Note
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card>
          <CardContent className="flex items-center py-6">
            <div className="p-3 bg-primary-100 rounded-lg">
              <FileText className="w-6 h-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Notes</p>
              <p className="text-2xl font-bold text-gray-900">
                {notesLoading ? '-' : notesData?.total || 0}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center py-6">
            <div className="p-3 bg-yellow-100 rounded-lg">
              <CheckSquare className="w-6 h-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Pending Actions</p>
              <p className="text-2xl font-bold text-gray-900">
                {actionsLoading ? '-' : actionItems?.total || 0}
              </p>
            </div>
          </CardContent>
        </Card>

        <div onClick={() => setIsUrgentModalOpen(true)} className="cursor-pointer transition-transform hover:scale-[1.02]">
          <UrgentItemsCard />
        </div>
      </div>

      {/* Recent Notes & Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Notes */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Recent Notes</h2>
              <Link href="/notes" className="text-sm text-primary-600 hover:text-primary-700">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {notesLoading ? (
              <div className="p-6 text-center text-gray-500">Loading...</div>
            ) : notesData?.items.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                No notes yet.{' '}
                <Link href="/notes/new" className="text-primary-600 hover:text-primary-700">
                  Create your first note
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-gray-200">
                {notesData?.items.map((note) => (
                  <li key={note.id}>
                    <Link
                      href={`/notes/${note.id}`}
                      className="block px-6 py-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-gray-900">
                          {note.title || 'Untitled'}
                        </p>
                        <Badge
                          variant={
                            note.processing_status === 'completed' ? 'success' :
                              note.processing_status === 'failed' ? 'error' : 'warning'
                          }
                        >
                          {note.processing_status}
                        </Badge>
                      </div>
                      {note.summary && (
                        <p className="mt-1 text-sm text-gray-600">
                          {truncate(note.summary, 100)}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-gray-500">
                        {formatDate(note.created_at)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Pending Action Items */}
        <Card className="flex flex-col h-full">
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Pending Actions</h2>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setIsAddingTask(!isAddingTask)} className="text-primary-600 hover:bg-primary-50">
                  {isAddingTask ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </Button>
                <Link href="/action-items" className="text-sm text-primary-600 hover:text-primary-700 self-center">
                  View all
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-hidden flex flex-col">
            {isAddingTask && (
              <div className="p-4 bg-gray-50 border-b border-gray-100 animate-in fade-in slide-in-from-top-2">
                <textarea
                  className="w-full p-2 border border-gray-300 rounded-md text-sm mb-3 focus:ring-2 focus:ring-primary-500 focus:outline-none focus:border-transparent resize-none"
                  placeholder="What needs to be done?"
                  rows={2}
                  value={taskContent}
                  onChange={(e) => setTaskContent(e.target.value)}
                  autoFocus
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  <select
                    className="text-sm border border-gray-300 rounded-md p-2 bg-white focus:ring-2 focus:ring-primary-500 focus:outline-none"
                    value={taskNoteId}
                    onChange={(e) => setTaskNoteId(e.target.value)}
                  >
                    <option value="">Link to Note (Required)</option>
                    {notesData?.items.map(note => (
                      <option key={note.id} value={note.id}>{truncate(note.title || 'Untitled', 40)}</option>
                    ))}
                  </select>

                  <select
                    className="text-sm border border-gray-300 rounded-md p-2 bg-white focus:ring-2 focus:ring-primary-500 focus:outline-none"
                    value={taskPriority}
                    onChange={(e: any) => setTaskPriority(e.target.value)}
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsAddingTask(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleAddTask}
                    disabled={!taskContent || !taskNoteId || createActionItem.isPending}
                  >
                    {createActionItem.isPending ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                    Add Task
                  </Button>
                </div>
              </div>
            )}

            {actionsLoading ? (
              <div className="p-6 text-center text-gray-500">Loading...</div>
            ) : actionItems?.total === 0 && !isAddingTask ? (
              <div className="p-6 text-center text-gray-500">
                No pending action items
              </div>
            ) : (
              <ul className="divide-y divide-gray-200 overflow-y-auto max-h-[500px]">
                {actionItems?.items.map((item) => (
                  <li key={item.id} className="px-6 py-4 group hover:bg-gray-50 transition-colors">
                    <div className="flex items-start gap-3">
                      {/* Tick/Cross Actions */}
                      <div className="flex flex-col gap-1 pt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleComplete(item.id)}
                          className="text-green-400 hover:text-green-600 hover:bg-green-50 rounded-full p-1 transition-colors"
                          title="Mark as done"
                        >
                          <CheckCircle className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-full p-1 transition-colors"
                          title="Delete"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-900 break-words font-medium">{item.content}</p>
                        <div className="mt-1.5 flex items-center gap-2 flex-wrap text-xs">
                          <Badge className={getPriorityColor(item.priority)} size="sm">
                            {item.priority}
                          </Badge>
                          {item.due_date && (
                            <span className="text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                              Due {formatDate(item.due_date)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <UrgentActionItemsModal
        isOpen={isUrgentModalOpen}
        onClose={() => setIsUrgentModalOpen(false)}
      />
    </div>
  );
}

function UrgentItemsCard() {
  const { data, isLoading } = usePendingActionItems(1, 'urgent');

  if (isLoading) {
    return (
      <Card>
        <CardContent className="h-full flex items-center justify-center min-h-[140px]">
          <div className="flex flex-col items-center gap-2 text-gray-400">
            <AlertCircle className="w-5 h-5 animate-pulse" />
            <span className="text-xs font-medium">Checking items...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const count = data?.total || 0;

  return (
    <Card className="overflow-hidden relative border-red-200 bg-red-50 hover:shadow-md transition-shadow h-full">
      {/* Background accent */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-red-100 to-transparent rounded-bl-full opacity-50" />

      <CardContent className="flex items-center py-6 relative">
        <div className="p-3 bg-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-red-800">Urgent Actions</p>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-bold text-red-900">{count}</h3>
            {count > 0 && <span className="text-xs font-medium text-red-600">Requires attention</span>}
          </div>
          <p className="text-xs text-red-400 mt-1">Click to view all</p>
        </div>
      </CardContent>
    </Card>
  );
}
