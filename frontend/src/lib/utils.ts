import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO } from 'date-fns';

/**
 * Combine tailwind classes with merge capability
 */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

/**
 * Format date string to human readable format
 */
export function formatDate(dateStr: string | Date | null | undefined): string {
    if (!dateStr) return '';

    try {
        const date = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr;
        return format(date, 'MMM d, yyyy');
    } catch (error) {
        console.error('Error formatting date:', error);
        return typeof dateStr === 'string' ? dateStr : '';
    }
}

/**
 * Format date-time string to human readable format
 */
export function formatDateTime(dateStr: string | Date | null | undefined): string {
    if (!dateStr) return '';

    try {
        const date = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr;
        return format(date, 'MMM d, yyyy HH:mm');
    } catch (error) {
        console.error('Error formatting datetime:', error);
        return typeof dateStr === 'string' ? dateStr : '';
    }
}

/**
 * Truncate long strings
 */
export function truncate(text: string | null | undefined, length: number): string {
    if (!text) return '';
    if (text.length <= length) return text;
    return text.slice(0, length) + '...';
}

/**
 * Get color based on status
 */
export function getStatusColor(status: string): string {
    switch (status.toLowerCase()) {
        case 'completed':
        case 'success':
            return 'green';
        case 'failed':
        case 'error':
            return 'red';
        case 'processing':
        case 'warning':
            return 'orange';
        case 'pending':
            return 'blue';
        default:
            return 'gray';
    }
}

/**
 * Get human readable label for note type
 */
export function getNoteTypeLabel(type: string | null | undefined): string {
    if (!type) return 'General';

    const labels: Record<string, string> = {
        meeting: 'Meeting',
        idea: 'Idea',
        feature_request: 'Feature Request',
        general: 'General',
    };

    return labels[type.toLowerCase()] || type;
}

/**
 * Get color classes for priority badges
 */
export function getPriorityColor(priority: string): string {
    switch (priority.toLowerCase()) {
        case 'urgent':
            return 'bg-purple-100 text-purple-800 border-purple-200';
        case 'high':
            return 'bg-red-100 text-red-800 border-red-200';
        case 'medium':
            return 'bg-amber-100 text-amber-800 border-amber-200';
        case 'low':
            return 'bg-emerald-100 text-emerald-800 border-emerald-200';
        default:
            return 'bg-gray-100 text-gray-800 border-gray-200';
    }
}
