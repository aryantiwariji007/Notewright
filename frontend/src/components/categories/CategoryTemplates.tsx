'use client';

import {
    Users,
    Briefcase,
    Shield,
    List,
    Clock,
    Eye,
    CheckCircle,
    TrendingUp,
    Search,
    User,
    Layout,
    Plus,
    Loader2
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const templates = [
    {
        id: 'meeting_notes',
        name: 'Meeting Notes',
        description: 'Internal, Client, and Board meeting categories',
        icon: Users,
        color: 'bg-blue-50 text-blue-600',
        tags: ['Internal', 'Client', 'Board']
    },
    {
        id: 'sprint_planning',
        name: 'Sprint Planning',
        description: 'Kanban-style workflow categories',
        icon: Layout,
        color: 'bg-emerald-50 text-emerald-600',
        tags: ['Backlog', 'In Progress', 'Done']
    },
    {
        id: 'research',
        name: 'Research',
        description: 'Market, Competitor, and User research',
        icon: Search,
        color: 'bg-purple-50 text-purple-600',
        tags: ['Market', 'Competitor', 'User']
    }
];

interface CategoryTemplatesProps {
    onApply: (templateId: string) => void;
    isLoading?: boolean;
}

export function CategoryTemplates({ onApply, isLoading }: CategoryTemplatesProps) {
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Templates</h2>
            </div>
            <div className="grid grid-cols-1 gap-4">
                {templates.map((template) => (
                    <Card key={template.id} className="group hover:border-primary-300 transition-all">
                        <CardContent className="p-4">
                            <div className="flex items-start gap-3">
                                <div className={cn("p-2 rounded-lg", template.color)}>
                                    <template.icon className="w-5 h-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="text-sm font-semibold text-gray-900">{template.name}</h3>
                                    <p className="text-xs text-gray-500 mt-1">{template.description}</p>
                                    <div className="flex flex-wrap gap-1 mt-2">
                                        {template.tags.map(tag => (
                                            <span key={tag} className="text-[10px] bg-gray-50 text-gray-400 px-1.5 py-0.5 rounded border border-gray-100 italic">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => onApply(template.id)}
                                    disabled={isLoading}
                                >
                                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
