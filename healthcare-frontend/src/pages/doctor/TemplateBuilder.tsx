import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, Search, ChevronRight, LayoutTemplate, Copy, Loader2, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';

interface Template {
  id: number;
  study_key: string;
  study_title: string;
  sections_count: number;
  is_global: boolean;
}

const TemplateBuilder: React.FC = () => {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [cloningId, setCloningId] = useState<number | null>(null);
  const { toast } = useToast();

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/templates');
      if (response.data && Array.isArray(response.data.templates)) {
        setTemplates(response.data.templates);
      } else if (Array.isArray(response.data)) {
        setTemplates(response.data);
      }
    } catch (err) {
      console.error("Failed to fetch templates:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleClone = async (templateId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setCloningId(templateId);
      const response = await apiClient.post(`/templates/${templateId}/clone`);
      if (response.data && Array.isArray(response.data.templates)) {
        setTemplates(response.data.templates);
        toast({ title: 'Template Cloned', description: 'The template was successfully cloned.' });
      } else if (response.data) {
        toast({ title: 'Template Cloned', description: 'The template was successfully cloned.' });
        fetchTemplates();
      }
    } catch (err) {
      console.error("Failed to clone template:", err);
      toast({ title: 'Error', description: 'Failed to clone template', variant: 'destructive' });
    } finally {
      setCloningId(null);
    }
  };

  const handleCardClick = (id: number) => {
    navigate(`/doctor-portal/prescriptions/${id}`);
  };

  const filteredTemplates = templates.filter(t => 
    t.study_title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.study_key.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-500 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-green-500 flex items-center gap-2">
            {/* <LayoutTemplate className="text-purple-600" size={28} /> */}
            Template Builder
          </h1>
          <p className="text-gray-500 font-medium mt-1 text-sm">
            Create and manage dynamic report templates for your practice.
          </p>
        </div>
        <Button 
          onClick={() => navigate('/doctor-portal/prescriptions/create')}
          className="bg-[#22C55E] hover:bg-[#22C55E] text-white shadow-md font-bold rounded-xl h-11 px-6 flex items-center gap-2 transition-all duration-300"
        >
          <Plus size={18} />
          Create Template
        </Button>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <Input 
            type="text" 
            placeholder="Search templates by title or key..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-12 bg-gray-50/50 border-gray-200 rounded-xl font-medium focus-visible:ring-purple-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center items-center">
          <div className="animate-pulse flex flex-col items-center gap-3 text-gray-400">
            <LayoutTemplate size={40} className="text-gray-300" />
            <p className="font-bold">Loading templates...</p>
          </div>
        </div>
      ) : filteredTemplates.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTemplates.map(template => (
            <Card 
              key={template.id} 
              onClick={() => handleCardClick(template.id)}
              className="rounded-2xl border-gray-100 hover:border-[#22C55E] hover:shadow-md transition-all duration-300 cursor-pointer overflow-hidden group"
            >
              <CardContent className="p-0">
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 bg-green-50 text-[#22C55E] rounded-xl group-hover:scale-110 transition-transform duration-300">
                      <FileText size={20} />
                    </div>
                    <div className="flex items-center gap-2">
                      {template.is_global && (
                        <Badge className="bg-blue-50 text-blue-600 hover:bg-blue-100 border-none">Global</Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => handleClone(template.id, e)}
                        disabled={cloningId === template.id}
                        className="h-8 w-8 text-gray-400 hover:text-[#22C55E] hover:bg-green-50 transition-colors"
                        title="Clone Template"
                      >
                        {cloningId === template.id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Copy size={16} />
                        )}
                      </Button>
                    </div>
                  </div>
                  
                  <h3 className="font-bold text-gray-900 text-lg mb-1 group-hover:text-[#22C55E] transition-colors">{template.study_title}</h3>
                  <p className="text-xs font-semibold text-gray-400 mb-4">{template.study_key}</p>
                  
                  <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                    <span className="text-xs font-bold text-gray-500 bg-gray-50 px-2.5 py-1 rounded-lg">
                      {template.sections_count} Sections
                    </span>
                    <ChevronRight size={16} className="text-gray-300 group-hover:text-[#22C55E] transition-colors" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
          <div className="bg-gray-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
            <LayoutTemplate size={32} className="text-gray-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-800 mb-2">No templates found</h3>
          <p className="text-gray-500 max-w-md mx-auto mb-6 text-sm">
            {searchQuery ? "No templates match your search criteria." : "You haven't created any templates yet. Start by creating your first medical report template."}
          </p>
          {!searchQuery && (
            <Button onClick={() => navigate('/doctor-portal/prescriptions/create')} className="bg-[#22C55E] hover:bg-[] text-white rounded-full font-bold px-6">
              Create First Template
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export default TemplateBuilder;
