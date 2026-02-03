'use client';

import { Settings, Webhook, Bell, Key } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';

export default function SettingsPage() {
  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600">Configure your NoteWright preferences</p>
      </div>

      <div className="max-w-2xl space-y-6">
        {/* API Keys */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Key className="w-5 h-5 text-gray-600" />
              <h2 className="font-semibold text-gray-900">API Keys</h2>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Configure your API keys for external services.
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Anthropic API Key
                </label>
                <input
                  type="password"
                  placeholder="sk-ant-..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  disabled
                />
                <p className="mt-1 text-xs text-gray-500">
                  Set via ANTHROPIC_API_KEY environment variable
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Webhooks */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Webhook className="w-5 h-5 text-gray-600" />
              <h2 className="font-semibold text-gray-900">Webhooks</h2>
              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                Coming in Phase 7
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">
              Configure webhook endpoints to receive notifications when notes are
              created or action items are detected.
            </p>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-gray-600" />
              <h2 className="font-semibold text-gray-900">Notifications</h2>
              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                Coming Soon
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">
              Configure notification preferences for action item reminders and
              processing updates.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
