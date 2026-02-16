'use client';

import { ActionItemPriority } from '@/types/note';
import { getPriorityColor } from '@/lib/utils';
import { useUpdateActionItem } from '@/hooks/useActionItems';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';

interface PrioritySelectProps {
    actionItemId: string;
    currentPriority: ActionItemPriority;
}

export function PrioritySelect({ actionItemId, currentPriority }: PrioritySelectProps) {
    const updateActionItem = useUpdateActionItem();
    const [isUpdating, setIsUpdating] = useState(false);

    const handleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newPriority = e.target.value as ActionItemPriority;
        if (newPriority === currentPriority) return;

        setIsUpdating(true);
        try {
            await updateActionItem.mutateAsync({
                id: actionItemId,
                data: { priority: newPriority }
            });
        } catch (error) {
            console.error('Failed to update priority:', error);
        } finally {
            setIsUpdating(false);
        }
    };

    const priorities: { value: ActionItemPriority; label: string }[] = [
        { value: 'urgent', label: 'Urgent' },
        { value: 'high', label: 'High' },
        { value: 'medium', label: 'Medium' },
        { value: 'low', label: 'Low' },
    ];

    return (
        <div className="relative inline-flex items-center">
            <select
                value={currentPriority}
                onChange={handleChange}
                disabled={isUpdating}
                className={`
                    appearance-none pl-2 pr-6 py-0.5 rounded text-xs font-semibold uppercase tracking-wider border-none cursor-pointer focus:ring-2 focus:ring-offset-1 transition-all
                    ${getPriorityColor(currentPriority)}
                    disabled:opacity-50 disabled:cursor-not-allowed
                `}
            >
                {priorities.map((p) => (
                    <option key={p.value} value={p.value} className="bg-white text-gray-900 normal-case">
                        {p.label}
                    </option>
                ))}
            </select>
            {isUpdating ? (
                <Loader2 className="absolute right-1 w-3 h-3 animate-spin text-current opacity-70" />
            ) : (
                <div className="absolute right-1 pointer-events-none opacity-70">
                    <svg className="w-3 h-3 fill-current" viewBox="0 0 20 20">
                        <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
                    </svg>
                </div>
            )}
        </div>
    );
}
