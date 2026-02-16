'use client';

import { CheckSquare, Clock, AlertCircle, Check, X, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PrioritySelect } from '@/components/notes/PrioritySelect';
import { usePendingActionItems, useUpdateActionItem } from '@/hooks/useActionItems';
import { formatDate, getPriorityColor } from '@/lib/utils';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';

export default function ActionItemsPage() {
  const { data: actionItems, isLoading, error } = usePendingActionItems(100);
  const updateActionItem = useUpdateActionItem();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const handleToggle = async (id: string, currentStatus: string) => {
    // If we're already confirming this item, do nothing (waiting for user input)
    // The UI handles the confirm/cancel actions
    if (confirmingId === id) return;

    // Start confirmation for this item
    setConfirmingId(id);
  };

  const confirmToggle = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    await updateActionItem.mutateAsync({ id, data: { status: newStatus } });
    setConfirmingId(null);
  };

  const cancelToggle = () => {
    setConfirmingId(null);
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Action Items</h1>
        <p className="text-gray-600">
          {actionItems ? `${actionItems.total} pending items` : 'Loading...'}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-12 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-red-400 mb-4" />
            <p className="text-red-600">Error loading action items</p>
          </CardContent>
        </Card>
      ) : actionItems?.total === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CheckSquare className="w-12 h-12 mx-auto text-green-400 mb-4" />
            <p className="text-gray-600">No pending action items</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y divide-gray-200">
              {actionItems?.items.map((item) => (
                <li key={item.id} className={`px-6 py-4 hover:bg-gray-50 transition-colors ${confirmingId === item.id ? 'bg-blue-50/50' : ''}`}>
                  <div className="flex items-start gap-3">
                    <div className="pt-1">
                      {updateActionItem.isPending && confirmingId === item.id ? (
                        <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />
                      ) : confirmingId === item.id ? (
                        <div className="flex items-center gap-1 animate-in fade-in zoom-in duration-200">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => confirmToggle(item.id, item.status)}
                            className="h-6 w-6 p-0 rounded-full bg-green-500 hover:bg-green-600 focus:ring-green-400"
                            title="Confirm Complete"
                          >
                            <Check className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={cancelToggle}
                            className="h-6 w-6 p-0 rounded-full hover:bg-red-100 text-red-500"
                            title="Cancel"
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      ) : (
                        <input
                          type="checkbox"
                          checked={item.status === 'completed'}
                          onChange={() => handleToggle(item.id, item.status)}
                          className="h-5 w-5 text-primary-600 rounded border-gray-300 cursor-pointer focus:ring-primary-500"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-4">
                        <p
                          className={`text-gray-900 font-medium ${item.status === 'completed' ? 'line-through text-gray-500' : ''
                            }`}
                        >
                          {item.content}
                        </p>
                        {confirmingId === item.id && (
                          <span className="text-xs font-medium text-primary-600 bg-primary-50 px-2 py-1 rounded-full whitespace-nowrap">
                            Mark as done?
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-center gap-3 flex-wrap">
                        <PrioritySelect
                          actionItemId={item.id}
                          currentPriority={item.priority}
                        />
                        {item.assignee && (
                          <span className="text-sm text-gray-500">
                            Assigned to: {item.assignee}
                          </span>
                        )}
                        {item.due_date && (
                          <span className="flex items-center gap-1 text-sm text-gray-500">
                            <Clock className="w-4 h-4" />
                            Due: {formatDate(item.due_date)}
                          </span>
                        )}
                        <Link
                          href={`/notes/${item.note_id}`}
                          className="text-sm text-primary-600 hover:text-primary-700 font-medium ml-auto sm:ml-0"
                        >
                          View note
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
