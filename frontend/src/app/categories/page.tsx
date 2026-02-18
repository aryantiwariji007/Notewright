'use client';

import {
  FolderTree,
  Plus,
  Tag,
  X,
  Loader2,
  Sparkles,
  Zap,
  CheckSquare,
  Clock,
  BrainCircuit,
  Search,
  Wand2,
  FileText
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useEffect, useState } from 'react';
import { categoriesApi, Category, CategoryTreeNode, notesApi } from '@/lib/api';
import type { NoteListItem } from '@/types/note';
import { CategoryTree } from '@/components/categories/CategoryTree';
import { CategoryTemplates } from '@/components/categories/CategoryTemplates';
import { DraggableNote } from '@/components/categories/DraggableNote';
import { cn, formatDate } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useChat, ChatMessage } from '@/hooks/useChat';
import { useDebounce } from '@/hooks/useDebounce';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [applyingTemplate, setApplyingTemplate] = useState(false);
  const [uncategorizedNotes, setUncategorizedNotes] = useState<NoteListItem[]>([]);
  const [currentCategory, setCurrentCategory] = useState<Partial<Category>>({
    name: '',
    description: '',
    color: '#3b82f6',
    icon: 'Tag',
    is_archived: false,
    position: 0
  });
  const [chatCategory, setChatCategory] = useState<Category | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const debouncedCategorySearchQuery = useDebounce(categorySearchQuery, 300);
  const [isSearchingCategories, setIsSearchingCategories] = useState(false);
  const [smartCategories, setSmartCategories] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [addingToCategory, setAddingToCategory] = useState<string | null>(null);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const [treeData, smartData] = await Promise.all([
        categoriesApi.getTree(),
        categoriesApi.getSmart()
      ]);
      setCategories(treeData);
      setSmartCategories(smartData);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    } finally {
      setLoading(false);
    }
  };
  const [allNotes, setAllNotes] = useState<NoteListItem[]>([]);

  const fetchNotes = async (query?: string) => {
    try {
      const search = query !== undefined ? query : debouncedSearchQuery;
      // Fetch more notes for the repository
      const data = await notesApi.list(1, search ? 50 : 20, {
        search: search || undefined
      });
      setAllNotes(data.items);
      setUncategorizedNotes(data.items.filter(n => !n.categories || n.categories.length === 0));
    } catch (error) {
      console.error('Failed to fetch notes:', error);
    }
  };

  const handleAutoSummarize = async () => {
    if (!currentCategory.id) return;
    try {
      setIsSummarizing(true);
      const { description } = await categoriesApi.summarize(currentCategory.id);
      setCurrentCategory(prev => ({ ...prev, description }));
    } catch (error) {
      console.error('Failed to summarize:', error);
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleGetSuggestions = async (note: NoteListItem) => {
    try {
      setIsSuggesting(true);
      const content = note.summary || note.title || '';
      const suggested = await categoriesApi.suggest(content);
      setSuggestions(suggested);
    } catch (error) {
      console.error('Failed to get suggestions:', error);
    } finally {
      setIsSuggesting(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchNotes(debouncedSearchQuery);
  }, [debouncedSearchQuery]);

  useEffect(() => {
    const searchCategories = async () => {
      if (debouncedCategorySearchQuery.length > 2) {
        setIsSearchingCategories(true);
        try {
          const results = await categoriesApi.search(debouncedCategorySearchQuery);
          setSuggestions(results);
        } catch (err) {
          console.error("Search failed:", err);
        } finally {
          setIsSearchingCategories(false);
        }
      } else {
        setSuggestions([]);
        setIsSearchingCategories(false);
      }
    };
    searchCategories();
  }, [debouncedCategorySearchQuery]);

  // Clear search when modal closes
  useEffect(() => {
    if (!addingToCategory) {
      setSearchQuery('');
    }
  }, [addingToCategory]);

  const handleApplyTemplate = async (templateName: string) => {
    try {
      setApplyingTemplate(true);
      await categoriesApi.createTemplate(templateName);
      await fetchCategories();
      await fetchNotes();
    } catch (error) {
      console.error('Failed to apply template:', error);
      alert('Failed to apply template');
    } finally {
      setApplyingTemplate(false);
    }
  };

  const handleReorder = async (id: string, newPosition: number, newParentId?: string | null) => {
    try {
      await categoriesApi.update(id, {
        position: newPosition,
        parent_id: newParentId === undefined ? undefined : (newParentId || undefined)
      });
      fetchCategories();
    } catch (error) {
      console.error('Failed to reorder:', error);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: currentCategory.name!,
        description: currentCategory.description || undefined,
        color: currentCategory.color || undefined,
        icon: currentCategory.icon || undefined,
        parent_id: currentCategory.parent_id || undefined,
        is_archived: currentCategory.is_archived || false,
        position: currentCategory.position || 0,
      };

      if (currentCategory.id) {
        await categoriesApi.update(currentCategory.id, payload);
      } else {
        await categoriesApi.create(payload);
      }
      setIsEditing(false);
      fetchCategories();
    } catch (error) {
      console.error('Failed to save category:', error);
      alert('Failed to save category');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category? All its subcategories will also be deleted.')) return;
    try {
      await categoriesApi.delete(id);
      fetchCategories();
    } catch (error) {
      console.error('Failed to delete category:', error);
      alert('Failed to delete category');
    }
  };

  const startEdit = (category: Category) => {
    setCurrentCategory(category);
    setIsEditing(true);
    setChatCategory(null);
  };

  const handleChat = (category: Category) => {
    setChatCategory(category);
    setIsEditing(false);
  };

  const handleArchive = async (category: Category) => {
    try {
      await categoriesApi.update(category.id, { is_archived: !category.is_archived });
      fetchCategories();
    } catch (error) {
      console.error('Failed to archive:', error);
    }
  };

  const handleNoteDrop = async (noteId: string, categoryId: string) => {
    try {
      // Find the note to get its current categories
      const note = allNotes.find(n => n.id === noteId);
      const currentCategoryIds = note?.categories?.map(c => c.id) || [];

      // Add the new category ID if not already present
      if (!currentCategoryIds.includes(categoryId)) {
        const newCategoryIds = [...currentCategoryIds, categoryId];
        await notesApi.update(noteId, { category_ids: newCategoryIds });
        await fetchCategories(); // Refresh tree (counts and nested notes)
        await fetchNotes(); // Refresh note repository
      }
    } catch (error) {
      console.error('Failed to assign note to category:', error);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-12">
        <div>
          <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">Collections</h1>
          <p className="text-gray-500 mt-2 text-lg">Organize your knowledge ecosystem with precision.</p>
        </div>
        <Button
          onClick={() => {
            setCurrentCategory({
              name: '',
              description: '',
              color: '#3b82f6',
              icon: 'Tag',
              is_archived: false,
              position: 0
            });
            setIsEditing(true);
            setChatCategory(null);
          }}
          className="flex items-center gap-2 shadow-lg rounded-2xl py-7 px-8 text-base transition-transform hover:scale-105 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          New Collection
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left: Templates, Smart Collections & Note Repository */}
        <div className="lg:col-span-3 space-y-10">
          <CategoryTemplates
            onApply={handleApplyTemplate}
            isLoading={applyingTemplate}
          />

          {smartCategories.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">Smart Collections</h2>
              <div className="space-y-2">
                {smartCategories.map(cat => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between p-3 bg-white border border-gray-100 rounded-2xl hover:border-primary-200 transition-all group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
                        style={{ backgroundColor: cat.color || '#3b82f6' }}
                      >
                        {cat.id === 'smart_action_items' ? <CheckSquare className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
                      </div>
                      <span className="text-sm font-semibold text-gray-700">{cat.name}</span>
                    </div>
                    <span className="text-[10px] font-bold bg-gray-50 text-gray-400 px-2 py-1 rounded-full group-hover:bg-primary-50 group-hover:text-primary-600 transition-colors">
                      {cat.note_count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Middle: Category Tree with Semantic Search */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-col gap-4">
            <div className="relative group">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary-400">
                {isSearchingCategories ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              </div>
              <input
                type="text"
                value={categorySearchQuery}
                placeholder="Find collections by purpose (e.g. 'backend architecture')..."
                className="w-full pl-11 pr-12 py-4 bg-white border border-gray-100 rounded-[1.5rem] shadow-sm focus:ring-4 focus:ring-primary-100 transition-all placeholder:text-gray-400 text-sm font-medium text-gray-900"
                onChange={(e) => {
                  setCategorySearchQuery(e.target.value);
                }}
              />
              {categorySearchQuery && (
                <button
                  onClick={() => {
                    setCategorySearchQuery('');
                    setSuggestions([]);
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full text-gray-400 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Search Results Display */}
            <AnimatePresence>
              {suggestions.length > 0 && categorySearchQuery.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-3 mb-4"
                >
                  <div className="flex items-center gap-2 px-1">
                    <Sparkles className="w-3 h-3 text-primary-500" />
                    <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Top Semantic Matches</h3>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {suggestions.map((res) => (
                      <div
                        key={res.id}
                        className="flex items-center justify-between p-4 bg-primary-50/30 border border-primary-100 rounded-2xl hover:bg-primary-50 hover:border-primary-200 transition-all cursor-pointer group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary-100 text-primary-600 flex items-center justify-center">
                            <Tag className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-sm font-bold text-gray-700">{res.name}</span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <div className="h-1 w-16 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-primary-500"
                                  style={{ width: `${Math.min(100, (res.score || 0) * 100)}%` }}
                                />
                              </div>
                              <span className="text-[8px] font-black text-primary-500 uppercase tracking-tighter">
                                {Math.round((res.score || 0) * 100)}% RELEVANCE
                              </span>
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[10px] font-bold text-primary-600 hover:text-primary-700 hover:bg-white rounded-xl"
                          onClick={() => {
                            // Find category in tree and scroll or just highlight?
                            // For now, let's just trigger an highlight if we had one
                          }}
                        >
                          Focus
                        </Button>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-6 text-gray-400 bg-gray-50/50 rounded-3xl border border-gray-100">
                <div className="relative">
                  <Loader2 className="w-12 h-12 animate-spin text-primary-500" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Tag className="w-4 h-4 text-primary-200" />
                  </div>
                </div>
                <p className="text-sm font-medium animate-pulse">Synchronizing your collections...</p>
              </div>
            ) : categories.length === 0 ? (
              <Card className="p-24 text-center border-dashed border-2 bg-gray-50/30 rounded-3xl">
                <div className="w-20 h-20 mx-auto mb-6 bg-white rounded-3xl flex items-center justify-center text-gray-300 shadow-xl ring-1 ring-gray-100">
                  <FolderTree className="w-10 h-10" />
                </div>
                <h3 className="text-2xl font-black text-gray-900 mb-2">Empty Ecosystem</h3>
                <p className="text-gray-500 mb-10 max-w-xs mx-auto text-sm leading-relaxed">Your knowledge base is ready for structure. Start by creating a collection or using one of our curated templates.</p>
                <Button variant="outline" onClick={() => setIsEditing(true)} className="rounded-2xl px-10 py-6 border-2 hover:bg-white hover:text-primary-600 hover:border-primary-200 transition-all">
                  Initialize Structure
                </Button>
              </Card>
            ) : (
              <div className="bg-gray-50/50 p-6 rounded-3xl border border-gray-100 space-y-4">
                <CategoryTree
                  categories={categories}
                  onReorder={handleReorder}
                  onEdit={startEdit}
                  onDelete={handleDelete}
                  onArchive={handleArchive}
                  onNoteDrop={handleNoteDrop}
                  onAddNote={(id) => setAddingToCategory(id)}
                  onPin={() => { }}
                  onChat={handleChat}
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Edit Panel */}
        <div className="lg:col-span-3">
          {isEditing ? (
            <Card className="sticky top-8 rounded-[2rem] shadow-2xl border-none overflow-hidden ring-1 ring-black/5 bg-white/80 backdrop-blur-xl">
              <div className="h-3 w-full animate-pulse transition-colors" style={{ backgroundColor: currentCategory.color || '#3b82f6' }} />
              <CardHeader className="flex flex-row items-center justify-between pb-4 pt-8 px-8">
                <h2 className="font-black text-xl text-gray-900 tracking-tight">
                  {currentCategory.id ? 'Modify' : 'Create'}
                </h2>
                <Button
                  variant="ghost"
                  className="p-2 h-auto rounded-full hover:bg-gray-100/50"
                  onClick={() => setIsEditing(false)}
                >
                  <X className="w-6 h-6 text-gray-400" />
                </Button>
              </CardHeader>
              <CardContent className="px-8 pb-10 space-y-8">
                <form onSubmit={handleSave} className="space-y-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Identity</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Mastermind Research"
                      value={currentCategory.name}
                      onChange={e => setCurrentCategory({ ...currentCategory, name: e.target.value })}
                      className="w-full px-5 py-4 bg-gray-100/50 border-none rounded-2xl focus:ring-4 focus:ring-primary-100 transition-all font-bold text-gray-800 placeholder:font-normal"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Purpose</label>
                      {currentCategory.id && (
                        <button
                          type="button"
                          onClick={handleAutoSummarize}
                          disabled={isSummarizing}
                          className="flex items-center gap-1.5 text-[10px] font-bold text-primary-500 hover:text-primary-600 transition-colors disabled:opacity-50"
                        >
                          {isSummarizing ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          Auto-Summarize
                        </button>
                      )}
                    </div>
                    <textarea
                      value={currentCategory.description || ''}
                      placeholder="Define the scope of this collection..."
                      onChange={e => setCurrentCategory({ ...currentCategory, description: e.target.value })}
                      rows={4}
                      className="w-full px-5 py-4 bg-gray-100/50 border-none rounded-2xl focus:ring-4 focus:ring-primary-100 transition-all text-sm leading-relaxed"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Visual Signature</label>
                      <div className="flex gap-4 items-center bg-gray-100/50 p-3 rounded-2xl ring-1 ring-gray-100">
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden shadow-inner ring-2 ring-white">
                          <input
                            type="color"
                            value={currentCategory.color || '#3b82f6'}
                            onChange={e => setCurrentCategory({ ...currentCategory, color: e.target.value })}
                            className="absolute inset-[-50%] w-[200%] h-[200%] cursor-pointer border-none p-0"
                          />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-mono font-bold text-gray-500 uppercase tracking-tighter">{currentCategory.color}</p>
                          <p className="text-[10px] text-gray-400">Click icon to change</p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Ancestry</label>
                      <div className="relative">
                        <select
                          value={currentCategory.parent_id || ''}
                          onChange={e => setCurrentCategory({ ...currentCategory, parent_id: e.target.value || undefined })}
                          className="w-full px-5 py-4 bg-gray-100/50 border-none rounded-2xl focus:ring-4 focus:ring-primary-100 text-sm font-bold appearance-none cursor-pointer"
                        >
                          <option value="">Independent (Root)</option>
                          {categories.map(c => (
                            c.id !== currentCategory.id && <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                        <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 px-1">
                          <FolderTree className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  </div>



                  <div className="flex flex-col gap-3 pt-4">
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full rounded-2xl py-6 font-black text-lg shadow-xl shadow-primary-500/20 active:translate-y-1 active:shadow-inner transition-all"
                    >
                      {currentCategory.id ? 'Save Changes' : 'Manifest Collection'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full rounded-2xl py-4 font-bold text-gray-400 hover:text-gray-600"
                      onClick={() => setIsEditing(false)}
                    >
                      Discard Draft
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : chatCategory ? (
            <CategoryChat category={chatCategory} onClose={() => setChatCategory(null)} />
          ) : (
            <div className="flex flex-col items-center justify-center p-12 bg-gray-50/50 rounded-[2.5rem] border-2 border-dashed border-gray-100 aspect-square">
              <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center shadow-sm mb-6 ring-1 ring-gray-100">
                <Tag className="w-6 h-6 text-gray-200" />
              </div>
              <h3 className="text-gray-400 font-bold text-sm">Selection Required</h3>
              <p className="text-[11px] text-gray-300 text-center mt-2 max-w-[150px] leading-relaxed font-medium">Select a collection to modify its properties or define its lineage.</p>
            </div>
          )}
        </div>
      </div>

      {/* Note Selection Modal */}
      <AnimatePresence>
        {addingToCategory && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAddingToCategory(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="p-8 border-b border-gray-100">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-2xl font-black text-gray-900">Add to Collection</h2>
                    <p className="text-sm text-gray-500 font-medium">Select documents to organize into this branch.</p>
                  </div>
                  <Button
                    variant="ghost"
                    className="p-2 rounded-full hover:bg-gray-100"
                    onClick={() => setAddingToCategory(null)}
                  >
                    <X className="w-6 h-6 text-gray-400" />
                  </Button>
                </div>

                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary-500 transition-colors">
                    <Search className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    placeholder="Search documents by title or content..."
                    className="w-full pl-11 pr-4 py-4 bg-gray-50 border-none rounded-2xl text-sm font-medium focus:ring-4 focus:ring-primary-100 transition-all text-gray-900"
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-8 pt-4 space-y-6">
                {/* Section 1: Existing Notes */}
                {(() => {
                  const existing = allNotes.filter(n => n.categories?.some(c => c.id === addingToCategory));
                  if (existing.length === 0) return null;
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 px-1 mb-1">
                        <CheckSquare className="w-3.5 h-3.5 text-green-500" />
                        <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Already in this Collection</h3>
                      </div>
                      {existing.map(note => (
                        <div
                          key={note.id}
                          className="flex items-center justify-between p-4 rounded-2xl border bg-green-50/30 border-green-100 opacity-80 cursor-default"
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-green-100 text-green-600 flex items-center justify-center">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-bold text-gray-900 truncate text-sm">{note.title || 'Untitled Document'}</h4>
                              <p className="text-[10px] text-gray-600 font-medium truncate mt-0.5">
                                {note.summary || 'Included in this branch'}
                              </p>
                            </div>
                          </div>
                          <div className="px-3 py-1 bg-green-100 text-green-700 rounded-full">
                            <span className="text-[9px] font-black uppercase tracking-widest">Active</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {/* Section 2: Available Notes */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-1 mb-1">
                    <Plus className="w-3.5 h-3.5 text-primary-500" />
                    <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Available to Add</h3>
                  </div>
                  {(() => {
                    const available = allNotes.filter(n => !n.categories?.some(c => c.id === addingToCategory));
                    if (available.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center py-12 text-gray-400 bg-gray-50/50 rounded-3xl border border-dashed border-gray-100">
                          <Clock className="w-12 h-12 mb-4 opacity-20" />
                          <p className="text-xs font-bold uppercase tracking-widest">No more candidates</p>
                        </div>
                      );
                    }
                    return available.map(note => (
                      <div
                        key={note.id}
                        className="flex items-center justify-between p-4 rounded-2xl border bg-white border-gray-100 hover:border-primary-200 hover:shadow-md cursor-pointer active:scale-[0.98] group transition-all"
                        onClick={() => handleNoteDrop(note.id, addingToCategory!)}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 group-hover:bg-primary-600 group-hover:text-white transition-colors flex items-center justify-center">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-gray-900 truncate text-sm">{note.title || 'Untitled Document'}</h4>
                            <p className="text-[10px] text-gray-500 font-medium truncate mt-0.5">
                              {note.summary || 'No summary available'}
                            </p>
                          </div>
                        </div>
                        <div className="w-8 h-8 rounded-full border-2 border-primary-100 flex items-center justify-center group-hover:border-primary-500 transition-colors">
                          <Plus className="w-4 h-4 text-primary-500" />
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              <div className="p-8 bg-gray-50 border-t border-gray-100 flex justify-end">
                <Button
                  variant="ghost"
                  className="rounded-xl px-8 font-bold text-gray-500 hover:text-gray-900"
                  onClick={() => setAddingToCategory(null)}
                >
                  Done Organizing
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div >
  );
}

function CategoryChat({ category, onClose }: { category: Category; onClose: () => void }) {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const { mutate: sendMessage, isPending } = useChat();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isPending) return;

    const userMsg: ChatMessage = { role: 'user', content: input, timestamp: new Date().toISOString() };
    const newHistory = [...history, userMsg];
    setHistory(newHistory);
    setInput('');

    sendMessage(
      { message: input, history: newHistory, category_id: category.id },
      {
        onSuccess: (data) => {
          setHistory(prev => [...prev, {
            role: 'assistant',
            content: data.answer,
            timestamp: new Date().toISOString()
          }]);
        },
        onError: (error) => {
          console.error("Chat failed", error);
          setHistory(prev => [...prev, {
            role: 'assistant',
            content: "I'm sorry, I encountered an error while trying to answer that.",
            timestamp: new Date().toISOString()
          }]);
        }
      }
    );
  };

  return (
    <Card className="sticky top-8 rounded-[2rem] shadow-2xl border-none overflow-hidden ring-1 ring-black/5 bg-white/90 backdrop-blur-xl h-[600px] flex flex-col">
      <div className="h-3 w-full" style={{ backgroundColor: category.color || '#3b82f6' }} />
      <CardHeader className="flex flex-row items-center justify-between pb-4 pt-6 px-6 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg" style={{ backgroundColor: category.color || '#3b82f6' }}>
            <BrainCircuit className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-black text-lg text-gray-900 tracking-tight leading-tight">{category.name}</h2>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Context Memory Active</p>
          </div>
        </div>
        <Button
          variant="ghost"
          className="p-2 h-auto rounded-full hover:bg-gray-100"
          onClick={onClose}
        >
          <X className="w-5 h-5 text-gray-400" />
        </Button>
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto p-6 space-y-6 bg-gray-50/50">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-50">
            <Sparkles className="w-12 h-12 text-gray-300" />
            <p className="text-sm font-medium text-gray-400 max-w-[200px]">
              Ask me anything about the notes in this collection.
            </p>
          </div>
        ) : (
          history.map((msg, idx) => (
            <div key={idx} className={cn("flex gap-3", msg.role === 'user' ? "justify-end" : "justify-start")}>
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white border border-gray-100 shadow-sm mt-1">
                  <Sparkles className="w-4 h-4 text-primary-500" />
                </div>
              )}
              <div className={cn(
                "max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm",
                msg.role === 'user'
                  ? "bg-primary-600 text-white rounded-tr-none"
                  : "bg-white border border-gray-100 text-gray-700 rounded-tl-none"
              )}>
                {msg.content}
              </div>
            </div>
          ))
        )}
        {isPending && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white border border-gray-100 shadow-sm mt-1">
              <Loader2 className="w-4 h-4 animate-spin text-primary-500" />
            </div>
            <div className="bg-white border border-gray-100 text-gray-500 px-4 py-3 rounded-2xl rounded-tl-none text-xs font-medium shadow-sm flex items-center gap-2">
              Thinking...
            </div>
          </div>
        )}
      </CardContent>

      <div className="p-4 bg-white border-t border-gray-100">
        <form onSubmit={handleSubmit} className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about this collection..."
            className="w-full pl-5 pr-12 py-4 bg-gray-50 border-none rounded-2xl focus:ring-4 focus:ring-primary-100 transition-all font-medium text-gray-800 placeholder:text-gray-400"
          />
          <button
            type="submit"
            disabled={!input.trim() || isPending}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-white rounded-xl shadow-sm text-primary-600 hover:text-primary-700 hover:shadow-md transition-all disabled:opacity-50 disabled:shadow-none"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-current" />}
          </button>
        </form>
      </div>
    </Card>
  );
}
