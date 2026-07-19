import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Edit2, Trash2, Plus, GripVertical, Save, FileText, ArrowLeft, Eye, XCircle } from 'lucide-react';
import apiClient from '@/lib/apiClient';
import * as docx from 'docx-preview';

interface SectionSchema {
  id: string;
  title: string;
  order: number;
  group: string;
  image_slot?: number;
}

const TemplateDetailsPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [studyTitle, setStudyTitle] = useState('');
  const [studyKey, setStudyKey] = useState('');
  const [sections, setSections] = useState<SectionSchema[]>([]);

  // Preview State
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const previewContainerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (id) {
      fetchTemplateDetails();
    }
  }, [id]);

  const fetchTemplateDetails = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get(`/templates/${id}`);
      const tmpl = response.data?.template || response.data;
      
      if (tmpl) {
        setStudyTitle(tmpl.study_title);
        setStudyKey(tmpl.study_key);
        if (tmpl.sections_schema && tmpl.sections_schema.length > 0) {
          setSections(tmpl.sections_schema);
        } else {
          setSections([]);
        }
      } else {
        toast({ title: 'Error', description: 'Template not found.', variant: 'destructive' });
        navigate('/doctor-portal/prescriptions');
      }
    } catch (err) {
      console.error("Failed to fetch template:", err);
      toast({ title: 'Error', description: 'Failed to load template data.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = async () => {
    setIsPreviewModalOpen(true);
    setIsLoadingPreview(true);
    try {
      const response = await apiClient.get(`/templates/${id}/download`, {
        responseType: 'blob'
      });
      setPreviewBlob(response.data);
    } catch (err) {
      console.error("Preview download failed:", err);
      toast({ title: 'Preview Error', description: 'Failed to download preview document.', variant: 'destructive' });
      setIsPreviewModalOpen(false);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  useEffect(() => {
    if (isPreviewModalOpen && previewBlob && previewContainerRef.current) {
      docx.renderAsync(previewBlob, previewContainerRef.current, null, {
        className: 'docx-preview-container',
        inWrapper: false,
        ignoreWidth: false,
        ignoreHeight: false
      }).catch(err => {
        console.error("Docx render error", err);
      });
    }
  }, [isPreviewModalOpen, previewBlob]);

  const handleEditToggle = () => {
    setIsEditMode(!isEditMode);
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this template?")) return;
    
    try {
      setIsDeleting(true);
      const response = await apiClient.delete(`/templates/${id}`);
      if (response.data && response.data.success) {
        toast({ title: 'Template Deleted', description: 'The template was successfully deleted.' });
        navigate('/doctor-portal/prescriptions');
      }
    } catch (err) {
      console.error("Failed to delete template:", err);
      toast({ title: 'Error', description: 'Failed to delete template', variant: 'destructive' });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async () => {
    if (!studyTitle.trim() || !studyKey.trim()) {
      toast({ title: "Missing Fields", description: "Template Title and Key are required.", variant: "destructive" });
      return;
    }

    const emptySection = sections.find(s => !s.title.trim());
    if (emptySection) {
      toast({ title: "Missing Section Title", description: "All sections must have a title.", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        study_key: studyKey,
        study_title: studyTitle,
        sections_schema: sections
      };

      const response = await apiClient.put(`/templates/${id}`, payload);
      
      if (response.data && response.data.success) {
        toast({ title: "Template Updated", description: "Template updated successfully." });
        setIsEditMode(false);
      } else {
        throw new Error(response.data?.message || "Failed to update template");
      }
    } catch (err: any) {
      console.error("Template update error:", err);
      toast({ title: "Error", description: err.response?.data?.message || err.message || "An error occurred.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const addSection = () => {
    const newOrder = sections.length + 1;
    setSections([
      ...sections,
      { id: `section_${newOrder}`, title: "", order: newOrder, group: "Report" }
    ]);
  };

  const removeSection = (index: number) => {
    if (sections.length === 1) return;
    const updated = sections.filter((_, i) => i !== index);
    updated.forEach((sec, i) => sec.order = i + 1);
    setSections(updated);
  };

  const updateSectionTitle = (index: number, newTitle: string) => {
    const updated = [...sections];
    updated[index].title = newTitle;
    updated[index].id = newTitle.toLowerCase().replace(/[^a-z0-9_]/g, '_') || `section_${index + 1}`;
    setSections(updated);
  };

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400">
        <Loader2 className="animate-spin mb-4" size={40} />
        <p className="font-semibold text-lg">Loading template details...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-20 animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <Button 
            variant="outline" 
            size="icon" 
            onClick={() => navigate('/doctor-portal/prescriptions')}
            className="rounded-xl border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900"
          >
            <ArrowLeft size={18} />
          </Button>
          <div>
            <h1 className="text-3xl font-black text-green-500 tracking-tight flex items-center gap-3">
              {/* <FileText className="text-[#22C55E]" size={28} /> */}
              {isEditMode ? "Edit Template" : "Template Details"}
            </h1>
            <p className="text-sm font-medium text-gray-500 mt-1">
              {isEditMode ? "Modify the fields below to update the template." : "View the structure of this report template."}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          
          
          {!isEditMode ? (
            <Button 
              onClick={handleEditToggle}
              className="bg-[#22C55E] hover:bg-green-600 text-white shadow-md font-bold rounded-xl px-6 h-11 transition-all duration-300"
            >
              <Edit2 className="mr-2" size={18} /> Edit Template
            </Button>
          ) : (
            <>
              <Button 
                variant="outline"
                onClick={handleEditToggle}
                disabled={isSaving}
                className="rounded-xl font-bold h-11 px-6"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSave}
                disabled={isSaving}
                className="bg-[#22C55E] hover:bg-green-600 text-white shadow-md font-bold rounded-xl px-6 h-11 transition-all duration-300"
              >
                {isSaving ? (
                  <><Loader2 className="animate-spin mr-2" size={18} /> Saving...</>
                ) : (
                  <><Save className="mr-2" size={18} /> Save Changes</>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Template Title</label>
              <Input 
                value={studyTitle}
                onChange={(e) => setStudyTitle(e.target.value)}
                disabled={!isEditMode}
                className="h-12 rounded-xl bg-gray-50/50 border-gray-200 font-bold focus-visible:ring-green-500 disabled:opacity-70 disabled:cursor-not-allowed"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Template Key</label>
              <Input 
                value={studyKey}
                onChange={(e) => setStudyKey(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
                disabled={!isEditMode}
                className="h-12 rounded-xl bg-gray-50/50 border-gray-200 font-bold focus-visible:ring-green-500 disabled:opacity-70 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-4">
            <div>
              <h2 className="text-lg font-black text-gray-800">Sections Structure</h2>
              <p className="text-xs font-semibold text-gray-400 mt-1">Configure the layout of text blocks</p>
            </div>
            {isEditMode && (
              <Button onClick={addSection} variant="outline" size="sm" className="text-[#22C55E] border-green-200 hover:text-green-700 hover:bg-green-50 h-9 font-bold rounded-xl">
                <Plus size={14} className="mr-2" /> Add Section
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {sections.map((section, index) => (
              <div key={index} className="flex gap-4 items-center p-3 sm:p-4 bg-gray-50/50 border border-gray-100 rounded-2xl shadow-sm">
                {isEditMode && (
                  <div className="cursor-grab text-gray-300">
                    <GripVertical size={18} />
                  </div>
                )}
                
                <div className="flex-1">
                  <Input 
                    value={section.title}
                    onChange={(e) => updateSectionTitle(index, e.target.value)}
                    disabled={!isEditMode}
                    placeholder="Section Title"
                    className="h-10 border-0 focus-visible:ring-0 bg-transparent px-0 font-bold text-gray-700 disabled:opacity-100 text-base"
                  />
                </div>

                {isEditMode && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeSection(index)}
                    disabled={sections.length === 1}
                    className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-xl h-10 w-10 disabled:opacity-30 flex-shrink-0"
                  >
                    <Trash2 size={18} />
                  </Button>
                )}
              </div>
            ))}
            {sections.length === 0 && !isEditMode && (
              <p className="text-gray-400 text-sm italic py-4 text-center">No sections configured.</p>
            )}
          </div>
        </div>

        {/* Danger Zone */}
        <Button 
            variant="destructive" 
            onClick={handleDelete}
            disabled={isDeleting}
            className="rounded-xl font-bold h-11 px-6 w-full sm:w-auto"
          >
            {isDeleting ? <Loader2 className="animate-spin mr-2" size={18} /> : "Delete Template"}
        </Button>
      </div>

      {/* Preview Modal */}
      <Dialog open={isPreviewModalOpen} onOpenChange={setIsPreviewModalOpen}>
        <DialogContent className="max-w-5xl h-[85vh] bg-white rounded-3xl overflow-hidden shadow-2xl p-0 border-0 flex flex-col">
          <DialogHeader className="p-6 bg-gray-50/50 border-b border-gray-100 flex-shrink-0 flex flex-row items-center justify-between">
            <div>
              <DialogTitle className="text-xl font-black text-gray-800 flex items-center gap-2">
                <FileText className="text-blue-500" size={24} /> Document Preview
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto bg-gray-100/50 relative p-4 flex flex-col items-center">
            {isLoadingPreview ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 z-10 backdrop-blur-sm">
                <Loader2 className="animate-spin text-blue-500 mb-4" size={40} />
                <p className="font-bold text-gray-600 text-lg">Rendering document...</p>
              </div>
            ) : null}
            
            <div 
              ref={previewContainerRef} 
              className="w-full max-w-4xl bg-white shadow-sm border border-gray-200 rounded-xl min-h-[800px] overflow-hidden" 
            />
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
};

export default TemplateDetailsPage;
