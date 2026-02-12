'use client';

import { useQuery } from '@tanstack/react-query';
import { Users, Building2, Mail, Phone, ExternalLink, Plus } from 'lucide-react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  company_id: string | null;
  company?: { name: string } | null;
  created_at: string;
}

export default function CustomersPage() {
  const { data: customers, isLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: async () => {
      const { data } = await axios.get<Customer[]>(`${API_BASE_URL}/customers`);
      return data;
    },
  });

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Customer Intelligence</h1>
          <p className="text-gray-500 mt-1">Manage contacts and companies detected in your notes.</p>
        </div>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          Add Customer
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          [1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-32 bg-gray-100 rounded-lg"></div>
            </Card>
          ))
        ) : customers?.length === 0 ? (
          <Card className="col-span-full py-12 text-center">
            <Users className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No customers detected yet</h3>
            <p className="text-gray-500 max-w-sm mx-auto mt-2">
              As you take notes and Mention people or companies, they will automatically appear here.
            </p>
          </Card>
        ) : (
          customers?.map((customer) => (
            <Card key={customer.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold">
                    {customer.name[0]}
                  </div>
                  <Badge variant="outline">{customer.job_title || 'Contact'}</Badge>
                </div>
                <CardTitle className="text-lg mt-3">{customer.name}</CardTitle>
                {customer.company && (
                  <div className="flex items-center gap-1 text-sm text-gray-600 mt-1">
                    <Building2 className="w-3 h-3" />
                    {customer.company.name}
                  </div>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {customer.email && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Mail className="w-4 h-4 text-gray-400" />
                      {customer.email}
                    </div>
                  )}
                  {customer.phone && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Phone className="w-4 h-4 text-gray-400" />
                      {customer.phone}
                    </div>
                  )}
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center text-xs text-gray-400">
                  <span>Detected {formatDate(customer.created_at)}</span>
                  <Button variant="ghost" size="sm" className="h-8 text-primary-600">
                    View History
                    <ExternalLink className="w-3 h-3 ml-1" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
