export type SourceType = 'image' | 'voice' | 'text' | 'batch';
export type NoteType = 'meeting' | 'idea' | 'feature_request' | 'general';
export type ProcessingStatus = 'pending' | 'processing' | 'awaiting_context' | 'completed' | 'failed';
export type ActionItemStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type ActionItemPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Category {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  parent_id: string | null;
}

export interface ActionItem {
  id: string;
  note_id: string;
  content: string;
  assignee: string | null;
  due_date: string | null;
  priority: ActionItemPriority;
  status: ActionItemStatus;
  extracted_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NoteMedia {
  id: string;
  note_id: string;
  media_type: 'image' | 'audio';
  file_path: string;
  file_size: number | null;
  mime_type: string | null;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  transcription: string | null;
  created_at: string;
}

export interface NoteMetadata {
  user_tags?: string[];
  labels?: string[];
  [key: string]: unknown;
}

export interface OutputPreferences {
  action_items?: boolean;
  reminders?: boolean;
  key_information?: boolean;
}

export interface Reminder {
  content: string;
  due_date: string | null;
  context: string | null;
}

export interface Note {
  id: string;
  title: string | null;
  raw_content: string | null;
  processed_content: string | null;
  summary: string | null;
  source_type: SourceType;
  original_filename: string | null;
  note_type: NoteType | null;
  key_information: Record<string, unknown> | null;
  detected_entities: Record<string, unknown> | null;
  processing_status: ProcessingStatus;
  processing_error: string | null;
  user_context: string | null;
  output_preferences: OutputPreferences | null;
  metadata: Record<string, unknown>;
  note_metadata: NoteMetadata;
  note_date: string | null;
  created_at: string;
  updated_at: string;
  media: NoteMedia[];
  action_items: ActionItem[];
  categories: Category[];
}

export interface NoteListItem {
  id: string;
  title: string | null;
  summary: string | null;
  source_type: SourceType;
  note_type: NoteType | null;
  processing_status: ProcessingStatus;
  action_item_count: number;
  note_date: string | null;
  created_at: string;
  note_metadata?: NoteMetadata;
  categories: Category[];
}

export interface NoteUploadResponse {
  id: string;
  note_id: string;
  job_id: string | null;
  status: string;
}

export interface PaginatedNotes {
  items: NoteListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface NoteCreateInput {
  content: string;
  title?: string;
  note_date?: string;
  user_context?: string;
  labels?: string[];
  category_ids?: string[];
  output_preferences?: OutputPreferences;
}

export interface NoteUpdateInput {
  title?: string;
  processed_content?: string;
  note_date?: string;
  note_type?: NoteType;
  tags?: string[];
  user_context?: string;
  labels?: string[];
  category_ids?: string[];
  output_preferences?: OutputPreferences;
}

export interface AnalyzeRequest {
  user_context?: string;
  labels?: string[];
  category_ids?: string[];
  output_preferences?: OutputPreferences;
}

export interface ActionItemCreateInput {
  note_id: string;
  content: string;
  assignee?: string;
  due_date?: string;
  priority?: ActionItemPriority;
  status?: ActionItemStatus;
}

export interface ActionItemUpdateInput {
  content?: string;
  assignee?: string;
  due_date?: string;
  priority?: ActionItemPriority;
  status?: ActionItemStatus;
}

export interface NoteFilters {
  source_type?: SourceType;
  note_type?: NoteType;
  processing_status?: ProcessingStatus;
  date_from?: string;
  date_to?: string;
  search?: string;
  labels?: string[];
  category_ids?: string[];
}

// Email Draft Types
export type EmailStyle = 'formal' | 'professional' | 'casual';

export interface EmailDraftRequest {
  recipients: string[];
  style?: EmailStyle;
  greeting_template?: string;
  signature_template?: string;
  user_name?: string;
}

export interface EmailDraftResponse {
  subject: string;
  body: string;
  recipients: string[];
}
