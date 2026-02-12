'use client';

import {
  FolderTree,
  Plus,
  Edit2,
  Trash2,
  ChevronRight,
  ChevronDown,
  Tag,
  Search,
  MoreVertical,
  X
} from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useEffect, useState } from 'react';
import { categoriesApi, Category, CategoryTreeNode } from '@/lib/api';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [currentCategory, setCurrentCategory] = useState<Partial<Category>>({
    name: '',
    description: '',
    color: '#3b82f6',
    icon: 'Tag',
  });

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const data = await categoriesApi.getTree();
      setCategories(data);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: currentCategory.name!,
        description: currentCategory.description || undefined,
        color: currentCategory.color || undefined,
        icon: currentCategory.icon || undefined,
        parent_id: currentCategory.parent_id || undefined,
      };

      if (currentCategory.id) {
        await categoriesApi.update(currentCategory.id, payload);
      } else {
        await categoriesApi.create(payload);
      }
      setIsEditing(false);
      setCurrentCategory({
        name: '',
        description: '',
        color: '#245db9ff',
        icon: 'Tag',
      });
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
  };

  const renderCategoryNode = (node: CategoryTreeNode, depth = 0) => {
    return (
      <div key={node.id} className="space-y-2">
        <div
          className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors group"
          style={{ marginLeft: `${depth * 1.5}rem` }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: `${node.color}15`, color: node.color || '#3b82f6' }}
            >
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">{node.name}</h3>
              {node.description && (
                <p className="text-sm text-gray-500 line-clamp-1">{node.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              className="p-2 h-auto"
              onClick={() => startEdit(node)}
            >
              <Edit2 className="w-4 h-4 text-gray-500" />
            </Button>
            <Button
              variant="ghost"
              className="p-2 h-auto"
              onClick={() => handleDelete(node.id)}
            >
              <Trash2 className="w-4 h-4 text-red-500" />
            </Button>
          </div>
        </div>
        {node.children && node.children.length > 0 && (
          <div className="ml-4 border-l-2 border-gray-100">
            {node.children.map(child => renderCategoryNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
          <p className="text-gray-600">Organize and manage your note categories</p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setCurrentCategory({
              name: '',
              description: '',
              color: '#3b82f6',
              icon: 'Tag',
            });
            setIsEditing(true);
          }}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Category List */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="text-center py-12 text-gray-500">Loading categories...</div>
          ) : categories.length === 0 ? (
            <Card className="p-12 text-center border-dashed border-2">
              <div className="w-12 h-12 mx-auto mb-4 bg-gray-50 rounded-full flex items-center justify-center text-gray-400">
                <FolderTree className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No categories yet</h3>
              <p className="text-gray-500 mb-6">Create your first category to start organizing your notes.</p>
              <Button variant="outline" onClick={() => setIsEditing(true)}>Create Category</Button>
            </Card>
          ) : (
            <div className="space-y-4">
              {categories.map(root => renderCategoryNode(root))}
            </div>
          )}
        </div>

        {/* Edit/Create Panel */}
        {isEditing && (
          <div className="lg:col-span-1">
            <Card className="sticky top-8">
              <CardHeader className="flex flex-row items-center justify-between">
                <h2 className="font-semibold text-lg text-gray-900">
                  {currentCategory.id ? 'Edit Category' : 'New Category'}
                </h2>
                <Button
                  variant="ghost"
                  className="p-1 h-auto"
                  onClick={() => setIsEditing(false)}
                >
                  <X className="w-5 h-5 text-gray-400" />
                </Button>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSave} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                    <input
                      type="text"
                      required
                      value={currentCategory.name}
                      onChange={e => setCurrentCategory({ ...currentCategory, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                    <textarea
                      value={currentCategory.description || ''}
                      onChange={e => setCurrentCategory({ ...currentCategory, description: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
                      <input
                        type="color"
                        value={currentCategory.color || '#3b82f6'}
                        onChange={e => setCurrentCategory({ ...currentCategory, color: e.target.value })}
                        className="w-full h-10 p-1 border border-gray-300 rounded-lg cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Parent</label>
                      <select
                        value={currentCategory.parent_id || ''}
                        onChange={e => setCurrentCategory({ ...currentCategory, parent_id: e.target.value || undefined })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                      >
                        <option value="">None (Root)</option>
                        {/* Flatten categories for parent selection - only show potential candidates (prevent cycles) */}
                        {categories.map(c => (
                          c.id !== currentCategory.id && <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-3 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setIsEditing(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      className="flex-1"
                    >
                      {currentCategory.id ? 'Update' : 'Create'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
