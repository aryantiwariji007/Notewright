'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Filter, X, Tag, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { NoteCard } from '@/components/notes/NoteCard';
import { useNotes } from '@/hooks/useNotes';
import { categoriesApi } from '@/lib/api';
import type { NoteFilters, SourceType, ProcessingStatus, Category } from '@/types/note';
import { useEffect } from 'react';

export default function NotesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<NoteFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const [labelInput, setLabelInput] = useState('');
  const [allCategories, setAllCategories] = useState<Category[]>([]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const cats = await categoriesApi.list();
        setAllCategories(cats);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      }
    };
    fetchCategories();
  }, []);

  const { data, isLoading, error } = useNotes(page, 12, {
    ...filters,
    search: search || undefined,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1); // Reset to first page on new search
  };

  const handleAddLabel = () => {
    const label = labelInput.trim().toLowerCase();
    if (label && (!filters.labels || !filters.labels.includes(label))) {
      setFilters({
        ...filters,
        labels: [...(filters.labels || []), label],
      });
      setLabelInput('');
      setPage(1);
    }
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    setFilters({
      ...filters,
      labels: filters.labels?.filter((l) => l !== labelToRemove),
    });
    setPage(1);
  };

  const handleClearFilters = () => {
    setFilters({});
    setPage(1);
  };

  const hasActiveFilters =
    filters.source_type ||
    filters.processing_status ||
    (filters.labels && filters.labels.length > 0) ||
    (filters.category_ids && filters.category_ids.length > 0);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notes</h1>
          <p className="text-gray-600">
            {data ? `${data.total} notes` : 'Loading...'}
          </p>
        </div>
        <Link href="/notes/new">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            New Note
          </Button>
        </Link>
      </div>

      {/* Search and Filters */}
      <div className="space-y-4 mb-6">
        <div className="flex gap-4">
          <form onSubmit={handleSearch} className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </form>
          <Button
            variant={showFilters || hasActiveFilters ? 'primary' : 'outline'}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="w-4 h-4 mr-2" />
            Filters
            {hasActiveFilters && (
              <span className="ml-2 px-1.5 py-0.5 text-xs bg-white text-primary-600 rounded-full">
                {(filters.labels?.length || 0) +
                  (filters.category_ids?.length || 0) +
                  (filters.source_type ? 1 : 0) +
                  (filters.processing_status ? 1 : 0)}
              </span>
            )}
            <ChevronDown className={`w-4 h-4 ml-1 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </Button>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-4">
            <div className="flex flex-wrap gap-6">
              {/* Source Type Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Source Type</label>
                <select
                  value={filters.source_type || ''}
                  onChange={(e) => {
                    setFilters({ ...filters, source_type: e.target.value as SourceType || undefined });
                    setPage(1);
                  }}
                  className="border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="">All sources</option>
                  <option value="image">Image</option>
                  <option value="voice">Voice</option>
                  <option value="text">Text</option>
                </select>
              </div>

              {/* Processing Status Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={filters.processing_status || ''}
                  onChange={(e) => {
                    setFilters({ ...filters, processing_status: e.target.value as ProcessingStatus || undefined });
                    setPage(1);
                  }}
                  className="border border-gray-300 rounded-md px-3 py-1.5 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="awaiting_context">Awaiting Context</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>

            {/* Labels Filter */}
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Labels</label>
              <div className="flex flex-wrap gap-2 items-center">
                {filters.labels?.map((label) => (
                  <Badge key={label} variant="outline" className="flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    {label}
                    <button
                      type="button"
                      onClick={() => handleRemoveLabel(label)}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddLabel();
                      }
                    }}
                    placeholder="Filter by label..."
                    className="border border-gray-300 rounded px-2 py-1 text-sm w-32 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleAddLabel}
                    disabled={!labelInput.trim()}
                    className="p-1"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Categories Filter */}
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Categories</label>
              <div className="flex flex-wrap gap-2 items-center">
                {filters.category_ids?.map((catId) => {
                  const cat = allCategories.find(c => c.id === catId);
                  if (!cat) return null;
                  return (
                    <Badge
                      key={catId}
                      variant="outline"
                      className="flex items-center gap-1"
                      style={{ backgroundColor: `${cat.color}15`, color: cat.color || '#3b82f6', borderColor: `${cat.color}30` }}
                    >
                      {cat.name}
                      <button
                        type="button"
                        onClick={() => {
                          setFilters({
                            ...filters,
                            category_ids: filters.category_ids?.filter(id => id !== catId)
                          });
                          setPage(1);
                        }}
                        className="ml-1 hover:text-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  );
                })}
                <select
                  className="border border-gray-300 rounded px-2 py-1.5 text-sm bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      const currentIds = filters.category_ids || [];
                      if (!currentIds.includes(val)) {
                        setFilters({
                          ...filters,
                          category_ids: [...currentIds, val]
                        });
                        setPage(1);
                      }
                    }
                    e.target.value = "";
                  }}
                >
                  <option value="">Filter by category...</option>
                  {allCategories
                    .filter(cat => !filters.category_ids?.includes(cat.id))
                    .map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))
                  }
                </select>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex justify-end p-2 border-t border-gray-100 mt-4">
                <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                  <X className="w-4 h-4 mr-1" />
                  Clear all filters
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Active Filters (shown even when filters panel is closed) */}
        {!showFilters && hasActiveFilters && (
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-sm text-gray-500">Filtering by:</span>
            {filters.labels?.map((label) => (
              <Badge key={label} variant="primary" className="flex items-center gap-1">
                <Tag className="w-3 h-3" />
                {label}
                <button
                  type="button"
                  onClick={() => handleRemoveLabel(label)}
                  className="ml-1 hover:text-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
        )
        }
      </div >

      {/* Notes Grid */}
      {
        isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="h-40 bg-gray-100 rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <p className="text-red-600">Error loading notes. Please try again.</p>
          </div>
        ) : data?.items.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-600 mb-4">No notes found</p>
            <Link href="/notes/new">
              <Button>Create your first note</Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data?.items.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>

            {/* Pagination */}
            {data && data.total_pages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-8">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <span className="px-4 text-sm text-gray-600">
                  Page {page} of {data.total_pages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page === data.total_pages}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )
      }
    </div >
  );
}
