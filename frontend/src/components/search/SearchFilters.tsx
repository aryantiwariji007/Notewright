'use client';

import { useState } from 'react';
import { Filter, X, Calendar, FileText, Image, Mic, Tag } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SearchFilters as SearchFiltersType } from '@/lib/api';

interface SearchFiltersProps {
  filters: SearchFiltersType;
  onChange: (filters: SearchFiltersType) => void;
  className?: string;
}

const SOURCE_TYPES = [
  { value: 'text', label: 'Text', icon: FileText },
  { value: 'image', label: 'Image', icon: Image },
  { value: 'voice', label: 'Voice', icon: Mic },
];

const NOTE_TYPES = [
  { value: 'meeting', label: 'Meeting' },
  { value: 'idea', label: 'Idea' },
  { value: 'feature_request', label: 'Feature Request' },
  { value: 'general', label: 'General' },
];

export function SearchFilters({ filters, onChange, className = '' }: SearchFiltersProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const activeFilterCount = [
    filters.source_type,
    filters.note_type,
    filters.date_from,
    filters.date_to,
    filters.tags?.length,
  ].filter(Boolean).length;

  const updateFilter = (key: keyof SearchFiltersType, value: string | string[] | undefined) => {
    const newFilters = { ...filters };
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
      delete newFilters[key];
    } else {
      (newFilters as Record<string, unknown>)[key] = value;
    }
    onChange(newFilters);
  };

  const clearFilters = () => {
    onChange({});
  };

  const toggleSourceType = (type: string) => {
    updateFilter('source_type', filters.source_type === type ? undefined : type);
  };

  const toggleNoteType = (type: string) => {
    updateFilter('note_type', filters.note_type === type ? undefined : type);
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-lg ${className}`}>
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50"
      >
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-700">Filters</span>
          {activeFilterCount > 0 && (
            <Badge variant="primary" className="text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </div>
        <span className="text-xs text-gray-500">
          {isExpanded ? 'Hide' : 'Show'}
        </span>
      </button>

      {/* Filter Content */}
      {isExpanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-gray-100">
          {/* Source Type */}
          <div className="pt-4">
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
              Source Type
            </label>
            <div className="flex flex-wrap gap-2">
              {SOURCE_TYPES.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => toggleSourceType(value)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-full border transition-colors ${
                    filters.source_type === value
                      ? 'bg-primary-100 border-primary-300 text-primary-700'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Note Type */}
          <div>
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
              Note Type
            </label>
            <div className="flex flex-wrap gap-2">
              {NOTE_TYPES.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => toggleNoteType(value)}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                    filters.note_type === value
                      ? 'bg-primary-100 border-primary-300 text-primary-700'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Date Range */}
          <div>
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
              Date Range
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">From</label>
                <div className="relative">
                  <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={filters.date_from?.split('T')[0] || ''}
                    onChange={(e) => updateFilter('date_from', e.target.value || undefined)}
                    className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">To</label>
                <div className="relative">
                  <Calendar className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={filters.date_to?.split('T')[0] || ''}
                    onChange={(e) => updateFilter('date_to', e.target.value || undefined)}
                    className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Tags Input */}
          <div>
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
              Tags
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {filters.tags?.map((tag) => (
                <Badge key={tag} variant="default" className="flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  {tag}
                  <button
                    onClick={() => updateFilter('tags', filters.tags?.filter((t) => t !== tag))}
                    className="ml-1 hover:text-red-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <input
              type="text"
              placeholder="Add tag and press Enter"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                  const newTag = e.currentTarget.value.trim();
                  const currentTags = filters.tags || [];
                  if (!currentTags.includes(newTag)) {
                    updateFilter('tags', [...currentTags, newTag]);
                  }
                  e.currentTarget.value = '';
                }
              }}
              className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          {/* Clear Filters */}
          {activeFilterCount > 0 && (
            <div className="pt-2 border-t border-gray-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="text-gray-500"
              >
                <X className="w-4 h-4 mr-1" />
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
