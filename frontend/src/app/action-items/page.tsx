'use client';

import { CheckSquare, Clock, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PrioritySelect } from '@/components/notes/PrioritySelect';
import { usePendingActionItems, useUpdateActionItem } from '@/hooks/useActionItems';
import { formatDate, getPriorityColor } from '@/lib/utils';
import Link from 'next/link';

export default function ActionItemsPage() {
  const { data: actionItems, isLoading, error } = usePendingActionItems(100);
  const updateActionItem = useUpdateActionItem();

  const handleToggle = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    await updateActionItem.mutateAsync({ id, data: { status: newStatus } });
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Action Items</h1>
        <p className="text-gray-600">
          {actionItems ? `${actionItems.length} pending items` : 'Loading...'}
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
      ) : actionItems?.length === 0 ? (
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
              {actionItems?.map((item) => (
                <li key={item.id} className="px-6 py-4 hover:bg-gray-50">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={item.status === 'completed'}
                      onChange={() => handleToggle(item.id, item.status)}
                      className="mt-1 h-5 w-5 text-primary-600 rounded border-gray-300 cursor-pointer"
                    />
                    <div className="flex-1">
                      <p
                        className={`text-gray-900 ${item.status === 'completed' ? 'line-through text-gray-500' : ''
                          }`}
                      >
                        {item.content}
                      </p>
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
                          className="text-sm text-primary-600 hover:text-primary-700"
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
