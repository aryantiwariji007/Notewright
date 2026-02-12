'use client';

import { Settings, Webhook, Bell, Key, UserCircle, BrainCircuit } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useEffect, useState } from 'react';
import { settingsApi } from '@/lib/api';

export default function SettingsPage() {
  const [persona, setPersona] = useState<string>('general');
  const [activeModes, setActiveModes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const [personaData, modesData] = await Promise.all([
          settingsApi.getPersona(),
          settingsApi.getModes()
        ]);
        setPersona(personaData.persona);
        setActiveModes(modesData.modes);
      } catch (error) {
        console.error('Failed to fetch settings:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handlePersonaChange = async (newPersona: string) => {
    try {
      setPersona(newPersona);
      await settingsApi.updatePersona(newPersona);
      alert(`Analysis persona updated to ${newPersona.replace('_', ' ')}`);
    } catch (error) {
      console.error('Failed to update persona:', error);
      alert('Failed to update persona');
    }
  };

  const handleModeToggle = async (modeId: string) => {
    const newModes = activeModes.includes(modeId)
      ? activeModes.filter(m => m !== modeId)
      : [...activeModes, modeId];

    try {
      setActiveModes(newModes);
      await settingsApi.updateModes(newModes);
    } catch (error) {
      console.error('Failed to update modes:', error);
      alert('Failed to update modes');
    }
  };

  const ANALYSIS_MODES = [
    { id: 'summary', name: 'Summary', description: 'Core purpose and outcomes' },
    { id: 'action_items', name: 'Action Items', description: 'Tasks and follow-ups' },
    { id: 'risk', name: 'Risk Analysis', description: 'Blockers and uncertainties' },
    { id: 'technical', name: 'Technical Breakdown', description: 'Architecture and APIs' },
    { id: 'sales', name: 'Sales Insights', description: 'Commitments and revenue' },
    { id: 'executive_brief', name: 'Executive Brief', description: 'Strategic overview' },
    { id: 'compliance', name: 'Compliance Review', description: 'Legal and policy' },
    { id: 'knowledge', name: 'Knowledge Extraction', description: 'Facts and entities' },
  ];

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600">Configure your NoteWright preferences</p>
      </div>

      <div className="max-w-2xl space-y-6">
        {/* Analysis Persona */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCircle className="w-5 h-5 text-gray-600" />
              <h2 className="font-semibold text-gray-900">Analysis Persona</h2>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Choose how the AI should analyze your notes based on your role or use case.
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Persona
                </label>
                <select
                  value={persona}
                  onChange={(e) => handlePersonaChange(e.target.value)}
                  disabled={loading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                >
                  <option value="general">General (Balanced)</option>
                  <option value="software_developer">Software Developer (Technical)</option>
                  <option value="sales_person">Sales Person (Client Focused)</option>
                  <option value="executive">Executive (Strategic)</option>
                  <option value="legal_compliance">Compliance Officer (Risk)</option>
                </select>
                <p className="mt-2 text-xs text-gray-500 italic">
                  {persona === 'general' && 'The AI will provide a broad summary of key points and general action items.'}
                  {persona === 'software_developer' && 'The AI will focus on bugs, features, architecture, and technical todos.'}
                  {persona === 'sales_person' && 'The AI will focus on relationships, client needs, deal specifics, and follow-ups.'}
                  {persona === 'executive' && 'The AI will provide executive-level strategic summaries and resource analysis.'}
                  {persona === 'legal_compliance' && 'The AI will focus on contractual obligations and legal/compliance risks.'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Analysis Modes */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-gray-600" />
              <h2 className="font-semibold text-gray-900">Analysis Modes</h2>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600 mb-4">
              Select which specialized analysis modes to run. You can combine multiple modes.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ANALYSIS_MODES.map((mode) => (
                <label
                  key={mode.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${activeModes.includes(mode.id)
                      ? 'bg-primary-50 border-primary-200 text-primary-900'
                      : 'bg-white border-gray-200 hover:bg-gray-50'
                    }`}
                >
                  <div className="pt-1">
                    <input
                      type="checkbox"
                      checked={activeModes.includes(mode.id)}
                      onChange={() => handleModeToggle(mode.id)}
                      disabled={loading}
                      className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <span className="block text-sm font-medium">
                      {mode.name}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {mode.description}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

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
