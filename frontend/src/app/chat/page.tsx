'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Loader2, Sparkles, ArrowLeft, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { useChat, ChatMessage } from '@/hooks/useChat';
import { cn } from '@/lib/utils';

export default function ChatPage() {
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            role: 'assistant',
            content: "Hello! I'm your NoteWright assistant. Ask me anything about your notes, and I'll find the information for you.",
        },
    ]);

    const chatMutation = useChat();
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!input.trim() || chatMutation.isPending) return;

        const userMessage: ChatMessage = { role: 'user', content: input };
        const newMessages = [...messages, userMessage];
        setMessages(newMessages);
        setInput('');

        try {
            const response = await chatMutation.mutateAsync({
                message: input,
                history: newMessages.slice(1), // Exclude greeting
            });

            setMessages((prev) => [
                ...prev,
                { role: 'assistant', content: response.answer },
            ]);
        } catch (error) {
            setMessages((prev) => [
                ...prev,
                { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' },
            ]);
        }
    };

    return (
        <div className="flex flex-col h-[calc(100vh-64px)] max-w-4xl mx-auto p-4 md:p-8">
            {/* Header */}
            <div className="flex items-center gap-4 mb-6">
                <Link href="/">
                    <Button variant="ghost" size="sm">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back
                    </Button>
                </Link>
                <div className="flex items-center gap-2">
                    <MessageSquare className="w-6 h-6 text-primary-600" />
                    <h1 className="text-2xl font-bold text-gray-900">NoteWright Chat</h1>
                </div>
            </div>

            {/* Chat Messages */}
            <Card className="flex-1 overflow-hidden flex flex-col mb-4">
                <div
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth"
                >
                    {messages.map((msg, i) => (
                        <div
                            key={i}
                            className={cn(
                                "flex gap-3 max-w-[80%]",
                                msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
                            )}
                        >
                            <div className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                                msg.role === 'user' ? "bg-primary-100" : "bg-gray-100"
                            )}>
                                {msg.role === 'user' ? (
                                    <User className="w-4 h-4 text-primary-600" />
                                ) : (
                                    <Bot className="w-4 h-4 text-gray-600" />
                                )}
                            </div>
                            <div className={cn(
                                "p-3 rounded-lg text-sm",
                                msg.role === 'user'
                                    ? "bg-primary-600 text-white rounded-tr-none"
                                    : "bg-gray-100 text-gray-800 rounded-tl-none"
                            )}>
                                {msg.content}
                            </div>
                        </div>
                    ))}
                    {chatMutation.isPending && (
                        <div className="flex gap-3 max-w-[80%] mr-auto">
                            <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                                <Bot className="w-4 h-4 text-gray-600" />
                            </div>
                            <div className="bg-gray-100 p-3 rounded-lg rounded-tl-none flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                                <span className="text-sm text-gray-500 italic">Thinking...</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Input Area */}
                <div className="p-4 border-t border-gray-100">
                    <form onSubmit={handleSend} className="flex gap-2">
                        <input
                            type="text"
                            placeholder="Ask a question about your notes..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            className="flex-1 bg-gray-50 border-none rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-primary-500 outline-none"
                            autoFocus
                        />
                        <Button
                            type="submit"
                            disabled={!input.trim() || chatMutation.isPending}
                            size="sm"
                        >
                            <Send className="w-4 h-4" />
                        </Button>
                    </form>
                    <p className="text-[10px] text-gray-400 mt-2 text-center">
                        NoteWright AI can make mistakes. Verify important information from your source notes.
                    </p>
                </div>
            </Card>

            {/* Stats/Hints */}
            <div className="grid grid-cols-2 gap-4">
                <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-100">
                    <p className="font-semibold mb-1 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-yellow-500" />
                        Try asking:
                    </p>
                    <ul className="list-disc list-inside space-y-1">
                        <li>"Summarize my meeting with Sarah"</li>
                        <li>"What were the action items from Tuesday?"</li>
                        <li>"Find all my notes about project X"</li>
                    </ul>
                </div>
                <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-100">
                    <p className="font-semibold mb-1">How it works:</p>
                    <p>We use semantic search to find relevant notes and use AI to synthesize an answer focused on your question.</p>
                </div>
            </div>
        </div>
    );
}
