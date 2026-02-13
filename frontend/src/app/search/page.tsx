'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  FileText,
  Image,
  Mic,
  Calendar,
  ArrowLeft,
  Loader2,
  Sparkles,
  FileSearch,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SearchBar } from '@/components/search/SearchBar';
import { SearchFilters } from '@/components/search/SearchFilters';
import { useCombinedSearch, useSemanticSearch, useFulltextSearch } from '@/hooks/useSearch';
import { SearchFilters as SearchFiltersType, SearchResultItem } from '@/lib/api';
import { formatDateTime, getNoteTypeLabel } from '@/lib/utils';

function SourceIcon({ sourceType }: { sourceType: string | null }) {
  switch (sourceType) {
    case 'image':
      return <Image className="w-5 h-5 text-blue-500" />;
    case 'voice':
      return <Mic className="w-5 h-5 text-green-500" />;
    default:
      return <FileText className="w-5 h-5 text-gray-500" />;
  }
}

function SearchResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<SearchFiltersType>({});
  const [searchType, setSearchType] = useState<'combined' | 'semantic' | 'fulltext'>('combined');

  const combinedSearch = useCombinedSearch(query, 50, filters);
  const semanticSearch = useSemanticSearch(query, 50, filters);
  const fulltextSearch = useFulltextSearch(query, 50, filters);

  const { data, isLoading, error } =
    searchType === 'semantic' ? semanticSearch :
      searchType === 'fulltext' ? fulltextSearch :
        combinedSearch;

  // Update URL when query changes
  useEffect(() => {
    if (query) {
      const params = new URLSearchParams();
      params.set('q', query);
      router.replace(`/search?${params.toString()}`, { scroll: false });
    }
  }, [query, router]);

  // Update query when URL changes
  useEffect(() => {
    const urlQuery = searchParams.get('q');
    if (urlQuery && urlQuery !== query) {
      setQuery(urlQuery);
    }
  }, [searchParams]);

  const handleSearch = (newQuery: string) => {
    setQuery(newQuery);
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <Link href="/notes">
          <Button variant="ghost" size="sm" className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Notes
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Search Notes</h1>
        <SearchBar
          className="max-w-2xl"
          placeholder="Search by meaning, keywords, or phrases..."
          onSearch={handleSearch}
          autoFocus
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar - Filters */}
        <div className="lg:col-span-1 space-y-4">
          <SearchFilters filters={filters} onChange={setFilters} />

          {/* Search Type Toggle */}
          <Card>
            <CardContent className="p-4">
              <label className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3 block">
                Search Type
              </label>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="searchType"
                    value="combined"
                    checked={searchType === 'combined'}
                    onChange={() => setSearchType('combined')}
                    className="text-primary-600"
                  />
                  <span className="text-sm text-gray-700">Combined (Recommended)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="searchType"
                    value="semantic"
                    checked={searchType === 'semantic'}
                    onChange={() => setSearchType('semantic')}
                    className="text-primary-600"
                  />
                  <span className="text-sm text-gray-700">Semantic Only</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="searchType"
                    value="fulltext"
                    checked={searchType === 'fulltext'}
                    onChange={() => setSearchType('fulltext')}
                    className="text-primary-600"
                  />
                  <span className="text-sm text-gray-700">Keyword Only</span>
                </label>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                {searchType === 'combined' && 'Uses AI to find similar meaning + exact matches'}
                {searchType === 'semantic' && 'Finds notes with similar meaning'}
                {searchType === 'fulltext' && 'Finds exact keyword matches'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Results */}
        <div className="lg:col-span-3">
          {/* Results Header */}
          {query && (
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-gray-600">
                {isLoading ? (
                  'Searching...'
                ) : data ? (
                  <>
                    Found <span className="font-medium">{data.total}</span> results for "
                    <span className="font-medium">{data.query}</span>"
                  </>
                ) : null}
              </p>
            </div>
          )}

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
            </div>
          )}

          {/* Error State */}
          {error && (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-red-600">Error performing search. Please try again.</p>
              </CardContent>
            </Card>
          )}

          {/* Empty State - No Query */}
          {!query && !isLoading && (
            <Card>
              <CardContent className="py-12 text-center">
                <Search className="w-12 h-12 mx-auto text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Search Your Notes
                </h3>
                <p className="text-gray-600 max-w-md mx-auto">
                  Enter a search query to find notes by meaning, keywords, or phrases.
                  Our AI-powered semantic search understands what you're looking for.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Empty State - No Results */}
          {query && !isLoading && data && data.results.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <FileSearch className="w-12 h-12 mx-auto text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No Results Found
                </h3>
                <p className="text-gray-600 max-w-md mx-auto">
                  We couldn't find any notes matching "{query}". Try different keywords
                  or adjust your filters.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Results List */}
          {data && data.results.length > 0 && (
            <div className="space-y-4">
              {data.results.map((result: SearchResultItem) => (
                <Link key={result.id} href={`/notes/${result.id}?highlight=${encodeURIComponent(query)}`}>
                  <Card className="hover:shadow-md transition-shadow cursor-pointer">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 mt-1">
                          <SourceIcon sourceType={result.source_type} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h3 className="text-base font-medium text-gray-900 mb-1">
                                {result.title || 'Untitled Note'}
                              </h3>
                              {result.snippet && (
                                <p className="text-sm text-gray-600 line-clamp-2">
                                  {result.snippet}
                                </p>
                              )}
                            </div>
                            <div className="flex-shrink-0 text-right">
                              <div className="flex items-center gap-1 text-xs text-gray-500 mb-1">
                                <Sparkles className="w-3 h-3" />
                                <span>{(result.score * 100).toFixed(0)}% match</span>
                              </div>
                              <Badge
                                variant={
                                  result.match_type === 'semantic'
                                    ? 'primary'
                                    : result.match_type === 'fulltext'
                                      ? 'default'
                                      : 'success'
                                }
                                className="text-xs"
                              >
                                {result.match_type}
                              </Badge>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                            {result.note_type && (
                              <Badge variant="default" className="text-xs">
                                {getNoteTypeLabel(result.note_type)}
                              </Badge>
                            )}
                            {result.created_at && (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {formatDateTime(result.created_at)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-48 mb-4" />
            <div className="h-10 bg-gray-200 rounded max-w-2xl mb-6" />
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="h-64 bg-gray-200 rounded" />
              <div className="lg:col-span-3 h-96 bg-gray-200 rounded" />
            </div>
          </div>
        </div>
      }
    >
      <SearchResultsContent />
    </Suspense>
  );
}
