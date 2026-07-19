import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  Plus, 
  Trash2, 
  ArrowLeft, 
  Save, 
  LayoutTemplate,
  GripVertical
} from 'lucide-react';
import { getTemplateById, saveTemplate, ReportTemplate } from './reportsDashboardData';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const EditTemplate: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('General Medicine');
  const [description, setDescription] = useState('');
  const [sections, setSections] = useState<string[]>([]);
  const [newSectionName, setNewSectionName] = useState('');

  useEffect(() => {
    if (id) {
      const template = getTemplateById(id);
      if (template) {
        setName(template.name);
        setSpecialty(template.specialty);
        setDescription(template.description);
        setSections(template.sections);
      } else {
        toast.error('Template not found');
        navigate('/doctor/reports/templates');
      }
    }
  }, [id, navigate]);

  const handleAddSection = () => {
    if (!newSectionName.trim()) {
      toast.error('Section name cannot be empty');
      return;
    }
    if (sections.includes(newSectionName.trim())) {
      toast.error('Section already exists');
      return;
    }
    setSections([...sections, newSectionName.trim()]);
    setNewSectionName('');
  };

  const handleRemoveSection = (idx: number) => {
    setSections(sections.filter((_, i) => i !== idx));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Template name is required');
      return;
    }
    if (sections.length === 0) {
      toast.error('At least one section is required');
      return;
    }

    if (!id) return;

    const updatedTemplate: ReportTemplate = {
      id,
      name: name.trim(),
      specialty,
      description: description.trim(),
      sections
    };

    saveTemplate(updatedTemplate);
    toast.success('Template Updated Successfully!', {
      description: `"${name}" changes have been saved.`,
    });
    navigate('/doctor/reports/templates');
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto animate-in fade-in duration-500">
      {/* Back Link */}
      <button 
        onClick={() => navigate('/doctor/reports/templates')} 
        className="flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-widest"
      >
        <ArrowLeft size={14} />
        Back to Templates
      </button>

      {/* Header */}
      <div>
        <h2 className="text-4xl font-black text-gray-900 tracking-tight leading-tight flex items-center gap-3">
          <LayoutTemplate className="text-[#22C55E]" size={36} />
          Edit Report <span className="text-[#22C55E]">Template</span>
        </h2>
        <p className="text-gray-400 font-semibold mt-1">
          Modify the structure and properties of your clinical review layout.
        </p>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Left Column: Details */}
        <div className="md:col-span-2 space-y-6 bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm">
          <h3 className="font-black text-gray-800 text-lg border-b border-gray-50 pb-3">Template Details</h3>

          {/* Template Name */}
          <div className="space-y-2">
            <label className="text-xs font-black text-gray-500 uppercase tracking-wider">Template Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cardiology Consultation Report"
              className="w-full px-4 py-3 bg-gray-50 border border-transparent hover:bg-gray-100/50 focus:bg-white focus:border-[#22C55E]/50 rounded-xl focus:outline-none transition-all font-semibold text-sm"
            />
          </div>

          {/* Specialty */}
          <div className="space-y-2">
            <label className="text-xs font-black text-gray-500 uppercase tracking-wider">Specialty / Specialty Category</label>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-transparent hover:bg-gray-100/50 focus:bg-white focus:border-[#22C55E]/50 rounded-xl focus:outline-none transition-all font-semibold text-sm cursor-pointer"
            >
              <option value="General Medicine">General Medicine</option>
              <option value="Cardiology">Cardiology</option>
              <option value="Neurology">Neurology</option>
              <option value="Pediatrics">Pediatrics</option>
              <option value="Orthopedics">Orthopedics</option>
              <option value="Oncology">Oncology</option>
              <option value="Dermatology">Dermatology</option>
            </select>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label className="text-xs font-black text-gray-500 uppercase tracking-wider">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide a brief explanation of when to use this template..."
              className="w-full px-4 py-3 bg-gray-50 border border-transparent hover:bg-gray-100/50 focus:bg-white focus:border-[#22C55E]/50 rounded-xl focus:outline-none transition-all font-semibold text-sm resize-none"
            />
          </div>
        </div>

        {/* Right Column: Sections Builder */}
        <div className="space-y-6 bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div className="border-b border-gray-50 pb-3">
              <h3 className="font-black text-gray-800 text-lg">Report Layout</h3>
              <p className="text-[10px] text-gray-400 font-bold uppercase mt-0.5">Section titles inside document</p>
            </div>

            {/* List of current sections */}
            <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
              {sections.map((section, idx) => (
                <div 
                  key={idx} 
                  className="flex items-center justify-between p-2.5 bg-gray-50 border border-gray-100 rounded-lg group hover:border-[#22C55E]/20 transition-all"
                >
                  <div className="flex items-center gap-2">
                    <GripVertical size={14} className="text-gray-300" />
                    <span className="text-xs font-bold text-gray-700">{section}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(idx)}
                    className="text-gray-300 hover:text-red-500 transition-colors p-1"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add section */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddSection(); } }}
                placeholder="Add new section..."
                className="flex-1 px-3 py-2 bg-gray-50 border border-transparent focus:bg-white focus:border-[#22C55E]/50 rounded-lg focus:outline-none transition-all font-semibold text-xs"
              />
              <Button
                type="button"
                onClick={handleAddSection}
                className="bg-gray-100 hover:bg-gray-200 text-gray-750 font-bold rounded-lg p-2.5 h-auto text-xs"
              >
                <Plus size={16} />
              </Button>
            </div>
          </div>

          <div className="pt-6 border-t border-gray-50 mt-6 flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/doctor/reports/templates')}
              className="flex-1 border-gray-250 hover:bg-gray-50 font-bold text-xs rounded-xl py-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-[#22C55E] hover:bg-[#1eb053] text-white font-bold text-xs rounded-xl py-4 flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Save size={14} />
              Save Changes
            </Button>
          </div>
        </div>

      </form>
    </div>
  );
};

export default EditTemplate;
