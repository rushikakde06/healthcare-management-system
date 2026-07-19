import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, 
  UploadCloud, 
  X, 
  Check, 
  LayoutTemplate 
} from 'lucide-react';
import { toast } from 'sonner';

interface LocalTemplate {
  id: string;
  name: string;
  description: string;
  sectionsCount: number;
  updatedDate: string;
  theme: 'emerald' | 'rose' | 'amber' | 'indigo' | 'teal' | 'blue';
  isDefault?: boolean;
}

const SECTION_OPTIONS = [
  'Patient Information',
  'Treatment Plan',
  'Diagnosis Plan',
  'Chief Complaint',
  'Prescription',
  'Investigation',
  'History',
  'Recommendations',
  'Doctor Signature'
];

const CreateTemplate: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form states
  const [name, setName] = useState('');
  const [headerText, setHeaderText] = useState('Health Portal');
  const [footerText, setFooterText] = useState('Confidential Medical Document');
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [layout, setLayout] = useState<'portrait' | 'landscape'>('portrait');
  const [selectedSections, setSelectedSections] = useState<string[]>(SECTION_OPTIONS);

  const handleLogoClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error('File size exceeds 2MB limit');
        return;
      }
      const previewUrl = URL.createObjectURL(file);
      setLogoPreview(previewUrl);
      toast.success('Logo uploaded successfully');
    }
  };

  const handleRemoveLogo = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLogoPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const toggleSection = (section: string) => {
    if (selectedSections.includes(section)) {
      setSelectedSections(selectedSections.filter(s => s !== section));
    } else {
      setSelectedSections([...selectedSections, section]);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Template name is required');
      return;
    }

    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    const newTemplate: LocalTemplate = {
      id: `temp_${Date.now()}`,
      name: name.trim(),
      description: `Custom report template containing ${selectedSections.length} sections.`,
      sectionsCount: selectedSections.length,
      updatedDate: formattedDate,
      theme: 'emerald', // default theme
      isDefault: false
    };

    // Load current templates list
    const stored = localStorage.getItem('healthportal_templates');
    let currentTemplates: LocalTemplate[] = [];
    if (stored) {
      try {
        currentTemplates = JSON.parse(stored);
      } catch (err) {
        currentTemplates = [];
      }
    }

    // Append new template
    const updatedTemplates = [...currentTemplates, newTemplate];
    localStorage.setItem('healthportal_templates', JSON.stringify(updatedTemplates));

    toast.success('Template Created Successfully!', {
      description: `"${name}" template is now available.`,
    });
    navigate('/doctor/reports/templates');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] -m-8 p-8 transition-colors duration-300">
      <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
        
        {/* Header and Breadcrumb */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl shadow-sm border border-emerald-100/30 flex items-center justify-center">
            <LayoutTemplate size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Create Report Template</h1>
            <nav className="text-slate-400 text-xs font-semibold mt-0.5">
              <span>Reports</span>
              <span className="mx-1.5">&gt;</span>
              <span>Templates</span>
              <span className="mx-1.5">&gt;</span>
              <span className="text-emerald-500 font-bold">Create</span>
            </nav>
          </div>
        </div>

        {/* White Card Container */}
        <div className="bg-white rounded-[16px] border border-slate-100 shadow-sm p-6 sm:p-8 space-y-8">
          
          <form onSubmit={handleSave} className="space-y-8">
            
            {/* Template Information */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider border-b border-slate-50 pb-2">
                Template Information
              </h2>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Template Name
                </label>
                <input 
                  type="text" 
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter template name"
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Branding Section */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider border-b border-slate-50 pb-2">
                Branding
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Logo Upload Box */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    Hospital Logo
                  </label>
                  <div 
                    onClick={handleLogoClick}
                    className="h-32 border-dashed border-2 border-emerald-300 rounded-xl bg-emerald-50/10 flex flex-col items-center justify-center cursor-pointer hover:bg-emerald-50/20 transition-all relative overflow-hidden"
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept="image/*"
                      className="hidden" 
                    />
                    {logoPreview ? (
                      <div className="relative w-full h-full group p-2">
                        <img 
                          src={logoPreview} 
                          alt="Logo Preview" 
                          className="w-full h-full object-contain rounded-lg"
                        />
                        <button 
                          type="button"
                          onClick={handleRemoveLogo}
                          className="absolute top-2 right-2 bg-slate-900/80 hover:bg-slate-900 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <div className="text-center space-y-1">
                        <UploadCloud className="text-emerald-500 mx-auto" size={24} />
                        <p className="text-xs font-bold text-emerald-600">Click to upload</p>
                        <p className="text-[10px] text-slate-450 font-medium">PNG, JPG up to 2MB</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Text Inputs */}
                <div className="space-y-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Header Text
                    </label>
                    <input 
                      type="text"
                      value={headerText}
                      onChange={(e) => setHeaderText(e.target.value)}
                      placeholder="Health Portal"
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium placeholder:text-slate-400"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Footer Text
                    </label>
                    <input 
                      type="text"
                      value={footerText}
                      onChange={(e) => setFooterText(e.target.value)}
                      placeholder="Confidential Medical Document"
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 font-medium placeholder:text-slate-400"
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* Layout Section */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider border-b border-slate-50 pb-2">
                Layout
              </h2>
              
              <div className="flex items-center gap-4">
                
                {/* Portrait Card */}
                <button
                  type="button"
                  onClick={() => setLayout('portrait')}
                  className={`px-5 py-3 rounded-xl border text-sm font-bold flex items-center gap-2.5 transition-all outline-none ${
                    layout === 'portrait'
                      ? 'border-emerald-500 bg-emerald-50/10 text-emerald-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                    layout === 'portrait' ? 'border-emerald-500 text-emerald-500' : 'border-slate-300'
                  }`}>
                    {layout === 'portrait' && <div className="w-2 h-2 rounded-full bg-emerald-500" />}
                  </div>
                  A4 Portrait
                </button>

                {/* Middle Page outline icon */}
                <div className="w-12 h-12 rounded-xl border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <FileText size={20} className={layout === 'landscape' ? 'rotate-90 transition-transform duration-300' : 'transition-transform duration-300'} />
                </div>

                {/* Landscape Card */}
                <button
                  type="button"
                  onClick={() => setLayout('landscape')}
                  className={`px-5 py-3 rounded-xl border text-sm font-bold flex items-center gap-2.5 transition-all outline-none ${
                    layout === 'landscape'
                      ? 'border-emerald-500 bg-emerald-50/10 text-emerald-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                    layout === 'landscape' ? 'border-emerald-500 text-emerald-500' : 'border-slate-300'
                  }`}>
                    {layout === 'landscape' && <div className="w-2 h-2 rounded-full bg-emerald-500" />}
                  </div>
                  A4 Landscape
                </button>

              </div>
            </div>

            {/* Include Sections */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider border-b border-slate-50 pb-2">
                Include Sections
              </h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-4 gap-x-6">
                {SECTION_OPTIONS.map((section, idx) => {
                  const isChecked = selectedSections.includes(section);
                  return (
                    <div 
                      key={idx}
                      onClick={() => toggleSection(section)}
                      className="flex items-center gap-3 cursor-pointer select-none py-1 group"
                    >
                      <div className={`w-5 h-5 rounded flex items-center justify-center transition-all border ${
                        isChecked 
                          ? 'bg-emerald-500 border-emerald-500 text-white' 
                          : 'bg-white border-slate-200 text-transparent group-hover:border-slate-350'
                      }`}>
                        <Check size={12} className="stroke-[3.5]" />
                      </div>
                      <span className="text-sm font-semibold text-slate-700 group-hover:text-slate-900 transition-colors">
                        {section}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Buttons Row */}
            <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
              <div>
                <button 
                  type="button"
                  onClick={() => navigate('/doctor/reports/templates')}
                  className="px-5 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-650 font-bold rounded-xl text-sm transition-all"
                >
                  Cancel
                </button>
              </div>
              <div>
                <button 
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm shadow-sm transition-all"
                >
                  Save Template
                </button>
              </div>
            </div>

          </form>

        </div>

      </div>
    </div>
  );
};

export default CreateTemplate;
