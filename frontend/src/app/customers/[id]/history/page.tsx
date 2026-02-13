'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, User, Building2, Mail, Phone, Calendar, History } from 'lucide-react';
import { useCustomer, useCustomerNotes } from '@/hooks/useCustomers';
import { NoteCard } from '@/components/notes/NoteCard';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';

export default function CustomerHistoryPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const { data: customer, isLoading: isLoadingCustomer } = useCustomer(id);
    const { data: notes, isLoading: isLoadingNotes } = useCustomerNotes(id);

    if (isLoadingCustomer) {
        return (
            <div className="p-8 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    if (!customer) {
        return (
            <div className="p-8 text-center text-gray-500">
                Customer not found.
            </div>
        );
    }

    return (
        <div className="p-8">
            <Link href="/customers" className="inline-flex items-center text-sm text-gray-500 hover:text-primary-600 mb-6 transition-colors">
                <ArrowLeft className="w-4 h-4 mr-1" />
                Back to Customers
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Profile Sidebar */}
                <div className="space-y-6">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex flex-col items-center text-center">
                                <div className="w-20 h-20 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-3xl font-bold mb-4">
                                    {customer.name[0]}
                                </div>
                                <h1 className="text-2xl font-bold text-gray-900">{customer.name}</h1>
                                <p className="text-gray-500">{customer.job_title || 'Contact'}</p>

                                {customer.company && (
                                    <Link
                                        href={`/companies/${customer.company_id}/history`}
                                        className="flex items-center gap-1 text-sm text-primary-600 hover:underline mt-2"
                                    >
                                        <Building2 className="w-4 h-4" />
                                        {customer.company.name}
                                    </Link>
                                )}
                                {customer.location && (
                                    <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                                        <Badge variant="outline" className="font-normal text-xs bg-gray-50 py-0 px-2 h-5 border-gray-200">
                                            {customer.location}
                                        </Badge>
                                    </div>
                                )}
                            </div>

                            <div className="mt-8 space-y-4 pt-6 border-t border-gray-100">
                                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-tight">Lead Gen Details</h3>

                                <div className="flex items-center gap-3 text-sm">
                                    <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                                    {customer.email ? (
                                        <a href={`mailto:${customer.email}`} className="text-primary-600 hover:underline truncate">
                                            {customer.email}
                                        </a>
                                    ) : (
                                        <span className="text-gray-400 italic">Email not found</span>
                                    )}
                                </div>

                                <div className="flex items-center gap-3 text-sm">
                                    <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                                    {customer.phone ? (
                                        <a href={`tel:${customer.phone}`} className="text-gray-600 hover:text-primary-600">
                                            {customer.phone}
                                        </a>
                                    ) : (
                                        <span className="text-gray-400 italic">Phone no not found</span>
                                    )}
                                </div>

                                <div className="flex items-center gap-3 text-sm">
                                    <User className="w-4 h-4 text-gray-400 shrink-0" />
                                    {customer.linkedin_url ? (
                                        <a
                                            href={customer.linkedin_url.startsWith('http') ? customer.linkedin_url : `https://${customer.linkedin_url}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-primary-600 hover:underline truncate"
                                        >
                                            LinkedIn Profile
                                        </a>
                                    ) : (
                                        <span className="text-gray-400 italic">LinkedIn not found</span>
                                    )}
                                </div>

                                <div className="flex items-center gap-3 text-sm text-gray-600">
                                    <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                                    <span>First seen {formatDate(customer.created_at)}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* History Feed */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <History className="w-5 h-5 text-gray-400" />
                            Conversation History
                        </h2>
                        <Badge variant="default" className="bg-gray-100 text-gray-700">
                            {notes?.length || 0} interaction{notes?.length !== 1 ? 's' : ''}
                        </Badge>
                    </div>

                    {isLoadingNotes ? (
                        <div className="space-y-4">
                            {[1, 2].map((i) => (
                                <div key={i} className="h-32 bg-gray-50 animate-pulse rounded-xl"></div>
                            ))}
                        </div>
                    ) : notes && notes.length > 0 ? (
                        <div className="grid grid-cols-1 gap-4">
                            {notes.map((note) => (
                                <NoteCard key={note.id} note={note} />
                            ))}
                        </div>
                    ) : (
                        <Card className="py-12 text-center">
                            <History className="w-12 h-12 mx-auto text-gray-300 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900">No history found</h3>
                            <p className="text-gray-500 mt-2 max-w-sm mx-auto">
                                Any notes capturing interaction with {customer.name} will appear here.
                            </p>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}
