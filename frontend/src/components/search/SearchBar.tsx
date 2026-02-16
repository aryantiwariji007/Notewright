'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Loader2, FileText, Image, Mic } from 'lucide-react';
import { useQuickSearch } from '@/hooks/useSearch';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDateTime } from '@/lib/utils';

interface SearchBarProps {
  className?: string;
  placeholder?: string;
  onSearch?: (query: string) => void;
  autoFocus?: boolean;
}

function SourceIcon({ sourceType }: { sourceType: string | null }) {
  switch (sourceType) {
    case 'image':
      return <Image className="w-4 h-4 text-gray-400" />;
    case 'voice':
      return <Mic className="w-4 h-4 text-gray-400" />;
    default:
      return <FileText className="w-4 h-4 text-gray-400" />;
  }
}

export function SearchBar({
  className = '',
  placeholder = 'Search notes...',
  onSearch,
  autoFocus = false,
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebounce(query, 300);
  const { data, isLoading } = useQuickSearch(debouncedQuery);

  const results = data?.results || [];

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset selection when results change
  useEffect(() => {
    setSelectedIndex(-1);
  }, [results]);

  const handleSearch = useCallback(() => {
    if (query.trim()) {
      if (onSearch) {
        onSearch(query);
      } else {
        router.push(`/search?q=${encodeURIComponent(query)}`);
      }
      setIsOpen(false);
    }
  }, [query, onSearch, router]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && results[selectedIndex]) {
        router.push(`/notes/${results[selectedIndex].id}?highlight=${encodeURIComponent(query)}`);
        setIsOpen(false);
      } else {
        handleSearch();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const clearQuery = () => {
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm"
        />
        {query && (
          <button
            onClick={clearQuery}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <X className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Dropdown */}
      {isOpen && query.length >= 2 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="p-4 text-center text-gray-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
              <span className="text-sm">Searching...</span>
            </div>
          ) : results.length > 0 ? (
            <>
              <ul>
                {results.map((result, index) => (
                  <li key={result.id}>
                    <button
                      onClick={() => {
                        router.push(`/notes/${result.id}?highlight=${encodeURIComponent(query)}`);
                        setIsOpen(false);
                      }}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-50 flex items-start gap-3 ${selectedIndex === index ? 'bg-gray-50' : ''
                        }`}
                    >
                      <SourceIcon sourceType={result.source_type} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {result.title || 'Untitled Note'}
                        </p>
                        {result.snippet && (
                          <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">
                            {result.snippet}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          {result.created_at && (
                            <span className="text-xs text-gray-400">
                              {formatDateTime(result.created_at)}
                            </span>
                          )}
                          <span className="text-xs text-gray-400">
                            Score: {(result.score * 100).toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                onClick={handleSearch}
                className="w-full px-4 py-2 text-sm text-primary-600 hover:bg-gray-50 border-t border-gray-100"
              >
                See all results for "{query}"
              </button>
            </>
          ) : (
            <div className="p-4 text-center text-gray-500">
              <p className="text-sm">No results found</p>
              <button
                onClick={handleSearch}
                className="text-sm text-primary-600 hover:underline mt-1"
              >
                Search for "{query}"
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
