import { useMutation } from '@tanstack/react-query';
import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp?: string;
}

export interface ChatRequest {
    message: string;
    history: ChatMessage[];
    category_id?: string;
}

export interface ChatSource {
    id: string;
    title: string | null;
    snippet: string;
    score: number;
}

export interface ChatResponse {
    answer: string;
    sources: ChatSource[];
}

export function useChat() {
    return useMutation({
        mutationFn: async (request: ChatRequest): Promise<ChatResponse> => {
            const { data } = await axios.post<ChatResponse>(`${API_BASE_URL}/chat`, request);
            return data;
        },
    });
}
