'use client';

import { use, useState, useEffect, KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Clock,
  FileText,
  Image,
  Mic,
  Trash2,
  Edit,
  CheckSquare,
  Sparkles,
  RefreshCw,
  Users,
  Building2,
  Tag,
  AlertCircle,
  Lightbulb,
  X,
  Save,
  Plus,
  Bell,
  Play,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Mail,
  Copy,
  Check,
  FolderTree,
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PrioritySelect } from '@/components/notes/PrioritySelect';
import {
  useNote,
  useDeleteNote,
  useAnalyzeNote,
  useReprocessNote,
  useUpdateNote,
  useGenerateEmailDraft,
} from '@/hooks/useNotes';
import { useUpdateActionItem } from '@/hooks/useActionItems';
import {
  formatDateTime,
  getNoteTypeLabel,
  getStatusColor,
  getPriorityColor,
} from '@/lib/utils';
import { notesApi, categoriesApi } from '@/lib/api';
import type { NoteType, OutputPreferences, Reminder, EmailStyle, EmailDraftResponse, Category } from '@/types/note';
import {
  getEmailSettings,
  saveEmailSettings,
  getGreetingOptions,
  getSignatureOptions,
  getDefaultGreeting,
  getDefaultSignature,
} from '@/lib/emailSettings';

const NOTE_TYPES: { value: NoteType; label: string }[] = [
  { value: 'meeting', label: 'Meeting' },
  { value: 'idea', label: 'Idea' },
  { value: 'feature_request', label: 'Feature Request' },
  { value: 'general', label: 'General' },
];

function SourceIcon({ sourceType }: { sourceType: string }) {
  switch (sourceType) {
    case 'image':
      return <Image className="w-5 h-5" />;
    case 'voice':
      return <Mic className="w-5 h-5" />;
    default:
      return <FileText className="w-5 h-5" />;
  }
}

function HighlightedText({ text, highlight }: { text: string; highlight: string | null }) {
  if (!highlight || !text) return <>{text}</>;

  // Split highlight into words to catch individual matched words
  // Filter out very short words to avoid highlighting everything
  const words = highlight.split(/\s+/).filter(word => word.length > 2);
  if (words.length === 0) {
    // If all words are short, try highlighting the full string if it's not empty
    if (highlight.trim()) {
      words.push(highlight.trim());
    } else {
      return <>{text}</>;
    }
  }

  const regex = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, i) =>
        words.some(word => part.toLowerCase() === word.toLowerCase()) ? (
          <mark key={i} className="bg-yellow-200 text-gray-900 px-0.5 rounded font-medium">
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}

export default function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlight = searchParams.get('highlight');

  const { data: note, isLoading, error } = useNote(id);
  const deleteNote = useDeleteNote();
  const analyzeNote = useAnalyzeNote();
  const reprocessNote = useReprocessNote();
  const updateNote = useUpdateNote();
  const updateActionItem = useUpdateActionItem();
  const generateEmailDraft = useGenerateEmailDraft();

  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedContent, setEditedContent] = useState('');
  const [editedDate, setEditedDate] = useState('');
  const [editedType, setEditedType] = useState<NoteType | ''>('');
  const [editedTags, setEditedTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [editedCategoryIds, setEditedCategoryIds] = useState<string[]>([]);

  // Context input state (for awaiting_context status)
  const [userContext, setUserContext] = useState('');
  const [outputPreferences, setOutputPreferences] = useState<OutputPreferences>({
    action_items: true,
    reminders: true,
    key_information: true,
  });
  const [labels, setLabels] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState('');

  // Media display state
  const [showMedia, setShowMedia] = useState(false);

  // Re-analyze state
  const [showReanalyze, setShowReanalyze] = useState(false);
  const [reanalyzeContext, setReanalyzeContext] = useState('');

  // Email draft state
  const [showEmailDraft, setShowEmailDraft] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState<string[]>([]);
  const [newRecipient, setNewRecipient] = useState('');
  const [emailStyle, setEmailStyle] = useState<EmailStyle>(() => getEmailSettings().style);
  const [emailGreeting, setEmailGreeting] = useState<string>(() => getEmailSettings().greeting);
  const [emailSignature, setEmailSignature] = useState<string>(() => getEmailSettings().signature);
  const [emailUserName, setEmailUserName] = useState<string>(() => getEmailSettings().userName);
  const [emailDraft, setEmailDraft] = useState<EmailDraftResponse | null>(null);
  const [copiedToClipboard, setCopiedToClipboard] = useState(false);

  useEffect(() => {
    const fetchAllCategories = async () => {
      try {
        const categories = await categoriesApi.list();
        setAllCategories(categories);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      }
    };
    fetchAllCategories();
  }, []);

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this note?')) {
      await deleteNote.mutateAsync(id);
      router.push('/notes');
    }
  };

  const handleAnalyze = async () => {
    await analyzeNote.mutateAsync({
      id,
      request: {
        user_context: userContext || undefined,
        output_preferences: outputPreferences,
        labels: labels.length > 0 ? labels : undefined,
      },
    });
    // Reset context input state after successful analysis
    setUserContext('');
    setLabels([]);
  };

  const handleAnalyzeWithContext = async () => {
    await analyzeNote.mutateAsync({
      id,
      request: {
        user_context: userContext || undefined,
        output_preferences: outputPreferences,
        labels: labels.length > 0 ? labels : undefined,
      },
    });
    setUserContext('');
    setLabels([]);
  };

  const handleSkipAnalysis = async () => {
    // Just update status to completed without analysis
    await updateNote.mutateAsync({
      id,
      data: {
        labels: labels.length > 0 ? labels : undefined,
        user_context: userContext || undefined,
      },
    });
  };

  const handleReanalyze = async () => {
    await analyzeNote.mutateAsync({
      id,
      request: {
        user_context: reanalyzeContext || note?.user_context || undefined,
        output_preferences: outputPreferences,
        labels: note?.note_metadata?.labels || [],
      },
    });
    setShowReanalyze(false);
    setReanalyzeContext('');
  };

  const handleAddLabel = () => {
    const label = newLabel.trim().toLowerCase();
    if (label && !labels.includes(label)) {
      setLabels([...labels, label]);
      setNewLabel('');
    }
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    setLabels(labels.filter((l) => l !== labelToRemove));
  };

  const handleLabelKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddLabel();
    }
  };

  const handleReprocess = async () => {
    await reprocessNote.mutateAsync(id);
  };

  const handleToggleActionItem = async (
    actionItemId: string,
    currentStatus: string
  ) => {
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
    await updateActionItem.mutateAsync({
      id: actionItemId,
      data: { status: newStatus },
    });
  };

  const handleStartEdit = () => {
    if (!note) return;
    setEditedTitle(note.title || '');
    setEditedContent(note.processed_content || note.raw_content || '');
    setEditedDate(note.note_date ? note.note_date.split('T')[0] : '');
    setEditedType((note.note_type as NoteType) || '');
    setEditedTags(note.note_metadata?.user_tags || []);
    setEditedCategoryIds(note.categories?.map(c => c.id) || []);
    setNewTag('');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedTitle('');
    setEditedContent('');
    setEditedDate('');
    setEditedType('');
    setEditedTags([]);
    setEditedCategoryIds([]);
    setNewTag('');
  };

  const handleSaveEdit = async () => {
    const contentChanged = editedContent !== (note?.processed_content || note?.raw_content || '');

    await updateNote.mutateAsync({
      id,
      data: {
        title: editedTitle || undefined,
        processed_content: editedContent,
        note_date: editedDate || undefined,
        note_type: editedType || undefined,
        tags: editedTags,
        category_ids: editedCategoryIds,
      },
    });
    setIsEditing(false);

    // Re-analyze only if content changed to update summary, key points, action items, etc.
    if (contentChanged) {
      await analyzeNote.mutateAsync({ id });
    }
  };

  const handleAddTag = () => {
    const tag = newTag.trim().toLowerCase();
    if (tag && !editedTags.includes(tag)) {
      setEditedTags([...editedTags, tag]);
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditedTags(editedTags.filter((tag) => tag !== tagToRemove));
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  // Email draft handlers
  const handleAddRecipient = () => {
    const recipient = newRecipient.trim();
    if (recipient && !emailRecipients.includes(recipient)) {
      setEmailRecipients([...emailRecipients, recipient]);
      setNewRecipient('');
    }
  };

  const handleRemoveRecipient = (recipientToRemove: string) => {
    setEmailRecipients(emailRecipients.filter((r) => r !== recipientToRemove));
  };

  const handleRecipientKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddRecipient();
    }
  };

  const handleStyleChange = (newStyle: EmailStyle) => {
    setEmailStyle(newStyle);
    setEmailGreeting(getDefaultGreeting(newStyle));
    setEmailSignature(getDefaultSignature(newStyle));
    saveEmailSettings({ style: newStyle, greeting: getDefaultGreeting(newStyle), signature: getDefaultSignature(newStyle) });
  };

  const handleGenerateEmailDraft = async () => {
    if (emailRecipients.length === 0) {
      return;
    }

    // Save current settings
    saveEmailSettings({
      style: emailStyle,
      greeting: emailGreeting,
      signature: emailSignature,
      userName: emailUserName,
    });

    const result = await generateEmailDraft.mutateAsync({
      id,
      request: {
        recipients: emailRecipients,
        style: emailStyle,
        greeting_template: emailGreeting,
        signature_template: emailSignature,
        user_name: emailUserName,
      },
    });

    setEmailDraft(result);
  };

  const handleCopyToClipboard = async () => {
    if (!emailDraft) return;

    const fullEmail = `Subject: ${emailDraft.subject}\n\n${emailDraft.body}`;
    await navigator.clipboard.writeText(fullEmail);
    setCopiedToClipboard(true);
    setTimeout(() => setCopiedToClipboard(false), 2000);
  };

  const handleRegenerateEmailDraft = () => {
    setEmailDraft(null);
    handleGenerateEmailDraft();
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4" />
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-8" />
          <div className="h-64 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  if (error || !note) {
    return (
      <div className="p-8">
        <div className="text-center py-12">
          <p className="text-red-600 mb-4">Note not found</p>
          <Link href="/notes">
            <Button>Back to Notes</Button>
          </Link>
        </div>
      </div>
    );
  }

  const keyInfo = note.key_information as {
    points?: string[];
    sentiment?: string;
    tags_suggested?: string[];
    reminders?: Reminder[];
  } | null;

  const isAwaitingContext = note.processing_status === 'awaiting_context';

  const entities = note.detected_entities as {
    customers?: { name: string; company?: string; role?: string }[];
    companies?: string[];
  } | null;

  const hasAnalysis = note.summary || (keyInfo?.points && keyInfo.points.length > 0);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/notes">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
          <div className="flex-1">
            {isEditing ? (
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                placeholder="Untitled Note"
                className="text-2xl font-bold text-gray-900 bg-transparent border-b-2 border-primary-500 focus:outline-none w-full min-w-[300px]"
              />
            ) : (
              <h1 className="text-2xl font-bold text-gray-900">
                {note.title || 'Untitled Note'}
              </h1>
            )}
            <div className="flex items-center gap-3 mt-1 text-sm text-gray-600">
              <span className="flex items-center gap-1">
                <SourceIcon sourceType={note.source_type} />
                {note.source_type}
              </span>
              {isEditing ? (
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  <input
                    type="date"
                    value={editedDate}
                    onChange={(e) => setEditedDate(e.target.value)}
                    className="border border-gray-300 rounded px-2 py-0.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {formatDateTime(note.note_date || note.created_at)}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancelEdit}
                disabled={updateNote.isPending || analyzeNote.isPending}
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveEdit}
                disabled={updateNote.isPending || analyzeNote.isPending}
              >
                <Save className="w-4 h-4 mr-2" />
                {updateNote.isPending
                  ? 'Saving...'
                  : analyzeNote.isPending
                    ? 'Analyzing...'
                    : 'Save All'}
              </Button>
            </>
          ) : (
            <>
              {note.source_type !== 'text' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleReprocess}
                  disabled={reprocessNote.isPending}
                >
                  <RefreshCw
                    className={`w-4 h-4 mr-2 ${reprocessNote.isPending ? 'animate-spin' : ''}`}
                  />
                  Reprocess
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleStartEdit}
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleAnalyze}
                disabled={analyzeNote.isPending}
              >
                <Sparkles
                  className={`w-4 h-4 mr-2 ${analyzeNote.isPending ? 'animate-pulse' : ''}`}
                />
                {analyzeNote.isPending ? 'Analyzing...' : 'Analyze'}
              </Button>
              {note.summary && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowEmailDraft(!showEmailDraft)}
                >
                  <Mail className="w-4 h-4 mr-2" />
                  Draft Email
                </Button>
              )}
              <Button
                variant="danger"
                size="sm"
                onClick={handleDelete}
                disabled={deleteNote.isPending}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Context Input for Awaiting Context Status */}
      {isAwaitingContext && (
        <Card className="mb-6 border-2 border-primary-200 bg-primary-50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-green-600" />
              <h2 className="font-semibold text-gray-900">Note captured successfully</h2>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Context Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                What is this note about?
              </label>
              <textarea
                value={userContext}
                onChange={(e) => setUserContext(e.target.value)}
                placeholder="e.g., Meeting with accountant about Q4 tax filing, brainstorming session for new product feature..."
                className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-y min-h-[80px]"
              />
            </div>

            {/* Output Preferences */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                What would you like extracted?
              </label>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={outputPreferences.action_items}
                    onChange={(e) =>
                      setOutputPreferences({ ...outputPreferences, action_items: e.target.checked })
                    }
                    className="h-4 w-4 text-primary-600 rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-700">Action items / Tasks</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={outputPreferences.reminders}
                    onChange={(e) =>
                      setOutputPreferences({ ...outputPreferences, reminders: e.target.checked })
                    }
                    className="h-4 w-4 text-primary-600 rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-700">Reminders / Follow-ups</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={outputPreferences.key_information}
                    onChange={(e) =>
                      setOutputPreferences({ ...outputPreferences, key_information: e.target.checked })
                    }
                    className="h-4 w-4 text-primary-600 rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-700">Key information to remember</span>
                </label>
              </div>
            </div>

            {/* Labels */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Labels</label>
              <div className="flex flex-wrap gap-2 items-center">
                {labels.map((label) => (
                  <Badge key={label} variant="primary" className="flex items-center gap-1">
                    {label}
                    <button
                      type="button"
                      onClick={() => handleRemoveLabel(label)}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    onKeyDown={handleLabelKeyDown}
                    placeholder="Add label..."
                    className="border border-gray-300 rounded px-2 py-1 text-sm w-28 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleAddLabel}
                    disabled={!newLabel.trim()}
                    className="p-1"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-2">
              <Button onClick={handleAnalyzeWithContext} disabled={analyzeNote.isPending}>
                <Sparkles className={`w-4 h-4 mr-2 ${analyzeNote.isPending ? 'animate-pulse' : ''}`} />
                {analyzeNote.isPending ? 'Analyzing...' : 'Analyze Now'}
              </Button>
              <Button variant="outline" onClick={handleSkipAnalysis} disabled={updateNote.isPending}>
                Skip Analysis
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Email Draft Panel */}
      {showEmailDraft && (
        <Card className="mb-6 border-2 border-blue-200 bg-blue-50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-blue-600" />
                <h2 className="font-semibold text-gray-900">Email Draft</h2>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowEmailDraft(false)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Recipients */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Recipients
              </label>
              <div className="flex flex-wrap gap-2 items-center mb-2">
                {emailRecipients.map((recipient) => (
                  <Badge key={recipient} variant="primary" className="flex items-center gap-1">
                    {recipient}
                    <button
                      type="button"
                      onClick={() => handleRemoveRecipient(recipient)}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newRecipient}
                  onChange={(e) => setNewRecipient(e.target.value)}
                  onKeyDown={handleRecipientKeyDown}
                  placeholder="Add recipient name..."
                  className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleAddRecipient}
                  disabled={!newRecipient.trim()}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Style Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Style
              </label>
              <div className="flex gap-4">
                {(['formal', 'professional', 'casual'] as EmailStyle[]).map((style) => (
                  <label key={style} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="emailStyle"
                      value={style}
                      checked={emailStyle === style}
                      onChange={() => handleStyleChange(style)}
                      className="h-4 w-4 text-blue-600 border-gray-300"
                    />
                    <span className="text-sm text-gray-700 capitalize">{style}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Greeting and Signature */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Greeting
                </label>
                <select
                  value={emailGreeting}
                  onChange={(e) => {
                    setEmailGreeting(e.target.value);
                    saveEmailSettings({ greeting: e.target.value });
                  }}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {getGreetingOptions(emailStyle).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Signature
                </label>
                <select
                  value={emailSignature}
                  onChange={(e) => {
                    setEmailSignature(e.target.value);
                    saveEmailSettings({ signature: e.target.value });
                  }}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {getSignatureOptions(emailStyle).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Your Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Your Name (for signature)
              </label>
              <input
                type="text"
                value={emailUserName}
                onChange={(e) => {
                  setEmailUserName(e.target.value);
                  saveEmailSettings({ userName: e.target.value });
                }}
                placeholder="Enter your name..."
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Generate Button */}
            <div className="pt-2">
              <Button
                onClick={handleGenerateEmailDraft}
                disabled={emailRecipients.length === 0 || generateEmailDraft.isPending}
              >
                <Sparkles className={`w-4 h-4 mr-2 ${generateEmailDraft.isPending ? 'animate-pulse' : ''}`} />
                {generateEmailDraft.isPending ? 'Generating...' : 'Generate Draft'}
              </Button>
            </div>

            {/* Generated Email Preview */}
            {emailDraft && (
              <div className="mt-4 border border-gray-200 rounded-lg bg-white">
                <div className="p-4 border-b border-gray-200">
                  <p className="text-sm text-gray-500">Subject:</p>
                  <p className="font-medium text-gray-900">{emailDraft.subject}</p>
                </div>
                <div className="p-4">
                  <pre className="whitespace-pre-wrap text-sm text-gray-700 font-sans">
                    {emailDraft.body}
                  </pre>
                </div>
                <div className="p-4 border-t border-gray-200 flex gap-2">
                  <Button
                    onClick={handleCopyToClipboard}
                    variant={copiedToClipboard ? 'primary' : 'outline'}
                  >
                    {copiedToClipboard ? (
                      <>
                        <Check className="w-4 h-4 mr-2" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-2" />
                        Copy to Clipboard
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleRegenerateEmailDraft}
                    disabled={generateEmailDraft.isPending}
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${generateEmailDraft.isPending ? 'animate-spin' : ''}`} />
                    Regenerate
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Summary */}
          {note.summary && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-primary-600" />
                  <h2 className="font-semibold text-gray-900">AI Summary</h2>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-gray-700">
                  <HighlightedText text={note.summary} highlight={highlight} />
                </p>
              </CardContent>
            </Card>
          )}

          {/* Key Information */}
          {keyInfo?.points && keyInfo.points.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-yellow-500" />
                  <h2 className="font-semibold text-gray-900">Key Information</h2>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {keyInfo.points.map((point, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="text-primary-600 mt-1">•</span>
                      <span className="text-gray-700">{point}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Reminders */}
          {keyInfo?.reminders && keyInfo.reminders.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-orange-500" />
                  <h2 className="font-semibold text-gray-900">Reminders</h2>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {keyInfo.reminders.map((reminder, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <Bell className="w-4 h-4 text-orange-400 mt-1 flex-shrink-0" />
                      <div>
                        <p className="text-gray-700">{reminder.content}</p>
                        {(reminder.due_date || reminder.context) && (
                          <div className="mt-1 text-xs text-gray-500">
                            {reminder.due_date && (
                              <span className="mr-3">Due: {formatDateTime(reminder.due_date)}</span>
                            )}
                            {reminder.context && <span>{reminder.context}</span>}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Original Media */}
          {note.media && note.media.length > 0 && (
            <Card>
              <CardHeader>
                <button
                  onClick={() => setShowMedia(!showMedia)}
                  className="flex items-center gap-2 w-full text-left"
                >
                  {showMedia ? (
                    <ChevronDown className="w-5 h-5 text-gray-600" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  )}
                  <SourceIcon sourceType={note.source_type} />
                  <h2 className="font-semibold text-gray-900">
                    Original Media ({note.media.length})
                  </h2>
                </button>
              </CardHeader>
              {showMedia && (
                <CardContent>
                  <div className="space-y-4">
                    {note.media.map((media) => (
                      <div key={media.id} className="border rounded-lg p-4">
                        {media.media_type === 'image' ? (
                          <div>
                            <img
                              src={notesApi.getMediaUrl(note.id, media.id)}
                              alt="Original note"
                              className="max-w-full h-auto rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                              onClick={() => window.open(notesApi.getMediaUrl(note.id, media.id), '_blank')}
                            />
                            {media.width && media.height && (
                              <p className="text-xs text-gray-500 mt-2">
                                {media.width} x {media.height}px
                                {media.file_size && ` • ${(media.file_size / 1024 / 1024).toFixed(2)} MB`}
                              </p>
                            )}
                          </div>
                        ) : media.media_type === 'audio' ? (
                          <div>
                            <audio
                              controls
                              className="w-full"
                              src={notesApi.getMediaUrl(note.id, media.id)}
                            >
                              Your browser does not support the audio element.
                            </audio>
                            <div className="flex items-center gap-4 text-xs text-gray-500 mt-2">
                              {media.duration_seconds && (
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {Math.floor(media.duration_seconds / 60)}:
                                  {String(media.duration_seconds % 60).padStart(2, '0')}
                                </span>
                              )}
                              {media.file_size && (
                                <span>{(media.file_size / 1024 / 1024).toFixed(2)} MB</span>
                              )}
                            </div>
                          </div>
                        ) : null}
                        <p className="text-xs text-gray-500 mt-2">
                          Captured: {formatDateTime(media.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          )}

          {/* Edit Mode: Metadata Row */}
          {isEditing && (
            <Card>
              <CardContent className="py-4">
                <div className="flex flex-wrap gap-6 items-start">
                  {/* Note Type Selector */}
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-700">Type:</label>
                    <select
                      value={editedType}
                      onChange={(e) => setEditedType(e.target.value as NoteType)}
                      className="border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    >
                      <option value="">Select type...</option>
                      {NOTE_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex-1 min-w-[200px]">
                    <label className="text-sm font-medium text-gray-700 block mb-2">Tags:</label>
                    <div className="flex flex-wrap gap-2 items-center">
                      {editedTags.map((tag) => (
                        <Badge key={tag} variant="outline" className="flex items-center gap-1">
                          {tag}
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(tag)}
                            className="ml-1 hover:text-red-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      ))}
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={newTag}
                          onChange={(e) => setNewTag(e.target.value)}
                          onKeyDown={handleTagKeyDown}
                          placeholder="Add tag..."
                          className="border border-gray-300 rounded px-2 py-1 text-sm w-24 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleAddTag}
                          disabled={!newTag.trim()}
                          className="p-1"
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Categories Editor */}
                  <div className="flex-1 min-w-[200px]">
                    <label className="text-sm font-medium text-gray-700 block mb-2">Categories:</label>
                    <div className="flex flex-wrap gap-2 items-center">
                      {editedCategoryIds.map((catId) => {
                        const cat = allCategories.find(c => c.id === catId);
                        if (!cat) return null;
                        return (
                          <Badge
                            key={catId}
                            variant="outline"
                            className="flex items-center gap-1"
                            style={{ backgroundColor: `${cat.color}15`, color: cat.color || '#3b82f6', borderColor: `${cat.color}30` }}
                          >
                            <Tag className="w-3 h-3 mr-1" />
                            {cat.name}
                            <button
                              type="button"
                              onClick={() => setEditedCategoryIds(editedCategoryIds.filter(id => id !== catId))}
                              className="ml-1 hover:text-red-600"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </Badge>
                        );
                      })}
                      <select
                        className="border border-gray-300 rounded px-2 py-1 text-sm bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val && !editedCategoryIds.includes(val)) {
                            setEditedCategoryIds([...editedCategoryIds, val]);
                          }
                          e.target.value = "";
                        }}
                      >
                        <option value="">Add category...</option>
                        {allCategories
                          .filter(cat => !editedCategoryIds.includes(cat.id))
                          .map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                          ))
                        }
                      </select>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Content */}
          <Card>
            <CardHeader>
              <h2 className="font-semibold text-gray-900">Content</h2>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <textarea
                  value={editedContent}
                  onChange={(e) => setEditedContent(e.target.value)}
                  className="w-full min-h-[300px] p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-y text-gray-700"
                  placeholder="Enter note content..."
                />
              ) : (
                <div className="prose prose-sm max-w-none">
                  <p className="whitespace-pre-wrap text-gray-700">
                    <HighlightedText text={note.processed_content || note.raw_content || 'No content'} highlight={highlight} />
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Action Items */}
          {
            note.action_items.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-5 h-5 text-green-600" />
                    <h2 className="font-semibold text-gray-900">
                      Action Items ({note.action_items.length})
                    </h2>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ul className="divide-y divide-gray-200">
                    {note.action_items.map((item) => (
                      <li key={item.id} className="px-6 py-4">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={item.status === 'completed'}
                            onChange={() =>
                              handleToggleActionItem(item.id, item.status)
                            }
                            className="mt-1 h-4 w-4 text-primary-600 rounded border-gray-300 cursor-pointer"
                          />
                          <div className="flex-1">
                            <p
                              className={`text-gray-900 ${item.status === 'completed'
                                ? 'line-through text-gray-500'
                                : ''
                                }`}
                            >
                              {item.content}
                            </p>
                            <div className="mt-1 flex items-center gap-2 flex-wrap">
                              <PrioritySelect
                                actionItemId={item.id}
                                currentPriority={item.priority as any}
                              />
                              {item.assignee && (
                                <span className="text-xs text-gray-500">
                                  Assigned to: {item.assignee}
                                </span>
                              )}
                              {item.due_date && (
                                <span className="text-xs text-gray-500">
                                  Due: {formatDateTime(item.due_date)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )
          }

          {/* No Analysis Notice (only show for completed status without analysis) */}
          {
            !hasAnalysis && note.processing_status === 'completed' && (
              <Card>
                <CardContent className="py-8 text-center">
                  <Sparkles className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                  <p className="text-gray-600 mb-4">
                    This note hasn't been analyzed yet.
                  </p>
                  <Button onClick={() => setShowReanalyze(true)}>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Analyze with Context
                  </Button>
                </CardContent>
              </Card>
            )
          }

          {/* Re-analyze Section */}
          {
            (showReanalyze || (hasAnalysis && note.processing_status === 'completed')) && (
              <Card className="border-dashed">
                <CardHeader>
                  <button
                    onClick={() => setShowReanalyze(!showReanalyze)}
                    className="flex items-center gap-2 w-full text-left"
                  >
                    {showReanalyze ? (
                      <ChevronDown className="w-5 h-5 text-gray-600" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-600" />
                    )}
                    <RefreshCw className="w-5 h-5 text-gray-600" />
                    <h2 className="font-semibold text-gray-900">Re-analyze with New Context</h2>
                  </button>
                </CardHeader>
                {showReanalyze && (
                  <CardContent className="space-y-4">
                    {note.user_context && (
                      <div className="p-3 bg-gray-50 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Previous context:</p>
                        <p className="text-sm text-gray-700">{note.user_context}</p>
                      </div>
                    )}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Update context (optional)
                      </label>
                      <textarea
                        value={reanalyzeContext}
                        onChange={(e) => setReanalyzeContext(e.target.value)}
                        placeholder="Provide new or updated context for re-analysis..."
                        className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-y min-h-[80px]"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <Button onClick={handleReanalyze} disabled={analyzeNote.isPending}>
                        <RefreshCw className={`w-4 h-4 mr-2 ${analyzeNote.isPending ? 'animate-spin' : ''}`} />
                        {analyzeNote.isPending ? 'Analyzing...' : 'Re-analyze'}
                      </Button>
                      <Button variant="ghost" onClick={() => setShowReanalyze(false)}>
                        Cancel
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            )
          }
        </div >

        {/* Sidebar */}
        < div className="space-y-6" >
          {/* Status */}
          < Card >
            <CardHeader>
              <h2 className="font-semibold text-gray-900">Status</h2>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Processing Status</p>
                  <Badge className={getStatusColor(note.processing_status)}>
                    {note.processing_status}
                  </Badge>
                </div>
                {note.note_type && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Note Type</p>
                    <Badge>{getNoteTypeLabel(note.note_type)}</Badge>
                  </div>
                )}
                {keyInfo?.sentiment && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Sentiment</p>
                    <Badge
                      variant={
                        keyInfo.sentiment === 'positive'
                          ? 'success'
                          : keyInfo.sentiment === 'negative'
                            ? 'error'
                            : 'default'
                      }
                    >
                      {keyInfo.sentiment}
                    </Badge>
                  </div>
                )}
              </div>
            </CardContent>
          </Card >

          {/* Categories */}
          {
            note.categories && note.categories.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <FolderTree className="w-5 h-5 text-primary-600" />
                    <h2 className="font-semibold text-gray-900">Categories</h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {note.categories.map((cat) => (
                      <Badge
                        key={cat.id}
                        variant="outline"
                        className="flex items-center gap-1"
                        style={{ backgroundColor: `${cat.color}15`, color: cat.color || '#3b82f6', borderColor: `${cat.color}30` }}
                      >
                        <Tag className="w-3 h-3 mr-1" />
                        {cat.name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          }

          {/* Detected Customers/Companies */}
          {
            ((entities?.customers && entities.customers.length > 0) ||
              (entities?.companies && entities.companies.length > 0)) && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-gray-600" />
                    <h2 className="font-semibold text-gray-900">
                      People & Companies
                    </h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {entities?.customers?.map((customer, index) => (
                      <div key={index} className="flex items-start gap-2">
                        <Users className="w-4 h-4 text-gray-400 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {customer.name}
                          </p>
                          {(customer.company || customer.role) && (
                            <p className="text-xs text-gray-500">
                              {[customer.role, customer.company]
                                .filter(Boolean)
                                .join(' at ')}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    {entities?.companies?.map((company, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-gray-700">{company}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          }

          {/* User Context */}
          {
            note.user_context && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-blue-600" />
                    <h2 className="font-semibold text-gray-900">Context</h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-700">{note.user_context}</p>
                </CardContent>
              </Card>
            )
          }

          {/* Labels */}
          {
            note.note_metadata?.labels && note.note_metadata.labels.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Tag className="w-5 h-5 text-purple-600" />
                    <h2 className="font-semibold text-gray-900">Labels</h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {note.note_metadata.labels.map((label, index) => (
                      <Badge key={index} variant="primary">
                        {label}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          }

          {/* User Tags */}
          {
            note.note_metadata?.user_tags && note.note_metadata.user_tags.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Tag className="w-5 h-5 text-primary-600" />
                    <h2 className="font-semibold text-gray-900">Tags</h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {note.note_metadata.user_tags.map((tag, index) => (
                      <Badge key={index} variant="default">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          }

          {/* AI Suggested Tags */}
          {
            keyInfo?.tags_suggested && keyInfo.tags_suggested.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-gray-600" />
                    <h2 className="font-semibold text-gray-900">AI Suggested Tags</h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {keyInfo.tags_suggested.map((tag, index) => (
                      <Badge key={index} variant="default">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          }

          {/* Processing Error */}
          {
            note.processing_error && (
              <Card className="border-red-200">
                <CardHeader>
                  <div className="flex items-center gap-2 text-red-600">
                    <AlertCircle className="w-5 h-5" />
                    <h2 className="font-semibold">Processing Error</h2>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-red-600">{note.processing_error}</p>
                </CardContent>
              </Card>
            )
          }

          {/* Timestamps */}
          <Card>
            <CardHeader>
              <h2 className="font-semibold text-gray-900">Details</h2>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Clock className="w-4 h-4" />
                  <span>Created: {formatDateTime(note.created_at)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Clock className="w-4 h-4" />
                  <span>Updated: {formatDateTime(note.updated_at)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div >
      </div >
    </div >
  );
}
