import axios from 'axios';
import type {
    Note,
    NoteListItem,
    PaginatedNotes,
    NoteCreateInput,
    NoteUpdateInput,
    NoteFilters,
    AnalyzeRequest,
    EmailDraftRequest,
    EmailDraftResponse,
    ActionItem,
    ActionItemCreateInput,
    ActionItemUpdateInput,
    SourceType,
    NoteType,
    ProcessingStatus,
    NoteUploadResponse
} from '@/types/note';

const isServer = typeof window === 'undefined';
const API_BASE_URL = isServer
    ? (process.env.INTERNAL_API_URL || 'http://backend:8000/api/v1')
    : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1');

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

export interface SearchFilters {
    source_type?: SourceType;
    note_type?: NoteType;
    processing_status?: ProcessingStatus;
    date_from?: string;
    date_to?: string;
    tags?: string[];
}

export interface SearchResultItem {
    id: string;
    title: string | null;
    source_type: string | null;
    note_type: string | null;
    created_at: string | null;
    score: number;
    snippet: string | null;
    match_type: 'semantic' | 'fulltext' | 'combined';
}

export interface SearchResponse {
    results: SearchResultItem[];
    total: number;
    query: string;
}

export const notesApi = {
    list: async (page = 1, pageSize = 20, filters?: NoteFilters): Promise<PaginatedNotes> => {
        const params = new URLSearchParams({
            page: page.toString(),
            page_size: pageSize.toString(),
            ...(filters?.source_type && { source_type: filters.source_type }),
            ...(filters?.note_type && { note_type: filters.note_type }),
            ...(filters?.processing_status && { processing_status: filters.processing_status }),
            ...(filters?.date_from && { date_from: filters.date_from }),
            ...(filters?.date_to && { date_to: filters.date_to }),
            ...(filters?.search && { search: filters.search }),
            ...(filters?.labels && { labels: filters.labels.join(',') }),
        });
        const { data } = await apiClient.get<PaginatedNotes>(`/notes?${params.toString()}`);
        return data;
    },

    get: async (id: string): Promise<Note> => {
        const { data } = await apiClient.get<Note>(`/notes/${id}`);
        return data;
    },

    create: async (data: NoteCreateInput): Promise<NoteListItem> => {
        const { data: responseData } = await apiClient.post<NoteListItem>('/notes', data);
        return responseData;
    },

    update: async (id: string, data: NoteUpdateInput): Promise<Note> => {
        const { data: responseData } = await apiClient.patch<Note>(`/notes/${id}`, data);
        return responseData;
    },

    delete: async (id: string): Promise<void> => {
        await apiClient.delete(`/notes/${id}`);
    },

    upload: async (
        file: File,
        options?: {
            title?: string;
            note_date?: string;
            cropData?: any;
            onProgress?: (progress: number) => void;
        }
    ): Promise<NoteUploadResponse> => {
        const formData = new FormData();
        formData.append('file', file);
        if (options?.title) formData.append('title', options.title);
        if (options?.note_date) formData.append('note_date', options.note_date);
        if (options?.cropData) formData.append('crop_data', JSON.stringify(options.cropData));

        const { data } = await apiClient.post<NoteUploadResponse>('/notes/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
            onUploadProgress: (progressEvent) => {
                if (options?.onProgress && progressEvent.total) {
                    const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    options.onProgress(progress);
                }
            },
        });
        return { ...data, id: data.note_id };
    },

    uploadBatch: async (
        files: File[],
        options?: {
            titlePrefix?: string;
            note_date?: string;
            onProgress?: (progress: number) => void;
        }
    ): Promise<NoteUploadResponse[]> => {
        const formData = new FormData();
        files.forEach((file) => formData.append('files', file));
        if (options?.titlePrefix) formData.append('title_prefix', options.titlePrefix);
        if (options?.note_date) formData.append('note_date', options.note_date);

        const { data } = await apiClient.post<NoteUploadResponse[]>('/notes/upload/batch', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
            onUploadProgress: (progressEvent) => {
                if (options?.onProgress && progressEvent.total) {
                    const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    options.onProgress(progress);
                }
            },
        });
        return data.map(item => ({ ...item, id: item.note_id }));
    },

    analyze: async (id: string, request?: AnalyzeRequest): Promise<NoteUploadResponse> => {
        const { data } = await apiClient.post<NoteUploadResponse>(`/notes/${id}/analyze`, request || {});
        return { ...data, id: data.note_id };
    },

    reprocess: async (id: string): Promise<NoteUploadResponse> => {
        const { data } = await apiClient.post<NoteUploadResponse>(`/notes/${id}/reprocess`);
        return { ...data, id: data.note_id };
    },

    generateEmailDraft: async (id: string, request: EmailDraftRequest): Promise<EmailDraftResponse> => {
        const { data } = await apiClient.post<EmailDraftResponse>(`/notes/${id}/draft-email`, request);
        return data;
    },

    getMediaUrl: (noteId: string, mediaId: string): string => {
        return `${API_BASE_URL}/notes/${noteId}/media/${mediaId}`;
    },
};

export interface PaginatedActionItems {
    items: ActionItem[];
    total: number;
    page: number;
    page_size: number;
}


export const actionItemsApi = {
    getPending: async (limit = 50, priority?: string): Promise<PaginatedActionItems> => {
        let url = `/action-items/pending?limit=${limit}`;
        if (priority) {
            url += `&priority=${priority}`;
        }
        const { data } = await apiClient.get<PaginatedActionItems>(url);
        return data;
    },

    get: async (id: string): Promise<ActionItem> => {
        const { data } = await apiClient.get<ActionItem>(`/action-items/${id}`);
        return data;
    },

    update: async (id: string, data: ActionItemUpdateInput): Promise<ActionItem> => {
        const { data: responseData } = await apiClient.patch<ActionItem>(`/action-items/${id}`, data);
        return responseData;
    },

    create: async (data: ActionItemCreateInput): Promise<ActionItem> => {
        const { data: responseData } = await apiClient.post<ActionItem>('/action-items', data);
        return responseData;
    },

    delete: async (id: string): Promise<void> => {
        await apiClient.delete(`/action-items/${id}`);
    },
};

export const searchApi = {
    combined: async (query: string, limit = 50, filters?: SearchFilters, semanticWeight?: number): Promise<SearchResponse> => {
        const params = new URLSearchParams({
            q: query,
            limit: limit.toString(),
            ...(semanticWeight !== undefined && { semantic_weight: semanticWeight.toString() }),
            ...(filters?.source_type && { source_type: filters.source_type }),
            ...(filters?.note_type && { note_type: filters.note_type }),
            ...(filters?.processing_status && { processing_status: filters.processing_status }),
            ...(filters?.date_from && { date_from: filters.date_from }),
            ...(filters?.date_to && { date_to: filters.date_to }),
            ...(filters?.tags && { tags: filters.tags.join(',') }),
        });
        const { data } = await apiClient.get<SearchResponse>(`/search?${params.toString()}`);
        return data;
    },

    semantic: async (query: string, limit = 20, filters?: SearchFilters, scoreThreshold?: number): Promise<SearchResponse> => {
        const { data } = await apiClient.post<SearchResponse>('/search/semantic', {
            query,
            limit,
            ...filters,
            score_threshold: scoreThreshold,
        });
        return data;
    },

    fulltext: async (query: string, limit = 20, filters?: SearchFilters): Promise<SearchResponse> => {
        const params = new URLSearchParams({
            query,
            limit: limit.toString(),
            ...(filters?.source_type && { source_type: filters.source_type }),
            ...(filters?.note_type && { note_type: filters.note_type }),
            ...(filters?.date_from && { date_from: filters.date_from }),
            ...(filters?.date_to && { date_to: filters.date_to }),
        });
        const { data } = await apiClient.get<SearchResponse>(`/search/fulltext?${params.toString()}`);
        return data;
    },

    quick: async (query: string, limit = 10): Promise<SearchResponse> => {
        const params = new URLSearchParams({
            q: query,
            limit: limit.toString(),
        });
        const { data } = await apiClient.get<SearchResponse>(`/search/quick?${params.toString()}`);
        return data;
    },
};

export const settingsApi = {
    getPersona: async (): Promise<{ persona: string }> => {
        const { data } = await apiClient.get('/settings/persona');
        return data;
    },

    updatePersona: async (persona: string): Promise<{ persona: string }> => {
        const { data } = await apiClient.put('/settings/persona', { persona });
        return data;
    },

    getModes: async (): Promise<{ modes: string[] }> => {
        const { data } = await apiClient.get('/settings/modes');
        return data;
    },

    updateModes: async (modes: string[]): Promise<{ modes: string[] }> => {
        const { data } = await apiClient.put('/settings/modes', { modes });
        return data;
    },

    getAll: async (): Promise<Record<string, string>> => {
        const { data } = await apiClient.get('/settings');
        return data;
    },

    getNotifications: async (): Promise<NotificationPreferences> => {
        const { data } = await apiClient.get('/settings/notifications');
        return data;
    },

    updateNotifications: async (prefs: NotificationPreferences): Promise<{ preferences: NotificationPreferences }> => {
        const { data } = await apiClient.put('/settings/notifications', prefs);
        return data;
    },
};

export interface NotificationPreferences {
    email_digest: boolean;
    action_item_reminders: boolean;
    processing_updates: boolean;
}

export interface Category {
    id: string;
    name: string;
    description: string | null;
    color: string | null;
    icon: string | null;
    parent_id: string | null;
    position: number;
    is_archived: boolean;
    note_count: number;
    action_item_count: number;
    created_at: string;
    updated_at: string;
}

export interface CategoryTreeNode extends Category {
    children: CategoryTreeNode[];
    notes: any[]; // Using any[] for now as a quick fix, ideally use NoteListItem[]
    action_items: ActionItem[];
}

export interface CategoryCreateInput {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    parent_id?: string;
    position?: number;
    is_archived?: boolean;
}

export interface Company {
    id: string;
    name: string;
    industry: string | null;
    website: string | null;
    description: string | null;
    location: string | null;
    created_at: string;
}

export interface Customer {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    job_title: string | null;
    company_id: string | null;
    company?: Company | null;
    linkedin_url: string | null;
    location: string | null;
    created_at: string;
}

export interface CustomerCreateInput {
    name: string;
    email?: string;
    phone?: string;
    job_title?: string;
    company_id?: string;
    company_name?: string;
    linkedin_url?: string;
    location?: string;
}

export interface CompanyCreateInput {
    name: string;
    industry?: string;
    website?: string;
    description?: string;
}

export const companiesApi = {
    list: async (limit = 100): Promise<Company[]> => {
        const { data } = await apiClient.get<Company[]>('/companies', { params: { limit } });
        return data;
    },

    get: async (id: string): Promise<Company> => {
        const { data } = await apiClient.get<Company>(`/companies/${id}`);
        return data;
    },

    getNotes: async (id: string): Promise<NoteListItem[]> => {
        const { data } = await apiClient.get<NoteListItem[]>(`/companies/${id}/notes`);
        return data;
    },
};

export const customersApi = {
    list: async (limit = 100): Promise<Customer[]> => {
        const { data } = await apiClient.get<Customer[]>('/customers', { params: { limit } });
        return data;
    },

    get: async (id: string): Promise<Customer> => {
        const { data } = await apiClient.get<Customer>(`/customers/${id}`);
        return data;
    },

    create: async (data: CustomerCreateInput): Promise<Customer> => {
        const { data: responseData } = await apiClient.post<Customer>('/customers', data);
        return responseData;
    },

    getNotes: async (id: string): Promise<NoteListItem[]> => {
        const { data } = await apiClient.get<NoteListItem[]>(`/customers/${id}/notes`);
        return data;
    },

    delete: async (id: string): Promise<void> => {
        await apiClient.delete(`/customers/${id}`);
    },
};

export const categoriesApi = {
    list: async (parentId?: string): Promise<Category[]> => {
        const params = parentId ? `?parent_id=${parentId}` : '';
        const { data } = await apiClient.get<Category[]>(`/categories${params}`);
        return data;
    },

    getTree: async (): Promise<CategoryTreeNode[]> => {
        const { data } = await apiClient.get<CategoryTreeNode[]>('/categories/tree');
        return data;
    },

    get: async (id: string): Promise<Category> => {
        const { data } = await apiClient.get<Category>(`/categories/${id}`);
        return data;
    },

    create: async (data: CategoryCreateInput): Promise<Category> => {
        const { data: responseData } = await apiClient.post<Category>('/categories', data);
        return responseData;
    },

    update: async (id: string, data: Partial<CategoryCreateInput>): Promise<Category> => {
        const { data: responseData } = await apiClient.put<Category>(`/categories/${id}`, data);
        return responseData;
    },

    delete: async (id: string): Promise<void> => {
        await apiClient.delete(`/categories/${id}`);
    },
    suggest: async (content: string): Promise<{ id: string; name: string; score: number }[]> => {
        const { data } = await apiClient.post('/categories/suggest', { content });
        return data;
    },
    summarize: async (id: string): Promise<{ description: string }> => {
        const { data } = await apiClient.post(`/categories/${id}/summarize`);
        return data;
    },
    getSmart: async (): Promise<any[]> => {
        const { data } = await apiClient.get('/categories/smart');
        return data;
    },
    search: async (query: string): Promise<{ id: string; name: string; score: number }[]> => {
        const { data } = await apiClient.get(`/categories/search?q=${encodeURIComponent(query)}`);
        return data;
    },
    createTemplate: async (templateName: string): Promise<{ message: string }> => {
        const { data } = await apiClient.post(`/categories/templates?template_name=${templateName}`);
        return data;
    },
};


export interface Webhook {
    id: string;
    url: string;
    events: string[];
    description: string | null;
    is_active: boolean;
    secret: string | null;
    headers: Record<string, any> | null;
    created_at: string;
    updated_at: string;
}

export interface WebhookCreateInput {
    url: string;
    events: string[];
    description?: string;
    is_active?: boolean;
    secret?: string;
    headers?: Record<string, any>;
}

export interface WebhookUpdateInput extends Partial<WebhookCreateInput> { }

export const webhooksApi = {
    list: async (): Promise<Webhook[]> => {
        const { data } = await apiClient.get<Webhook[]>('/webhooks/');
        return data;
    },
    create: async (data: WebhookCreateInput): Promise<Webhook> => {
        const { data: response } = await apiClient.post<Webhook>('/webhooks/', data);
        return response;
    },
    update: async (id: string, data: WebhookUpdateInput): Promise<Webhook> => {
        const { data: response } = await apiClient.patch<Webhook>(`/webhooks/${id}`, data);
        return response;
    },
    delete: async (id: string): Promise<void> => {
        await apiClient.delete(`/webhooks/${id}`);
    }
};

export default apiClient;
