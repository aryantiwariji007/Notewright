'use client';

import Link from 'next/link';
import { FileText, CheckSquare, Plus, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useNotes } from '@/hooks/useNotes';
import { usePendingActionItems } from '@/hooks/useActionItems';
import { formatDate, getStatusColor, getPriorityColor, truncate } from '@/lib/utils';

export default function DashboardPage() {
  const { data: notesData, isLoading: notesLoading } = useNotes(1, 5);
  const { data: actionItems, isLoading: actionsLoading } = usePendingActionItems(5);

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

        {/* Urgent Actions Visualization */}
        <UrgentItemsCard />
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
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Pending Actions</h2>
              <Link href="/action-items" className="text-sm text-primary-600 hover:text-primary-700">
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {actionsLoading ? (
              <div className="p-6 text-center text-gray-500">Loading...</div>
            ) : actionItems?.total === 0 ? (
              <div className="p-6 text-center text-gray-500">
                No pending action items
              </div>
            ) : (
              <ul className="divide-y divide-gray-200">
                {actionItems?.items.map((item) => (
                  <li key={item.id} className="px-6 py-4">
                    <div className="flex items-start">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 text-primary-600 rounded border-gray-300"
                      />
                      <div className="ml-3 flex-1">
                        <p className="text-sm text-gray-900">{item.content}</p>
                        <div className="mt-1 flex items-center gap-2">
                          <Badge className={getPriorityColor(item.priority)}>
                            {item.priority}
                          </Badge>
                          {item.due_date && (
                            <span className="text-xs text-gray-500">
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
    <Card className="overflow-hidden relative border-red-200 bg-red-50">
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
        </div>
      </CardContent>
    </Card>
  );
}
