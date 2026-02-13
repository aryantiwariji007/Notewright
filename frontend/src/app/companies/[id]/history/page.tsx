'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Building2, Users, History, Mail, Globe, Calendar } from 'lucide-react';
import { useCompany, useCompanyNotes } from '@/hooks/useCustomers';
import { NoteCard } from '@/components/notes/NoteCard';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

export default function CompanyHistoryPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const { data: company, isLoading: isLoadingCompany } = useCompany(id);
    const { data: notes, isLoading: isLoadingNotes } = useCompanyNotes(id);

    if (isLoadingCompany) {
        return (
            <div className="p-8 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    if (!company) {
        return (
            <div className="p-8 text-center text-gray-500">
                Company not found.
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
                {/* Company Sidebar */}
                <div className="space-y-6">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex flex-col items-center text-center">
                                <div className="w-20 h-20 rounded-xl bg-gray-100 flex items-center justify-center text-gray-700 text-3xl font-bold mb-4">
                                    <Building2 className="w-10 h-10" />
                                </div>
                                <h1 className="text-2xl font-bold text-gray-900">{company.name}</h1>
                                <Badge variant="outline" className="mt-2">{company.industry || 'Organization'}</Badge>
                            </div>

                            <div className="mt-8 space-y-4 pt-6 border-t border-gray-100">
                                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-tight">Organization Info</h3>
                                {company.website && (
                                    <div className="flex items-center gap-3 text-sm text-gray-600">
                                        <Globe className="w-4 h-4 text-gray-400" />
                                        <a href={company.website} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                            {company.website.replace(/^https?:\/\//, '')}
                                        </a>
                                    </div>
                                )}
                                <div className="flex items-center gap-3 text-sm text-gray-600">
                                    <Calendar className="w-4 h-4 text-gray-400" />
                                    First detected {new Date(company.created_at).toLocaleDateString()}
                                </div>
                                {company.description && (
                                    <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                                        {company.description}
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* History Feed */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <History className="w-5 h-5 text-gray-400" />
                            Company Interaction History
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
                            <h3 className="text-lg font-medium text-gray-900">No company history</h3>
                            <p className="text-gray-500 mt-2 max-w-sm mx-auto">
                                Any notes linked to contacts at {company.name} will be aggregated here.
                            </p>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}
