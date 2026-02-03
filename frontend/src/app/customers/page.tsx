'use client';

import { Users, Sparkles } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';

export default function CustomersPage() {
  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <p className="text-gray-600">View and manage customer profiles</p>
      </div>

      {/* Coming Soon Notice */}
      <Card className="max-w-2xl">
        <CardContent className="py-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-primary-100 rounded-full flex items-center justify-center">
            <Users className="w-8 h-8 text-primary-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Customer Intelligence Coming in Phase 5
          </h2>
          <p className="text-gray-600 mb-6">
            Customer profiles will be automatically created when customers are
            mentioned in your notes. You'll be able to see all notes, action items,
            and meeting history for each customer.
          </p>
          <div className="text-left max-w-md mx-auto">
            <p className="text-sm font-medium text-gray-700 mb-2">
              Planned features:
            </p>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>- Auto-detect customer names from notes</li>
              <li>- Customer profile pages with all associated notes</li>
              <li>- Meeting history and timeline</li>
              <li>- Feature requests by customer</li>
              <li>- Customer-specific action items</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
