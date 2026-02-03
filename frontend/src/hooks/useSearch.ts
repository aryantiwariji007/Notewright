'use client';

import { useQuery } from '@tanstack/react-query';
import { searchApi, SearchFilters, SearchResponse } from '@/lib/api';

export function useSemanticSearch(
  query: string,
  limit = 20,
  filters?: SearchFilters,
  scoreThreshold = 0.3
) {
  return useQuery<SearchResponse>({
    queryKey: ['search', 'semantic', query, limit, filters, scoreThreshold],
    queryFn: () => searchApi.semantic(query, limit, filters, scoreThreshold),
    enabled: query.length >= 2,
  });
}

export function useFulltextSearch(
  query: string,
  limit = 20,
  filters?: SearchFilters
) {
  return useQuery<SearchResponse>({
    queryKey: ['search', 'fulltext', query, limit, filters],
    queryFn: () => searchApi.fulltext(query, limit, filters),
    enabled: query.length >= 2,
  });
}

export function useCombinedSearch(
  query: string,
  limit = 20,
  filters?: SearchFilters,
  semanticWeight = 0.7
) {
  return useQuery<SearchResponse>({
    queryKey: ['search', 'combined', query, limit, filters, semanticWeight],
    queryFn: () => searchApi.combined(query, limit, filters, semanticWeight),
    enabled: query.length >= 2,
  });
}

export function useQuickSearch(query: string, limit = 10) {
  return useQuery<SearchResponse>({
    queryKey: ['search', 'quick', query, limit],
    queryFn: () => searchApi.quick(query, limit),
    enabled: query.length >= 2,
  });
}
