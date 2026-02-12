'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Home,
  Search,
  Users,
  FolderTree,
  CheckSquare,
  Settings,
  MessageSquare,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SearchBar } from '@/components/search/SearchBar';
import { notesApi, actionItemsApi } from '@/lib/api';

const navigation = [
  { name: 'Dashboard', href: '/', icon: Home },
  { name: 'Notes', href: '/notes', icon: FileText },
  { name: 'Search', href: '/search', icon: Search },
  { name: 'Chat', href: '/chat', icon: MessageSquare },
  { name: 'Action Items', href: '/action-items', icon: CheckSquare },
  { name: 'Customers', href: '/customers', icon: Users },
  { name: 'Categories', href: '/categories', icon: FolderTree },
];

export function Sidebar() {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const handlePrefetch = (href: string) => {
    if (href === '/notes') {
      queryClient.prefetchQuery({
        queryKey: ['notes', 1, 20, undefined],
        queryFn: () => notesApi.list(1, 20),
      });
    } else if (href === '/action-items') {
      queryClient.prefetchQuery({
        queryKey: ['actionItems', 'pending'],
        queryFn: () => actionItemsApi.getPending(),
      });
    }
  };

  return (
    <div className="flex flex-col w-64 bg-white border-r border-gray-200">
      {/* Logo */}
      <div className="flex items-center h-16 px-6 border-b border-gray-200">
        <FileText className="w-8 h-8 text-primary-600" />
        <span className="ml-2 text-xl font-bold text-gray-900">NoteWright</span>
      </div>

      {/* Quick Search */}
      <div className="px-4 py-3 border-b border-gray-100">
        <SearchBar placeholder="Quick search..." className="w-full" />
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-4 space-y-1">
        {navigation.map((item) => {
          const isActive = pathname === item.href ||
            (item.href !== '/' && pathname.startsWith(item.href));

          return (
            <Link
              key={item.name}
              href={item.href}
              onMouseEnter={() => handlePrefetch(item.href)}
              className={cn(
                'flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors',
                isActive
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-700 hover:bg-gray-100'
              )}
            >
              <item.icon className="w-5 h-5 mr-3" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Settings at bottom */}
      <div className="px-4 py-4 border-t border-gray-200">
        <Link
          href="/settings"
          className={cn(
            'flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors',
            pathname === '/settings'
              ? 'bg-primary-50 text-primary-700'
              : 'text-gray-700 hover:bg-gray-100'
          )}
        >
          <Settings className="w-5 h-5 mr-3" />
          Settings
        </Link>
      </div>
    </div>
  );
}
