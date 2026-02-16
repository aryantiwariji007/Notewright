
import { useState, useEffect } from 'react';
import { Webhook, webhooksApi, WebhookCreateInput } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Plus, Trash2, Globe, Activity, Check, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils'; // Assuming cn utility is available based on previous files

interface WebhookListProps {
    className?: string;
}

export function WebhookList({ className }: WebhookListProps) {
    const [webhooks, setWebhooks] = useState<Webhook[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form state
    const [url, setUrl] = useState('');
    const [description, setDescription] = useState('');
    const [secret, setSecret] = useState('');
    const [selectedEvents, setSelectedEvents] = useState<string[]>(['note.created']);
    const [submitting, setSubmitting] = useState(false);

    const AVAILABLE_EVENTS = [
        { id: 'note.created', label: 'Note Created' },
        { id: 'note.updated', label: 'Note Updated' },
        { id: 'action_item.updated', label: 'Action Item Updated' },
    ];

    const fetchWebhooks = async () => {
        try {
            setLoading(true);
            const data = await webhooksApi.list();
            setWebhooks(data);
            setError(null);
        } catch (err) {
            setError('Failed to load webhooks');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchWebhooks();
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!url) return;

        try {
            setSubmitting(true);
            const payload: WebhookCreateInput = {
                url,
                description: description || undefined,
                secret: secret || undefined,
                events: selectedEvents,
                is_active: true
            };
            await webhooksApi.create(payload);
            await fetchWebhooks();
            resetForm();
        } catch (err) {
            setError('Failed to create webhook');
            console.error(err);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this webhook?')) return;
        try {
            await webhooksApi.delete(id);
            setWebhooks(prev => prev.filter(w => w.id !== id));
        } catch (err) {
            console.error('Failed to delete webhook:', err);
            alert('Failed to delete webhook');
        }
    };

    const handleToggleActive = async (webhook: Webhook) => {
        try {
            const updated = await webhooksApi.update(webhook.id, { is_active: !webhook.is_active });
            setWebhooks(prev => prev.map(w => w.id === webhook.id ? updated : w));
        } catch (err) {
            console.error('Failed to update webhook:', err);
        }
    };

    const resetForm = () => {
        setUrl('');
        setDescription('');
        setSecret('');
        setSelectedEvents(['note.created']);
        setIsAdding(false);
    };

    const toggleEventSelection = (eventId: string) => {
        setSelectedEvents(prev =>
            prev.includes(eventId) ? prev.filter(e => e !== eventId) : [...prev, eventId]
        );
    };

    if (loading && webhooks.length === 0) {
        return (
            <Card className={className}>
                <CardHeader><div className="h-6 w-32 bg-gray-200 animate-pulse rounded" /></CardHeader>
                <CardContent><div className="h-24 w-full bg-gray-100 animate-pulse rounded" /></CardContent>
            </Card>
        );
    }

    return (
        <Card className={cn(className)}>
            <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                    <Globe className="w-5 h-5 text-gray-600" />
                    <h2 className="font-semibold text-gray-900">Webhooks</h2>
                </div>
                {!isAdding && (
                    <Button onClick={() => setIsAdding(true)} variant="outline" className="gap-2 text-sm h-8">
                        <Plus className="w-4 h-4" /> Add Webhook
                    </Button>
                )}
            </CardHeader>
            <CardContent className="pt-6">
                {error && <div className="text-red-500 text-sm mb-4">{error}</div>}

                {isAdding && (
                    <form onSubmit={handleCreate} className="mb-8 bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-4">
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="font-medium text-gray-900">New Webhook</h3>
                            <Button type="button" variant="ghost" onClick={resetForm} className="h-auto p-1 text-gray-400 hover:text-gray-600">
                                <X className="w-4 h-4" />
                            </Button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1">Target URL</label>
                                <input
                                    type="url"
                                    required
                                    placeholder="https://api.example.com/webhook"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm"
                                    value={url}
                                    onChange={e => setUrl(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1">Description (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Sync to Slack"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm"
                                    value={description}
                                    onChange={e => setDescription(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1">Secret (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="Scanning secret for HMAC signature"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm font-mono"
                                    value={secret}
                                    onChange={e => setSecret(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Events</label>
                                <div className="flex flex-wrap gap-2">
                                    {AVAILABLE_EVENTS.map(event => (
                                        <button
                                            key={event.id}
                                            type="button"
                                            onClick={() => toggleEventSelection(event.id)}
                                            className={cn(
                                                "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                                                selectedEvents.includes(event.id)
                                                    ? "bg-primary-50 border-primary-200 text-primary-700"
                                                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                                            )}
                                        >
                                            {event.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-gray-200">
                            <Button type="button" variant="ghost" onClick={resetForm} disabled={submitting}>Cancel</Button>
                            <Button type="submit" disabled={submitting || !url || selectedEvents.length === 0}>
                                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                Create Webhook
                            </Button>
                        </div>
                    </form>
                )}

                <div className="space-y-3">
                    {webhooks.length === 0 && !isAdding ? (
                        <p className="text-center text-gray-500 py-8 text-sm">No webhooks configured.</p>
                    ) : (
                        webhooks.map((webhook) => (
                            <div key={webhook.id} className={cn("flex items-start justify-between p-4 rounded-xl border transition-all", webhook.is_active ? "bg-white border-gray-200" : "bg-gray-50 border-gray-200 opacity-75")}>
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-medium text-gray-900 truncate max-w-[300px]" title={webhook.url}>{webhook.url}</h3>
                                        {webhook.description && <span className="text-xs text-gray-500">- {webhook.description}</span>}
                                    </div>
                                    <div className="flex flex-wrap gap-2 text-xs">
                                        {webhook.events.map(ev => (
                                            <span key={ev} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-md border border-gray-200">
                                                {ev}
                                            </span>
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-2 mt-2">
                                        <div className={cn("w-2 h-2 rounded-full", webhook.is_active ? "bg-green-500" : "bg-gray-400")} />
                                        <span className="text-xs text-gray-500">{webhook.is_active ? 'Active' : 'Inactive'}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        variant="ghost"
                                        className={cn("p-1.5 h-auto hover:bg-gray-100 rounded-lg", webhook.is_active ? "text-green-600" : "text-gray-400")}
                                        onClick={() => handleToggleActive(webhook)}
                                        title={webhook.is_active ? "Deactivate" : "Activate"}
                                    >
                                        {webhook.is_active ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        className="p-1.5 h-auto hover:bg-red-50 hover:text-red-600 rounded-lg"
                                        onClick={() => handleDelete(webhook.id)}
                                        title="Delete"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
