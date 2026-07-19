import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  LayoutTemplate,
  GripVertical,
  Image as ImageIcon
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import apiClient from '@/lib/apiClient';

interface SectionSchema {
  id: string;
  title: string;
  order: number;
  group: string;
  image_slot?: number;
}

const CreateTemplateBuilder: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const { toast } = useToast();

  const [studyTitle, setStudyTitle] = useState('');
  const [studyKey, setStudyKey] = useState('');
  const [imageLayout, setImageLayout] = useState('0'); // 0, 2, 3, 4
  const [isSaving, setIsSaving] = useState(false);

  const [sections, setSections] = useState<SectionSchema[]>([
    { id: "indication", title: "Indication", order: 1, group: "Report" }
  ]);

  useEffect(() => {
    if (isEditMode) {
      const fetchTemplate = async () => {
        try {
          const response = await apiClient.get(`/templates/${id}`);
          const tmpl = response.data?.template || response.data;
          if (tmpl) {
            setStudyTitle(tmpl.study_title);
            setStudyKey(tmpl.study_key);
            if (tmpl.sections_schema && tmpl.sections_schema.length > 0) {
              setSections(tmpl.sections_schema);
            }
          }
        } catch (err) {
          console.error("Failed to fetch template:", err);
          toast({ title: 'Error', description: 'Failed to load template data.', variant: 'destructive' });
        }
      };
      fetchTemplate();
    }
  }, [id, isEditMode, toast]);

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
    // Reorder
    updated.forEach((sec, i) => sec.order = i + 1);
    setSections(updated);
  };

  const updateSectionTitle = (index: number, newTitle: string) => {
    const updated = [...sections];
    updated[index].title = newTitle;
    updated[index].id = newTitle.toLowerCase().replace(/[^a-z0-9_]/g, '_') || `section_${index + 1}`;
    setSections(updated);
  };

  const handleSave = async () => {
    if (!studyTitle.trim() || !studyKey.trim()) {
      toast({
        title: "Missing Fields",
        description: "Please provide a Template Title and Template Key.",
        variant: "destructive"
      });
      return;
    }

    const emptySection = sections.find(s => !s.title.trim());
    if (emptySection) {
      toast({
        title: "Missing Section Title",
        description: "All sections must have a title.",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      // If the backend requires image_slot inside sections, we can distribute them.
      // But we will also send it globally as image_layout.
      const layoutCount = parseInt(imageLayout);
      const payload = {
        study_key: studyKey,
        study_title: studyTitle,
        image_layout: layoutCount, // Still pass global layout if backend wants it
        sections_schema: sections
      };

      let response;
      if (isEditMode) {
        response = await apiClient.put(`/templates/${id}`, payload);
      } else {
        response = await apiClient.post('/templates', payload);
      }
      
      if (response.data && response.data.success) {
        toast({
          title: isEditMode ? "Template Updated" : "Template Created",
          description: isEditMode ? "Your template has been updated successfully." : "Your new template has been created successfully."
        });
        navigate('/doctor-portal/prescriptions'); // Template Builder home
      } else {
        throw new Error(response.data?.message || `Failed to ${isEditMode ? 'update' : 'create'} template`);
      }
    } catch (err: any) {
      console.error("Template creation error:", err);
      toast({
        title: "Error",
        description: err.response?.data?.message || err.message || "An error occurred while saving the template.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20 animate-in fade-in duration-500 text-left">
      
      {/* Header */}
      <div className="flex items-center justify-between">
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
            <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
              Create New Template
            </h1>
            <p className="text-sm font-medium text-gray-500">Design dynamic text sections and image layouts for PDF generation.</p>
          </div>
        </div>
        
        <Button 
          onClick={handleSave} 
          disabled={isSaving}
          className="bg-[#22C55E] hover:bg-green-600 text-white rounded-xl font-black px-6 shadow-sm shadow-green-900/10 transition-all duration-300"
        >
          {isSaving ? (
            <span className="flex items-center gap-2">
              <span className="animate-spin text-lg leading-none">⟳</span> Saving...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Save size={18} /> {isEditMode ? "Update Template" : "Save Template"}
            </span>
          )}
        </Button>
      </div>

      <div className="space-y-6">
        {/* Template Basic Info */}
        <Card className="rounded-3xl border-gray-100 shadow-sm overflow-hidden">
          <CardHeader className="bg-gray-50/50 border-b border-gray-100/50 pb-5">
            <CardTitle className="text-lg font-black text-gray-800 flex items-center gap-2">
              <LayoutTemplate className="text-purple-600" size={20} />
              Template Details
            </CardTitle>
            <CardDescription className="font-semibold text-gray-500">
              Provide a name and unique key for this template
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                  Template Title
                </label>
                <Input 
                  value={studyTitle}
                  onChange={(e) => setStudyTitle(e.target.value)}
                  placeholder="e.g. Cardiology Report"
                  className="h-12 rounded-xl bg-gray-50/50 border-gray-200 font-bold focus-visible:ring-purple-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                  Template Key
                </label>
                <Input 
                  value={studyKey}
                  onChange={(e) => setStudyKey(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
                  placeholder="e.g. cardio_report"
                  className="h-12 rounded-xl bg-gray-50/50 border-gray-200 font-bold focus-visible:ring-purple-500"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Dynamic Sections */}
        <Card className="rounded-3xl border-gray-100 shadow-sm overflow-hidden">
          <CardHeader className="bg-gray-50/50 border-b border-gray-100/50 pb-5 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-black text-gray-800">
                Text Sections
              </CardTitle>
              <CardDescription className="font-semibold text-gray-500">
                Add unlimited text sections for the AI to fill.
              </CardDescription>
            </div>
            <Button 
              onClick={addSection}
              variant="outline"
              className="rounded-xl border-purple-200 text-purple-700 hover:bg-purple-50 hover:text-purple-800 font-bold"
            >
              <Plus size={16} className="mr-1" /> Add Section
            </Button>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {sections.map((section, index) => (
              <div key={section.order} className="flex gap-4 items-start p-4 bg-white border border-gray-200 rounded-2xl shadow-sm group hover:border-purple-200 transition-colors">
                <div className="pt-3 cursor-grab text-gray-300 group-hover:text-gray-500">
                  <GripVertical size={20} />
                </div>
                
                <div className="flex-1">
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-1">Section Title</label>
                    <Input 
                      value={section.title}
                      onChange={(e) => updateSectionTitle(index, e.target.value)}
                      placeholder="e.g. Impression"
                      className="h-10 rounded-lg bg-white border border-gray-200 font-semibold focus:ring-2 focus:ring-[#22C55E]"
                    />
                  </div>
                </div>

                <div className="pt-6">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeSection(index)}
                    disabled={sections.length === 1}
                    className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg h-10 w-10 disabled:opacity-30"
                  >
                    <Trash2 size={18} />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Image Layout */}
        {/* <Card className="rounded-3xl border-gray-100 shadow-sm overflow-hidden border-l-4 border-l-blue-500">
          <CardHeader className="bg-gray-50/50 border-b border-gray-100/50 pb-5">
            <CardTitle className="text-lg font-black text-gray-800 flex items-center gap-2">
              <ImageIcon className="text-blue-500" size={20} />
              PDF Image Layout
            </CardTitle>
            <CardDescription className="font-semibold text-gray-500">
              Select the number of image slots that will be printed on the final PDF report.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="max-w-xs space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                How many images will this report include?
              </label>
              <Select value={imageLayout} onValueChange={setImageLayout}>
                <SelectTrigger className="h-12 rounded-xl bg-white border border-gray-200 font-bold text-gray-800 focus:ring-2 focus:ring-blue-500">
                  <SelectValue placeholder="Select image layout" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">None (Text Only)</SelectItem>
                  <SelectItem value="2">2 Images</SelectItem>
                  <SelectItem value="3">3 Images</SelectItem>
                  <SelectItem value="4">4 Images</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card> */}

      </div>
    </div>
  );
};

export default CreateTemplateBuilder;
