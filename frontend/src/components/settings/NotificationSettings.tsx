
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Bell, Loader2 } from 'lucide-react';
import { settingsApi, NotificationPreferences } from '@/lib/api';
import { cn } from '@/lib/utils';
// Actually I don't recall seeing headlessui in package.json, so I'll implement a custom toggle or standard checkbox.
// Looking at previous UI code, it seems we use standard inputs or shadcn-like components.
// I will building a simple toggle switch using standard HTML/CSS or just checkboxes for simplicity and robustness.

// Let's use a nice custom toggle since "TailwindCSS" is in the stack.

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => !disabled && onChange(!checked)}
            className={cn(
                "relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2",
                checked ? "bg-primary-600" : "bg-gray-200",
                disabled && "opacity-50 cursor-not-allowed"
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                    checked ? "translate-x-5" : "translate-x-0"
                )}
            />
        </button>
    );
}

export function NotificationSettings() {
    const [prefs, setPrefs] = useState<NotificationPreferences>({
        email_digest: false,
        action_item_reminders: false,
        processing_updates: true
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const loadPrefs = async () => {
            try {
                const data = await settingsApi.getNotifications();
                setPrefs(data);
            } catch (err) {
                console.error('Failed to load notification settings', err);
            } finally {
                setLoading(false);
            }
        };
        loadPrefs();
    }, []);

    const handleToggle = async (key: keyof NotificationPreferences) => {
        const newPrefs = { ...prefs, [key]: !prefs[key] };
        setPrefs(newPrefs); // Optimistic update

        setSaving(true);
        try {
            await settingsApi.updateNotifications(newPrefs);
        } catch (err) {
            console.error('Failed to update notification settings', err);
            setPrefs(prefs); // Revert on error
            // Could show toast error here
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <Card>
                <CardHeader><div className="h-6 w-32 bg-gray-200 animate-pulse rounded" /></CardHeader>
                <CardContent><div className="h-24 w-full bg-gray-100 animate-pulse rounded" /></CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Bell className="w-5 h-5 text-gray-600" />
                        <h2 className="font-semibold text-gray-900">Notifications</h2>
                    </div>
                    {saving && <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />}
                </div>
            </CardHeader>
            <CardContent>
                <p className="text-sm text-gray-600 mb-6">
                    Manage how and when you receive updates from NoteWright.
                </p>

                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-medium text-gray-900">Daily Digest Email</h3>
                            <p className="text-sm text-gray-500">Receive a summary of all notes processed today.</p>
                        </div>
                        <Toggle
                            checked={prefs.email_digest}
                            onChange={() => handleToggle('email_digest')}
                            disabled={saving}
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-medium text-gray-900">Action Item Reminders</h3>
                            <p className="text-sm text-gray-500">Get notified when high-priority tasks are due.</p>
                        </div>
                        <Toggle
                            checked={prefs.action_item_reminders}
                            onChange={() => handleToggle('action_item_reminders')}
                            disabled={saving}
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-medium text-gray-900">Processing Updates</h3>
                            <p className="text-sm text-gray-500">Notify me when a batch upload completes.</p>
                        </div>
                        <Toggle
                            checked={prefs.processing_updates}
                            onChange={() => handleToggle('processing_updates')}
                            disabled={saving}
                        />
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
