import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  LayoutTemplate, 
  Plus, 
  Search, 
  Pencil, 
  Copy, 
  Trash2, 
  FileText, 
  Heart, 
  Sparkles, 
  Clock, 
  Baby, 
  Brain, 
  X 
} from 'lucide-react';

interface LocalTemplate {
  id: string;
  name: string;
  description: string;
  sectionsCount: number;
  updatedDate: string;
  theme: 'emerald' | 'rose' | 'amber' | 'indigo' | 'teal' | 'blue';
  isDefault?: boolean;
}

const INITIAL_LOCAL_TEMPLATES: LocalTemplate[] = [
  {
    id: '1',
    name: 'General Consultation',
    description: 'Default template for general consultations',
    sectionsCount: 7,
    updatedDate: '02 Jan 2026',
    theme: 'emerald',
    isDefault: true
  },
  {
    id: '2',
    name: 'Cardiology Template',
    description: 'Template for cardiology consultations',
    sectionsCount: 10,
    updatedDate: '01 Jun 2026',
    theme: 'rose',
    isDefault: false
  },
  {
    id: '3',
    name: 'Dermatology Template',
    description: 'Template for skin-related consultations',
    sectionsCount: 8,
    updatedDate: '28 May 2026',
    theme: 'amber',
    isDefault: false
  },
  {
    id: '4',
    name: 'Follow-up Template',
    description: 'Template for follow-up visits',
    sectionsCount: 6,
    updatedDate: '25 May 2026',
    theme: 'indigo',
    isDefault: false
  },
  {
    id: '5',
    name: 'Pediatric Template',
    description: 'Template for pediatric consultations',
    sectionsCount: 9,
    updatedDate: '20 May 2026',
    theme: 'teal',
    isDefault: false
  },
  {
    id: '6',
    name: 'Neurology Template',
    description: 'Template for neurology consultations',
    sectionsCount: 11,
    updatedDate: '18 May 2026',
    theme: 'blue',
    isDefault: false
  }
];

const ReportTemplates: React.FC = () => {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<LocalTemplate[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<LocalTemplate | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    sectionsCount: 7,
    theme: 'emerald' as LocalTemplate['theme'],
    isDefault: false
  });

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('pss_redesigned_templates');
    if (stored) {
      try {
        setTemplates(JSON.parse(stored));
      } catch (e) {
        setTemplates(INITIAL_LOCAL_TEMPLATES);
      }
    } else {
      setTemplates(INITIAL_LOCAL_TEMPLATES);
      localStorage.setItem('pss_redesigned_templates', JSON.stringify(INITIAL_LOCAL_TEMPLATES));
    }
  }, []);

  // Sync back to localStorage helper
  const updateTemplatesState = (newTemplates: LocalTemplate[]) => {
    setTemplates(newTemplates);
    localStorage.setItem('pss_redesigned_templates', JSON.stringify(newTemplates));
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      sectionsCount: 7,
      theme: 'emerald',
      isDefault: false
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.description.trim()) return;

    // Format current date: e.g., "08 Jun 2026"
    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    const newTemplate: LocalTemplate = {
      id: `temp_${Date.now()}`,
      name: formData.name.trim(),
      description: formData.description.trim(),
      sectionsCount: formData.sectionsCount,
      updatedDate: formattedDate,
      theme: formData.theme,
      isDefault: formData.isDefault
    };

    let updatedList = [...templates];
    if (formData.isDefault) {
      // Clear other defaults
      updatedList = updatedList.map(t => ({ ...t, isDefault: false }));
    }
    // If it's the first template ever, make it default
    if (updatedList.length === 0) {
      newTemplate.isDefault = true;
    }

    updatedList.push(newTemplate);
    updateTemplatesState(updatedList);
    setShowCreateModal(false);
    resetForm();
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate || !formData.name.trim() || !formData.description.trim()) return;

    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    let updatedList = templates.map(t => {
      if (t.id === editingTemplate.id) {
        return {
          ...t,
          name: formData.name.trim(),
          description: formData.description.trim(),
          sectionsCount: formData.sectionsCount,
          updatedDate: formattedDate,
          theme: formData.theme,
          isDefault: formData.isDefault
        };
      }
      return t;
    });

    if (formData.isDefault) {
      // Clear default for others
      updatedList = updatedList.map(t => {
        if (t.id !== editingTemplate.id) {
          return { ...t, isDefault: false };
        }
        return t;
      });
    } else {
      // Ensure we still have at least one default if we just turned off default
      const anyDefaultLeft = updatedList.some(t => t.isDefault);
      if (!anyDefaultLeft && updatedList.length > 0) {
        updatedList[0].isDefault = true;
      }
    }

    updateTemplatesState(updatedList);
    setShowEditModal(false);
    setEditingTemplate(null);
    resetForm();
  };

  const handleDuplicate = (template: LocalTemplate) => {
    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    const duplicated: LocalTemplate = {
      ...template,
      id: `temp_${Date.now()}`,
      name: `${template.name} (Copy)`,
      updatedDate: formattedDate,
      isDefault: false // Never default by default
    };

    updateTemplatesState([...templates, duplicated]);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this template?')) {
      const deletedTemplate = templates.find(t => t.id === id);
      let updatedList = templates.filter(t => t.id !== id);
      
      // If we deleted the default, set another default
      if (deletedTemplate?.isDefault && updatedList.length > 0) {
        updatedList[0].isDefault = true;
      }

      updateTemplatesState(updatedList);
    }
  };

  const openEditModal = (template: LocalTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description,
      sectionsCount: template.sectionsCount,
      theme: template.theme,
      isDefault: !!template.isDefault
    });
    setShowEditModal(true);
  };

  const filteredTemplates = templates.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Helper to render the colored icon based on the theme
  const renderCardIcon = (theme: LocalTemplate['theme']) => {
    const iconSize = 22;
    switch (theme) {
      case 'emerald':
        return (
          <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center transition-colors">
            <FileText size={iconSize} />
          </div>
        );
      case 'rose':
        return (
          <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center transition-colors">
            <Heart size={iconSize} />
          </div>
        );
      case 'amber':
        return (
          <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center transition-colors">
            <Sparkles size={iconSize} />
          </div>
        );
      case 'indigo':
        return (
          <div className="w-14 h-14 rounded-full bg-indigo-50 text-indigo-500 flex items-center justify-center transition-colors">
            <Clock size={iconSize} />
          </div>
        );
      case 'teal':
        return (
          <div className="w-14 h-14 rounded-full bg-teal-50 text-teal-500 flex items-center justify-center transition-colors">
            <Baby size={iconSize} />
          </div>
        );
      case 'blue':
        return (
          <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center transition-colors">
            <Brain size={iconSize} />
          </div>
        );
      default:
        return (
          <div className="w-14 h-14 rounded-full bg-gray-50 text-gray-500 flex items-center justify-center transition-colors">
            <FileText size={iconSize} />
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] -m-8 p-8 transition-colors duration-300">
      <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
        
        {/* Title Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl shadow-sm border border-purple-100/30 flex items-center justify-center">
              <LayoutTemplate size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Report Templates</h1>
              <p className="text-slate-500 text-sm mt-0.5">Create and manage reusable report templates</p>
            </div>
          </div>
          <div className="flex justify-end">
            <button 
              onClick={() => navigate('/doctor/reports/templates/create')}
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-medium px-5 py-2.5 rounded-xl text-sm shadow-sm hover:shadow transition-all flex items-center gap-2 hover:scale-[1.01] active:scale-[0.99]"
            >
              <Plus size={18} />
              Create Template
            </button>
          </div>
        </div>

        {/* Search Bar Row */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates..."
            className="pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl w-full shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm font-medium text-slate-700 placeholder:text-slate-400"
          />
        </div>

        {/* Grid of Templates */}
        {filteredTemplates.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-slate-200 rounded-2xl bg-white shadow-sm">
            <LayoutTemplate size={48} className="text-slate-300 mb-4" />
            <h3 className="text-base font-bold text-slate-700">No Templates Found</h3>
            <p className="text-slate-400 text-xs max-w-xs mt-1">Try refining your search query or create a new template.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTemplates.map((template) => {
              const isDefault = !!template.isDefault;
              return (
                <div 
                  key={template.id} 
                  className={`bg-white p-6 rounded-[16px] border shadow-sm relative flex flex-col justify-between hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
                    isDefault 
                      ? 'border-emerald-400 bg-emerald-50/10' 
                      : 'border-slate-100'
                  }`}
                >
                  {/* Default Badge (top-left) */}
                  {isDefault && (
                    <span className="absolute top-4 left-4 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded text-[11px] font-semibold">
                      Default
                    </span>
                  )}

                  {/* Circular template icon at top center */}
                  <div className="flex flex-col items-center pt-2">
                    {renderCardIcon(template.theme)}
                    <h3 className="text-slate-900 font-bold text-base mt-4 text-center">
                      {template.name}
                    </h3>
                    <p className="text-slate-500 text-xs text-center mt-1.5 px-2 line-clamp-2 min-h-[2.25rem]">
                      {template.description}
                    </p>
                  </div>

                  {/* Metadata and Action Buttons */}
                  <div className="mt-5 space-y-4">
                    <div className="text-center text-[11px] text-slate-450 font-medium">
                      Sections: {template.sectionsCount} <span className="mx-1.5">•</span> Updated: {template.updatedDate}
                    </div>
                    
                    {/* Action Buttons at bottom */}
                    <div className="flex justify-center items-center gap-6 pt-1">
                      <button 
                        onClick={() => openEditModal(template)}
                        className="flex items-center gap-1.5 text-xs text-emerald-600 hover:text-emerald-700 font-semibold transition-colors"
                      >
                        <Pencil size={13} />
                        Edit
                      </button>
                      <button 
                        onClick={() => handleDuplicate(template)}
                        className="flex items-center gap-1.5 text-xs text-slate-550 hover:text-slate-800 font-semibold transition-colors"
                      >
                        <Copy size={13} />
                        Duplicate
                      </button>
                      <button 
                        onClick={() => handleDelete(template.id)}
                        className="flex items-center gap-1.5 text-xs text-slate-550 hover:text-rose-600 font-semibold transition-colors"
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-slate-900">Create New Template</h3>
              <button 
                onClick={() => {
                  setShowCreateModal(false);
                  resetForm();
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Template Name</label>
                <input 
                  type="text" 
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Oncology Consultation"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                <textarea 
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe the purpose of this template..."
                  rows={3}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Theme / Specialty</label>
                  <select
                    value={formData.theme}
                    onChange={(e) => setFormData({ ...formData, theme: e.target.value as any })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                  >
                    <option value="emerald">General (Green)</option>
                    <option value="rose">Cardiology (Red)</option>
                    <option value="amber">Dermatology (Orange)</option>
                    <option value="indigo">Follow-up (Purple)</option>
                    <option value="teal">Pediatric (Teal)</option>
                    <option value="blue">Neurology (Blue)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Sections Count</label>
                  <input 
                    type="number" 
                    required
                    min={1}
                    max={50}
                    value={formData.sectionsCount}
                    onChange={(e) => setFormData({ ...formData, sectionsCount: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 py-1">
                <input 
                  type="checkbox" 
                  id="isDefaultCreate"
                  checked={formData.isDefault}
                  onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="isDefaultCreate" className="text-xs text-slate-600 select-none cursor-pointer font-medium">Set as default template</label>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-slate-250 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors"
                >
                  Create Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-slate-900">Edit Template</h3>
              <button 
                onClick={() => {
                  setShowEditModal(false);
                  setEditingTemplate(null);
                  resetForm();
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Template Name</label>
                <input 
                  type="text" 
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                <textarea 
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Theme / Specialty</label>
                  <select
                    value={formData.theme}
                    onChange={(e) => setFormData({ ...formData, theme: e.target.value as any })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                  >
                    <option value="emerald">General (Green)</option>
                    <option value="rose">Cardiology (Red)</option>
                    <option value="amber">Dermatology (Orange)</option>
                    <option value="indigo">Follow-up (Purple)</option>
                    <option value="teal">Pediatric (Teal)</option>
                    <option value="blue">Neurology (Blue)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Sections Count</label>
                  <input 
                    type="number" 
                    required
                    min={1}
                    max={50}
                    value={formData.sectionsCount}
                    onChange={(e) => setFormData({ ...formData, sectionsCount: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 py-1">
                <input 
                  type="checkbox" 
                  id="isDefaultEdit"
                  checked={formData.isDefault}
                  onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="isDefaultEdit" className="text-xs text-slate-600 select-none cursor-pointer font-medium">Set as default template</label>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingTemplate(null);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-slate-250 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default ReportTemplates;
