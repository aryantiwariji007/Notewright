'use client';

import { FolderTree } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';

export default function CategoriesPage() {
  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
        <p className="text-gray-600">Organize notes into categories</p>
      </div>

      {/* Coming Soon Notice */}
      <Card className="max-w-2xl">
        <CardContent className="py-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-primary-100 rounded-full flex items-center justify-center">
            <FolderTree className="w-8 h-8 text-primary-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Categories Coming in Phase 6
          </h2>
          <p className="text-gray-600 mb-6">
            Organize your notes with hierarchical categories. Notes can belong
            to multiple categories for flexible organization.
          </p>
          <div className="text-left max-w-md mx-auto">
            <p className="text-sm font-medium text-gray-700 mb-2">
              Planned features:
            </p>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>- Hierarchical category tree</li>
              <li>- Multi-category note assignment</li>
              <li>- Category-based filtering</li>
              <li>- Note linking and relationships</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
