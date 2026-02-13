'use client';

import { useState } from 'react';
import { useCustomers } from '@/hooks/useCustomers';
import { Users, Building2, Mail, Phone, ExternalLink, Plus, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import { CustomerModal } from '@/components/customers/CustomerModal';

export default function CustomersPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { data: customers, isLoading } = useCustomers();

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Customer Intelligence</h1>
          <p className="text-gray-500 mt-1">Manage contacts and companies detected in your notes.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Customer
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          [1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-48 bg-gray-50 rounded-lg"></div>
            </Card>
          ))
        ) : !customers || customers.length === 0 ? (
          <Card className="col-span-full py-12 text-center">
            <Users className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No customers detected yet</h3>
            <p className="text-gray-500 max-w-sm mx-auto mt-2">
              As you take notes and Mention people or companies, they will automatically appear here.
            </p>
          </Card>
        ) : (
          customers.map((customer) => (
            <Card key={customer.id} className="hover:shadow-md transition-shadow flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold">
                    {customer.name[0]}
                  </div>
                  <Badge variant="outline">{customer.job_title || 'Contact'}</Badge>
                </div>
                <CardTitle className="text-lg mt-3">{customer.name}</CardTitle>
                {customer.company && (
                  <Link
                    href={`/companies/${customer.company_id}/history`}
                    className="flex items-center gap-1 text-sm text-primary-600 hover:underline mt-1"
                  >
                    <Building2 className="w-3 h-3" />
                    {customer.company.name}
                  </Link>
                )}
              </CardHeader>
              <CardContent className="flex-1">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Mail className="w-4 h-4 text-gray-400" />
                    {customer.email || <span className="text-gray-300 italic">No email detected</span>}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Phone className="w-4 h-4 text-gray-400" />
                    {customer.phone || <span className="text-gray-300 italic">No phone detected</span>}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Users className="w-4 h-4 text-gray-400" />
                    {customer.location || <span className="text-gray-300 italic">No location detected</span>}
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center text-xs text-gray-400">
                  <span>Detected {formatDate(customer.created_at)}</span>
                  <Link href={`/customers/${customer.id}/history`}>
                    <Button variant="ghost" size="sm" className="h-8 text-primary-600">
                      View History
                      <ExternalLink className="w-3 h-3 ml-1" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <CustomerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}
