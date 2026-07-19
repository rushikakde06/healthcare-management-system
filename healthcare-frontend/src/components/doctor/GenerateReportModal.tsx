import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Sparkles, Bold, Italic, Underline, Link, Undo, Redo, 
  Monitor, Tablet, Smartphone, FileCheck, Eye, Save, 
  UploadCloud, AlertCircle, CheckCircle2, RotateCcw, 
  Trash2, List, Info
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  saveDraft, 
  finalizeReport, 
  DraftReport 
} from '@/pages/doctor/reports/reportsDashboardData';
import { toast } from 'sonner';

interface Appointment {
  id: string | number;
  patient_id: number;
  doctor_id: number;
  status: string;
  notes: string;
  scheduled_at: string;
  jitsi_room_id: string | null;
  created_at: string;
  updated_at: string | null;
  patientName: string;
  patientId: string;
  type: string;
  reason: string;
}

interface GenerateReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: Appointment | null;
  onSuccess?: () => void;
}

interface TemplatePreset {
  id: string;
  name: string;
  description: string;
  theme: 'green' | 'blue' | 'rose' | 'indigo' | 'teal' | 'purple';
  headerText: string;
  footerText: string;
  sections: Record<string, string>;
  logoUrl?: string;
  department: string;
}

const TEMPLATE_PRESETS: Record<string, TemplatePreset> = {
  general: {
    id: 'general',
    name: 'General Consultation Report',
    description: 'Comprehensive report for general medical consultations and symptoms.',
    theme: 'green',
    department: 'General Medicine',
    headerText: 'Health Portal Clinic\n123 Health Street, Indore, Madhya Pradesh - 452001\n+91 12345 67890 | info@healthportal.local',
    footerText: 'Dr. Priya Mehta\nMBBS, MD (Medicine)\nReg. No. MP-12345',
    sections: {
      'Chief Complaint': 'Patient presents with complaints of intermittent headache and mild fever since 2 days.',
      'Consultation Summary': 'The patient reported intermittent headache for the past two days, associated with mild fever and fatigue. No history of nausea, vomiting or blurred vision. Appetite is normal. Sleep disturbed due to headache.',
      'Findings': '• Temperature: 99.1°F\n• Blood Pressure: 120/80 mmHg\n• Pulse Rate: 78 bpm\n• Respiratory Rate: 16/min\n• Lungs: Clear bilaterally',
      'Assessment': 'Likely Viral Fever with Tension Headache.',
      'Recommendations': '• Take rest and increase fluid intake.\n• Paracetamol 650 mg PO PRN for fever or severe headache.\n• Keep hydrated and check temperature twice daily.',
      'Follow-up Instructions': 'Follow up in 3 days or earlier if symptoms worsen (e.g. persistent high fever, vomiting, stiff neck).',
    }
  },
  cardiology: {
    id: 'cardiology',
    name: 'Cardiology Report',
    description: 'Specialized clinical assessment for chest pain, cardiac events, and heart health.',
    theme: 'blue',
    department: 'Cardiology',
    headerText: 'Health Portal Cardiology & Vascular Center\n123 Health Street, Indore, Madhya Pradesh - 452001\n+91 12345 67890 | cardiology@healthportal.local',
    footerText: 'Dr. Priya Mehta\nMD (Cardiology), FACC\nReg. No. MP-12345',
    sections: {
      'Chief Complaint': 'Exertional chest pressure and mild shortness of breath radiating to left shoulder.',
      'Consultation Summary': '54-year-old patient reports brief episodes of chest tightness occurring over the last week during brisk walks, resolving with rest. Positive history of hyperlipidemia and family history of early coronary artery disease.',
      'Findings': '• Blood Pressure: 138/85 mmHg\n• Electrocardiogram (ECG): Normal sinus rhythm, no acute ST-T wave changes.\n• Cardiac Auscultation: Normal S1/S2, no murmurs.',
      'Assessment': 'Suspected Stable Angina / Coronary Artery Disease risk.',
      'Recommendations': '• Schedule outpatient Stress Echocardiogram.\n• Continue low-dose Aspirin 75mg daily.\n• Initiate Atorvastatin 20mg at night.',
      'Follow-up Instructions': 'Follow up in 1 week. Go to the nearest Emergency Department immediately if chest pain is persistent, radiates to jaw/arm, or is accompanied by sweating.',
    }
  },
  dermatology: {
    id: 'dermatology',
    name: 'Dermatology Report',
    description: 'Detailed analysis for skin rashes, lesions, and allergy evaluations.',
    theme: 'rose',
    department: 'Dermatology',
    headerText: 'Health Portal Skin & Dermatology Clinic\n123 Health Street, Indore, Madhya Pradesh - 452001\n+91 12345 67890 | derma@healthportal.local',
    footerText: 'Dr. Priya Mehta\nMD (Dermatology)\nReg. No. MP-12345',
    sections: {
      'Chief Complaint': 'Pruritic erythematous rash on bilateral forearms and neck for 3 days.',
      'Consultation Summary': 'Patient reports sudden onset of red, itchy bumps following exposure to outdoor weeds/plants during weekend gardening. Denies systemic symptoms, fever, or difficulty breathing.',
      'Findings': '• Skin Exam: Well-demarcated erythematous papules and plaques with mild scaling on extensor surfaces of both forearms and neck.\n• General: No facial swelling, oral lesions, or lymphadenopathy.',
      'Assessment': 'Acute Contact Dermatitis.',
      'Recommendations': '• Apply Hydrocortisone 1% cream topically to affected areas twice daily for 5 days.\n• Take Cetirizine 10mg daily for pruritus.\n• Avoid contact with potential plant allergens.',
      'Follow-up Instructions': 'Return to clinic in 1 week if rash is unresponsive to steroids or shows signs of secondary infection (pus, warmth, severe pain).',
    }
  },
  followup: {
    id: 'followup',
    name: 'Follow-up Report',
    description: 'Standard report layout optimized for reviewing treatment efficacy and progress.',
    theme: 'green',
    department: 'General Medicine',
    headerText: 'Health Portal Clinic\n123 Health Street, Indore, Madhya Pradesh - 452001\n+91 12345 67890 | info@healthportal.local',
    footerText: 'Dr. Priya Mehta\nMBBS, MD (Medicine)\nReg. No. MP-12345',
    sections: {
      'Chief Complaint': 'Follow-up for essential hypertension management.',
      'Consultation Summary': 'Patient returns for evaluation of blood pressure control. Reports regular compliance with daily Amlodipine. No headaches, chest pain, or ankle swelling reported.',
      'Findings': '• Home BP Logs: Average 128/82 mmHg.\n• Clinic Blood Pressure: 130/84 mmHg\n• Heart Rate: 72 bpm',
      'Assessment': 'Essential hypertension, well-controlled on current monotherapy.',
      'Recommendations': '• Continue Amlodipine 5mg PO daily.\n• Maintain low sodium diet and regular moderate exercise.\n• Keep logging home BP measurements weekly.',
      'Follow-up Instructions': 'Routine check-up in 3 months, or sooner if home BP readings consistently exceed 140/90 mmHg.',
    }
  },
  pediatric: {
    id: 'pediatric',
    name: 'Pediatric Report',
    description: 'Optimized for children examinations, growth milestones, and immunizations.',
    theme: 'purple',
    department: 'Pediatrics',
    headerText: 'Health Portal Pediatrics Care Center\n123 Health Street, Indore, Madhya Pradesh - 452001\n+91 12345 67890 | pediatrics@healthportal.local',
    footerText: 'Dr. Priya Mehta\nMD (Pediatrics), DCH\nReg. No. MP-12345',
    sections: {
      'Chief Complaint': 'Well-child visit and booster immunizations.',
      'Consultation Summary': '4-year-old child presenting with parents for routine health check. Milestone achievements are age-appropriate. Eating well and sleeping 10-11 hours per night.',
      'Findings': '• Weight: 16.2 kg (55th percentile)\n• Height: 104 cm (60th percentile)\n• Heart: Regular rhythm, no murmurs.\n• Milestones: Walks, runs, jumps, speaks full sentences.',
      'Assessment': 'Healthy child, age-appropriate development.',
      'Recommendations': '• Administered MMR and Varicella boosters today.\n• Counsel parents on balanced pediatric nutrition.\n• Restrict screen time to less than 1 hour daily.',
      'Follow-up Instructions': 'Next routine developmental assessment in 1 year, or as required for acute illnesses.',
    }
  },
  neurology: {
    id: 'neurology',
    name: 'Neurology Report',
    description: 'Detailed reporting template for motor functions, reflexes, and cognitive status.',
    theme: 'indigo',
    department: 'Neurology',
    headerText: 'Health Portal Neurology & Spine Center\n123 Health Street, Indore, Madhya Pradesh - 452001\n+91 12345 67890 | neuro@healthportal.local',
    footerText: 'Dr. Priya Mehta\nDM (Neurology)\nReg. No. MP-12345',
    sections: {
      'Chief Complaint': 'Intermittent numbness and tingling in the right hand (thumb and index finger).',
      'Consultation Summary': '38-year-old office worker reports progressive paresthesia in the right hand, worse at night and during keyboard usage. Positive Tinel\'s and Phalen\'s signs during examination.',
      'Findings': '• Mental Status: Alert, oriented, normal speech.\n• Sensory: Decreased sensation to light touch in the right thumb and index finger.\n• Motor: Normal strength (5/5) in all hand muscle groups.',
      'Assessment': 'Mild right Carpal Tunnel Syndrome.',
      'Recommendations': '• Wear wrist splint at night for 4 weeks.\n• Ergonomic desk adjustments.\n• Ibuprofen 400mg PO PRN for discomfort.',
      'Follow-up Instructions': 'Follow up in 4 weeks. Refer for Nerve Conduction Study (NCS) if symptoms do not improve.',
    }
  }
};

const GenerateReportModal: React.FC<GenerateReportModalProps> = ({ isOpen, onClose, appointment, onSuccess }) => {
  if (!isOpen || !appointment) return null;

  // ---------------- STATE ----------------
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>('general');
  const [theme, setTheme] = useState<'green' | 'blue' | 'rose' | 'indigo' | 'teal' | 'purple'>('green');
  
  // Customization State
  const [clinicLogo, setClinicLogo] = useState<string>('HEALTH PORTAL');
  const [headerText, setHeaderText] = useState<string>('');
  const [footerText, setFooterText] = useState<string>('');
  const [watermark, setWatermark] = useState<string>('CONFIDENTIAL');
  const [showWatermark, setShowWatermark] = useState<boolean>(false);
  const [reportTitle, setReportTitle] = useState<string>('GENERAL CONSULTATION REPORT');
  const [signature, setSignature] = useState<string>('Dr. Priya Mehta');

  // Report Document Sections State
  const [sections, setSections] = useState<Record<string, string>>({});

  // Attachments State
  const [attachments, setAttachments] = useState<Array<{ id: string; name: string; type: string; url: string; date: string }>>([
    {
      id: 'att_1',
      name: 'Chest X-Ray.png',
      type: 'X-Ray',
      url: 'https://images.unsplash.com/photo-1576086213369-97a306d36557?w=120&auto=format&fit=crop&q=60',
      date: '29 May 2026'
    }
  ]);
  
  // Editor view states
  const [editorWidth, setEditorWidth] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [zoom, setZoom] = useState<number>(100);

  // Customization Tabs (Left column now)
  const [customizationTab, setCustomizationTab] = useState<'content' | 'headerfooter' | 'settings'>('content');

  // AI State
  const [aiContentStatus, setAiContentStatus] = useState<'generated' | 'accepted' | 'manual'>('generated');
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);

  // Review Workflow
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [missingSections, setMissingSections] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // File Uploader Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load template preset when selected key changes
  useEffect(() => {
    const preset = TEMPLATE_PRESETS[selectedTemplateKey];
    if (preset) {
      setTheme(preset.theme);
      setReportTitle(preset.name.toUpperCase());
      setHeaderText(preset.headerText);
      setFooterText(preset.footerText);
      setSections({ ...preset.sections });
    }
  }, [selectedTemplateKey]);

  // Handle template selection
  const handleTemplateChange = (key: string) => {
    setSelectedTemplateKey(key);
    setAiContentStatus('generated'); // Reset AI status for new template
  };

  // Theme colors lookup
  const getThemeColorClass = () => {
    switch (theme) {
      case 'green': return 'bg-[#22C55E] text-white border-[#22C55E]';
      case 'blue': return 'bg-blue-600 text-white border-blue-600';
      case 'rose': return 'bg-rose-500 text-white border-rose-500';
      case 'indigo': return 'bg-indigo-600 text-white border-indigo-600';
      case 'teal': return 'bg-teal-500 text-white border-teal-500';
      case 'purple': return 'bg-purple-600 text-white border-purple-600';
      default: return 'bg-[#22C55E] text-white border-[#22C55E]';
    }
  };

  const getThemeTextClass = () => {
    switch (theme) {
      case 'green': return 'text-[#22C55E]';
      case 'blue': return 'text-blue-600';
      case 'rose': return 'text-rose-500';
      case 'indigo': return 'text-indigo-600';
      case 'teal': return 'text-teal-500';
      case 'purple': return 'text-purple-600';
      default: return 'text-[#22C55E]';
    }
  };

  const getThemeBorderClass = () => {
    switch (theme) {
      case 'green': return 'border-[#22C55E]';
      case 'blue': return 'border-blue-600';
      case 'rose': return 'border-rose-500';
      case 'indigo': return 'border-indigo-600';
      case 'teal': return 'border-teal-500';
      case 'purple': return 'border-purple-600';
      default: return 'border-[#22C55E]';
    }
  };

  // Section field changes
  const handleSectionChange = (sectionTitle: string, value: string) => {
    setSections(prev => ({
      ...prev,
      [sectionTitle]: value
    }));
    if (aiContentStatus === 'generated') {
      setAiContentStatus('manual');
    }
  };

  // AI helpers
  const handleRegenerate = () => {
    setIsRegenerating(true);
    toast.loading('Regenerating AI content from transcript...', { id: 'ai-regen' });
    setTimeout(() => {
      const currentPreset = TEMPLATE_PRESETS[selectedTemplateKey];
      if (currentPreset) {
        const adjustedSections: Record<string, string> = {};
        Object.keys(currentPreset.sections).forEach(key => {
          adjustedSections[key] = currentPreset.sections[key] + '\n\n[Clinical AI Summary Update: Validated against standard diagnostic rules.]';
        });
        setSections(adjustedSections);
        setAiContentStatus('generated');
      }
      setIsRegenerating(false);
      toast.success('AI Report sections updated successfully.', { id: 'ai-regen' });
    }, 1500);
  };

  const handleAcceptAI = () => {
    setAiContentStatus('accepted');
    toast.success('AI Clinical content accepted.');
  };

  const handleEditManually = () => {
    setAiContentStatus('manual');
    toast.info('Switched to manual editing mode.');
  };

  // Attachment upload simulation
  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      const newAttachment = {
        id: `att_${Date.now()}`,
        name: file.name,
        type: file.type.includes('image') ? 'Scan' : 'Document',
        url: file.type.includes('image') 
          ? URL.createObjectURL(file) 
          : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&auto=format&fit=crop&q=60',
        date: 'Today'
      };
      setAttachments(prev => [...prev, newAttachment]);
      toast.success(`Attached ${file.name} successfully.`);
    }
  };

  const deleteAttachment = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setAttachments(prev => prev.filter(att => att.id !== id));
    toast.info('Attachment removed.');
  };


  // Review workflow
  const handleReviewReport = () => {
    // Validate required fields
    const missing: string[] = [];
    const errors: string[] = [];

    // Core clinical fields must not be empty
    if (!sections['Chief Complaint'] || sections['Chief Complaint'].trim() === '') {
      missing.push('Chief Complaint');
    }
    if (!sections['Assessment'] || sections['Assessment'].trim() === '') {
      missing.push('Assessment');
    }
    if (!sections['Recommendations'] || sections['Recommendations'].trim() === '') {
      missing.push('Recommendations');
    }

    // Check all sections
    Object.keys(sections).forEach(key => {
      if (!sections[key] || sections[key].trim() === '') {
        if (!missing.includes(key)) {
          missing.push(key);
        }
      }
    });

    setMissingSections(missing);
    
    if (missing.length > 0) {
      errors.push(`Validation alert: ${missing.length} section(s) are empty or incomplete.`);
    }
    
    setValidationErrors(errors);
    setIsReviewing(true);
    toast.info('Entered Review Mode. Checking document verification status.');
  };

  // Submit report
  const handleSubmitReport = () => {
    // Check key requirements first
    const vitalMissing = [];
    if (!sections['Chief Complaint'] || sections['Chief Complaint'].trim() === '') vitalMissing.push('Chief Complaint');
    if (!sections['Assessment'] || sections['Assessment'].trim() === '') vitalMissing.push('Assessment');
    if (!sections['Recommendations'] || sections['Recommendations'].trim() === '') vitalMissing.push('Recommendations');

    if (vitalMissing.length > 0) {
      toast.error('Cannot submit report! Missing critical clinical fields: ' + vitalMissing.join(', '));
      return;
    }

    try {
      // 1. Create a draft in local storage first to hook into the existing saveDraft / finalizeReport flow
      const draftId = `draft_${Date.now()}`;
      const mockDraft: DraftReport = {
        id: draftId,
        patientId: `pat_${appointment.patient_id}`,
        patientName: appointment.patientName,
        patientAge: 28, 
        patientGender: 'Male',
        patientMRN: appointment.patientId,
        templateId: selectedTemplateKey,
        title: `${TEMPLATE_PRESETS[selectedTemplateKey].name} - ${appointment.patientName}`,
        status: 'Draft',
        dateCreated: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        clinicalNotes: appointment.reason || 'Telehealth Consultation',
        sections: sections
      };

      saveDraft(mockDraft);

      // 2. Finalize the draft
      const finalReport = finalizeReport(draftId, sections);

      toast.success('Report Submitted & Finalized!', {
        description: `Signature Code: ${finalReport.signatureCode}`,
        duration: 5000,
      });

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Failed to submit the report.');
    }
  };

  // Save as Draft
  const handleSaveAsDraft = () => {
    try {
      const draftId = `draft_${Date.now()}`;
      const mockDraft: DraftReport = {
        id: draftId,
        patientId: `pat_${appointment.patient_id}`,
        patientName: appointment.patientName,
        patientAge: 28, 
        patientGender: 'Male',
        patientMRN: appointment.patientId,
        templateId: selectedTemplateKey,
        title: `${TEMPLATE_PRESETS[selectedTemplateKey].name} - ${appointment.patientName}`,
        status: 'Draft',
        dateCreated: new Date().toISOString(),
        lastModified: new Date().toISOString(),
        clinicalNotes: appointment.reason || 'Telehealth Consultation',
        sections: sections
      };
      
      saveDraft(mockDraft);
      toast.success('Draft saved successfully.', {
        description: 'You can continue editing from the Draft Reports section.'
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      toast.error('Failed to save draft.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative flex flex-col bg-white rounded-3xl w-[94vw] h-[90vh] shadow-2xl overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200">
        
        {/* MODAL HEADER */}
        <div className="flex justify-between items-center px-8 py-5 border-b border-gray-100 bg-white">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl bg-green-50 text-green-600`}>
              <Sparkles size={20} className="fill-green-600/10" />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900 tracking-tight">Generate Patient Report</h2>
              <p className="text-xs font-bold text-gray-400">Create, customize, and electronically sign patient clinical documentation.</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-650 hover:bg-gray-100 rounded-xl transition-all"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* MODAL WORKSPACE (2-COLUMN LAYOUT) */}
        <div className="flex-1 flex overflow-hidden bg-gray-50/50">
          
          {/* COLUMN 1: LEFT PANEL (~28% width) - Profile, Templates & Customize Report */}
          <div className="w-[28%] border-r border-gray-100 bg-white flex flex-col overflow-y-auto custom-scrollbar p-6 space-y-6 shrink-0">
            
            {/* Patient Profile Avatar & Name ONLY (Above templates) */}
            <div className="flex items-center gap-4 bg-green-50/20 p-4 rounded-2xl border border-green-100/30">
              <div className="w-12 h-12 rounded-full bg-[#22C55E]/10 text-[#22C55E] flex items-center justify-center font-black text-lg border border-[#22C55E]/20">
                {(appointment.patientName || 'P').charAt(0)}
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-sm text-gray-800 leading-snug truncate">{appointment.patientName}</h4>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">Patient Profile</p>
              </div>
            </div>

            {/* Template Selection Dropdown Only (Cards removed) */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">
                Select Report Template
              </label>
              
              <div className="relative">
                <select 
                  value={selectedTemplateKey}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full bg-gray-50 border border-transparent hover:border-gray-200 rounded-2xl px-4 py-3.5 text-xs font-bold text-gray-750 focus:outline-none focus:ring-2 focus:ring-[#22C55E]/10 cursor-pointer appearance-none transition-all"
                >
                  <option value="general">General Consultation Report</option>
                  <option value="cardiology">Cardiology Report</option>
                  <option value="dermatology">Dermatology Report</option>
                  <option value="followup">Follow-up Report</option>
                  <option value="pediatric">Pediatric Report</option>
                  <option value="neurology">Neurology Report</option>
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-450 font-bold text-xs">
                  ▼
                </div>
              </div>
            </div>

            {/* 4. CUSTOMIZE REPORT (Moved here from Right side) */}
            <div className="space-y-4 pt-4 border-t border-gray-100 flex-1 flex flex-col">
              <label className="text-[10px] font-black text-gray-450 uppercase tracking-widest block">
                Customize Report
              </label>

              {/* Sub-tabs */}
              <div className="flex bg-gray-50 p-0.5 rounded-xl border border-gray-100 shrink-0">
                <button
                  onClick={() => setCustomizationTab('content')}
                  className={`flex-1 py-2 text-center rounded-lg text-[9px] font-black uppercase transition-all ${
                    customizationTab === 'content' ? 'bg-white text-gray-850 shadow-xs' : 'text-gray-400 hover:text-gray-650'
                  }`}
                >
                  Content
                </button>
                <button
                  onClick={() => setCustomizationTab('headerfooter')}
                  className={`flex-1 py-2 text-center rounded-lg text-[9px] font-black uppercase transition-all ${
                    customizationTab === 'headerfooter' ? 'bg-white text-gray-850 shadow-xs' : 'text-gray-400 hover:text-gray-650'
                  }`}
                >
                  Header & Footer
                </button>
                <button
                  onClick={() => setCustomizationTab('settings')}
                  className={`flex-1 py-2 text-center rounded-lg text-[9px] font-black uppercase transition-all ${
                    customizationTab === 'settings' ? 'bg-white text-gray-850 shadow-xs' : 'text-gray-400 hover:text-gray-650'
                  }`}
                >
                  Settings
                </button>
              </div>

              {/* TAB CONTENT: Content */}
              {customizationTab === 'content' && (
                <div className="space-y-5 flex-1 mt-2">

                  {/* Upload Image Section */}
                  <div className="space-y-2">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide block">Upload Images</span>
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange}
                      className="hidden" 
                      accept="image/*" 
                    />
                    <div 
                      onClick={triggerFileUpload}
                      className="border border-dashed border-gray-200 hover:border-[#22C55E]/40 rounded-xl p-3 bg-gray-50/40 hover:bg-green-50/10 cursor-pointer flex flex-col items-center justify-center text-center gap-1.5 transition-all"
                    >
                      <UploadCloud size={16} className="text-gray-400" />
                      <div>
                        <p className="text-[9px] font-bold text-gray-750 leading-none">Drag & drop or click to upload</p>
                        <p className="text-[8px] text-gray-400 font-semibold mt-1">PNG, JPG, JPEG up to 5MB</p>
                      </div>
                    </div>
                  </div>

                  {/* AI Summary Banner & Controls */}
                  <div className="p-3.5 bg-purple-50/30 rounded-xl border border-purple-100/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-purple-700 bg-purple-100/50 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                        <Sparkles size={8} className="fill-purple-700/10" />
                        AI Generated Content
                      </span>
                      <span className="text-[8px] text-purple-600/80 font-black tracking-wider bg-purple-100/20 px-1.5 py-0.5 rounded">
                        {aiContentStatus.toUpperCase()}
                      </span>
                    </div>
                    
                    <div className="text-[9px] text-purple-900/90 font-bold leading-relaxed">
                      AI has synthesized the clinical notes and meeting transcript to draft this report.
                    </div>

                    <div className="space-y-1 pt-1">
                      <Button 
                        onClick={handleRegenerate}
                        disabled={isRegenerating}
                        variant="outline" 
                        className="w-full text-[9px] font-bold py-1 px-2.5 h-7.5 rounded-lg border-purple-200 hover:bg-purple-50 text-purple-700 flex items-center justify-center gap-1 bg-white"
                      >
                        <RotateCcw size={10} className={isRegenerating ? 'animate-spin' : ''} />
                        {isRegenerating ? 'Regenerating...' : 'Regenerate Summary'}
                      </Button>
                      <div className="grid grid-cols-2 gap-1">
                        <Button 
                          onClick={handleAcceptAI}
                          disabled={aiContentStatus === 'accepted'}
                          className="text-[8px] font-bold h-7.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white"
                        >
                          Accept AI
                        </Button>
                        <Button 
                          onClick={handleEditManually}
                          disabled={aiContentStatus === 'manual'}
                          variant="outline"
                          className="text-[8px] font-bold h-7.5 rounded-lg border-purple-200 hover:bg-purple-50 text-purple-700 bg-white"
                        >
                          Edit Manually
                        </Button>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* TAB CONTENT: Header & Footer */}
              {customizationTab === 'headerfooter' && (
                <div className="space-y-3 flex-1 mt-2">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide block">Clinic Name / Logo Title</span>
                    <input 
                      type="text" 
                      value={clinicLogo} 
                      onChange={(e) => setClinicLogo(e.target.value)}
                      className="w-full bg-gray-50 border border-transparent hover:border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-green-400"
                    />
                  </div>
                  
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide block">Header Text</span>
                    <textarea 
                      value={headerText} 
                      onChange={(e) => setHeaderText(e.target.value)}
                      rows={3}
                      className="w-full bg-gray-50 border border-transparent hover:border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-green-400 resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide block">Footer Details</span>
                    <textarea 
                      value={footerText} 
                      onChange={(e) => setFooterText(e.target.value)}
                      rows={3}
                      className="w-full bg-gray-50 border border-transparent hover:border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-green-400 resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide block">Signature Name</span>
                    <input 
                      type="text" 
                      value={signature} 
                      onChange={(e) => setSignature(e.target.value)}
                      className="w-full bg-gray-50 border border-transparent hover:border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-green-400"
                    />
                  </div>
                </div>
              )}

              {/* TAB CONTENT: Settings */}
              {customizationTab === 'settings' && (
                <div className="space-y-3 flex-1 mt-2">
                  
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide block">Report Document Title</span>
                    <input 
                      type="text" 
                      value={reportTitle} 
                      onChange={(e) => setReportTitle(e.target.value)}
                      className="w-full bg-gray-50 border border-transparent hover:border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-green-400"
                    />
                  </div>

                  {/* Theme Selector */}
                  <div className="space-y-1.5">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide block">Theme Branding</span>
                    <div className="flex gap-1.5">
                      {[
                        { key: 'green', color: 'bg-[#22C55E]' },
                        { key: 'blue', color: 'bg-blue-600' },
                        { key: 'rose', color: 'bg-rose-500' },
                        { key: 'indigo', color: 'bg-indigo-600' },
                        { key: 'teal', color: 'bg-teal-500' },
                        { key: 'purple', color: 'bg-purple-600' }
                      ].map(t => (
                        <button 
                          key={t.key}
                          onClick={() => setTheme(t.key as any)}
                          className={`w-5 h-5 rounded-full ${t.color} flex items-center justify-center transition-all ${
                            theme === t.key ? 'ring-2 ring-offset-2 ring-gray-650' : 'hover:scale-105'
                          }`}
                          title={t.key}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Watermark Selector */}
                  <div className="space-y-2 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wide">Document Watermark</span>
                      <input 
                        type="checkbox" 
                        checked={showWatermark}
                        onChange={(e) => setShowWatermark(e.target.checked)}
                        className="w-4 h-4 text-[#22C55E] focus:ring-green-400 border-gray-300 rounded"
                      />
                    </div>
                    {showWatermark && (
                      <input 
                        type="text" 
                        value={watermark} 
                        onChange={(e) => setWatermark(e.target.value)}
                        placeholder="Watermark text"
                        className="w-full bg-gray-50 border border-transparent hover:border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-green-400"
                      />
                    )}
                  </div>

                </div>
              )}
            </div>

          </div>

          {/* COLUMN 2: RIGHT PANEL (~72% width) - Dedicated entirely to the report preview document */}
          <div className="flex-1 flex flex-col overflow-hidden p-6">
            
            {/* Toolbar: device layout sizing + zoom (Code View tab removed) */}
            <div className="flex justify-between items-center mb-4 bg-white p-3.5 rounded-2xl border border-gray-100 shadow-sm shrink-0">
              
              <div className="flex items-center gap-2 text-xs text-gray-400 font-bold">
                <Info size={14} className="text-gray-350" />
                <span>Double-click any section within the report paper below to edit contents.</span>
              </div>

              {/* Responsive simulation devices */}
              <div className="flex items-center gap-1.5 pr-4 border-r border-gray-100">
                <button 
                  onClick={() => setEditorWidth('desktop')}
                  className={`p-1.5 rounded-lg transition-all ${
                    editorWidth === 'desktop' ? 'bg-green-50 text-[#22C55E]' : 'text-gray-400 hover:text-gray-650'
                  }`}
                  title="Desktop Layout View"
                >
                  <Monitor size={15} />
                </button>
                <button 
                  onClick={() => setEditorWidth('tablet')}
                  className={`p-1.5 rounded-lg transition-all ${
                    editorWidth === 'tablet' ? 'bg-green-50 text-[#22C55E]' : 'text-gray-400 hover:text-gray-650'
                  }`}
                  title="Tablet Layout View"
                >
                  <Tablet size={15} />
                </button>
                <button 
                  onClick={() => setEditorWidth('mobile')}
                  className={`p-1.5 rounded-lg transition-all ${
                    editorWidth === 'mobile' ? 'bg-green-50 text-[#22C55E]' : 'text-gray-400 hover:text-gray-650'
                  }`}
                  title="Mobile Layout View"
                >
                  <Smartphone size={15} />
                </button>
              </div>

              {/* Zoom controls */}
              <div className="flex items-center gap-2.5 text-xs text-gray-500 font-bold">
                <button 
                  onClick={() => setZoom(prev => Math.max(50, prev - 10))}
                  className="w-7 h-7 flex items-center justify-center hover:bg-gray-50 rounded-lg border border-gray-100"
                >
                  -
                </button>
                <span>{zoom}%</span>
                <button 
                  onClick={() => setZoom(prev => Math.min(150, prev + 10))}
                  className="w-7 h-7 flex items-center justify-center hover:bg-gray-50 rounded-lg border border-gray-100"
                >
                  +
                </button>
              </div>

            </div>

            {/* WYSIWYG text toolbar */}
            <div className="flex items-center gap-1 bg-white px-4 py-2 border-l border-r border-t border-gray-100 rounded-t-2xl shrink-0">
              <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded" title="Undo"><Undo size={14} /></button>
              <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded" title="Redo"><Redo size={14} /></button>
              <div className="w-[1px] h-4 bg-gray-100 mx-1"></div>
              <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded font-bold" title="Bold"><Bold size={14} /></button>
              <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded italic" title="Italic"><Italic size={14} /></button>
              <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded underline" title="Underline"><Underline size={14} /></button>
              <div className="w-[1px] h-4 bg-gray-100 mx-1"></div>
              <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded" title="Bullet List"><List size={14} /></button>
              <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded" title="Link"><Link size={14} /></button>
            </div>

            {/* Scrollable sheet container */}
            <div className="flex-1 overflow-y-auto bg-gray-100 rounded-b-2xl p-6 border-l border-r border-b border-gray-100 flex justify-center">
              
              {/* Report Paper Sheet (Styled with Georgia serif font to make it look realistic) */}
              <div 
                style={{ 
                  transform: `scale(${zoom / 100})`, 
                  transformOrigin: 'top center',
                  width: editorWidth === 'desktop' ? '100%' : editorWidth === 'tablet' ? '768px' : '450px',
                  fontFamily: 'Georgia, Cambria, "Times New Roman", Times, serif'
                }}
                className={`bg-white shadow-md rounded-lg p-12 min-h-[950px] relative transition-all duration-300 border-t-[5px] ${getThemeBorderClass()}`}
              >
                {/* Review Mode Banner Overlay */}
                {isReviewing && (
                  <div className="absolute top-0 left-0 right-0 bg-yellow-50 border-b border-yellow-100 px-6 py-2.5 text-xs text-yellow-800 font-bold flex items-center justify-between z-10 font-sans">
                    <span className="flex items-center gap-1.5">
                      <AlertCircle size={14} />
                      Review Mode active. Fields are read-only.
                    </span>
                    <button 
                      onClick={() => setIsReviewing(false)} 
                      className="text-xs text-gray-500 hover:text-gray-800 hover:underline"
                    >
                      Resume Editing
                    </button>
                  </div>
                )}

                {/* WATERMARK */}
                {showWatermark && (
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none select-none z-0 overflow-hidden">
                    <div className="text-gray-900 font-black text-8xl rotate-[-30deg] tracking-wider uppercase font-sans">
                      {watermark}
                    </div>
                  </div>
                )}

                {/* PREVIEW CONTAINER */}
                <div className="space-y-6 relative z-10">
                  
                  {/* Brand Header */}
                  <div className="flex justify-between items-start border-b border-gray-100 pb-5">
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${getThemeColorClass()} font-bold text-sm shrink-0 font-sans`}>
                        H
                      </div>
                      <span className="font-bold text-gray-800 text-sm tracking-tight font-sans">{clinicLogo}</span>
                    </div>
                    <div className="text-right text-[10px] text-gray-400 font-bold whitespace-pre-line leading-relaxed font-sans">
                      {headerText}
                    </div>
                  </div>

                  {/* Report Title */}
                  <div className="text-center my-6">
                    <h3 className="text-lg font-bold text-gray-800 tracking-tight uppercase border-b-2 border-gray-100 pb-2 inline-block px-8">
                      {reportTitle}
                    </h3>
                  </div>

                  {/* Non-editable Patient Info Section inside the report */}
                  <div className="grid grid-cols-2 gap-x-6 gap-y-4 bg-gray-50/40 p-5 rounded-xl border border-gray-100 text-xs my-4 font-sans">
                    
                    {/* Left: Patient Info */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-1 mb-2">Patient Information</h4>
                      <div className="grid grid-cols-3 gap-1 leading-relaxed">
                        <span className="text-gray-400 font-bold">Name:</span>
                        <span className="col-span-2 font-bold text-gray-800">{appointment.patientName}</span>
                        
                        <span className="text-gray-400 font-bold">Patient ID:</span>
                        <span className="col-span-2 font-mono font-bold text-gray-700">{appointment.patientId}</span>
                        
                        <span className="text-gray-400 font-bold">Age / Gender:</span>
                        <span className="col-span-2 font-bold text-gray-700">28 / Male</span>
                        
                        <span className="text-gray-400 font-bold">Phone:</span>
                        <span className="col-span-2 font-bold text-gray-700">+91 98765 43210</span>
                      </div>
                    </div>

                    {/* Right: Consultation Info */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-1 mb-2">Consultation Information</h4>
                      <div className="grid grid-cols-3 gap-1 leading-relaxed">
                        <span className="text-gray-400 font-bold">Date & Time:</span>
                        <span className="col-span-2 font-bold text-gray-700">29 May 2026, 03:41 PM</span>
                        
                        <span className="text-gray-400 font-bold">Visit Type:</span>
                        <span className="col-span-2 font-bold text-gray-700">{appointment.type}</span>
                        
                        <span className="text-gray-400 font-bold">Doctor:</span>
                        <span className="col-span-2 font-bold text-gray-700">Dr. Priya Mehta</span>
                        
                        <span className="text-gray-400 font-bold">Department:</span>
                        <span className="col-span-2 font-bold text-gray-700">{TEMPLATE_PRESETS[selectedTemplateKey].department}</span>
                      </div>
                    </div>

                  </div>

                  {/* TWO-COLUMN LAYOUT: Left sidebar for attachments, right for clinical report fields */}
                  <div className="grid grid-cols-12 gap-8 items-stretch">
                    
                    {/* Left: Attachment Thumbnails Sidebar */}
                    <div className="col-span-3 border-r border-gray-100 pr-6 space-y-4">
                      <h4 className="text-[9px] font-black text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-1.5 font-sans">Attachments</h4>
                      
                      {attachments.length === 0 ? (
                        <p className="text-[10px] text-gray-450 font-bold italic py-4 font-sans">No scans uploaded.</p>
                      ) : (
                        <div className="space-y-3.5">
                          {attachments.map(att => (
                            <div key={att.id} className="group/att border border-gray-100 rounded-xl overflow-hidden bg-gray-50/50 p-1.5 relative hover:shadow-xs transition-all font-sans">
                              <img 
                                src={att.url} 
                                alt={att.name} 
                                className="w-full h-20 object-cover rounded-lg border border-gray-150"
                              />
                              <div className="p-1 mt-1">
                                <p className="text-[9px] font-bold text-gray-800 truncate" title={att.name}>{att.name}</p>
                                <p className="text-[8px] text-gray-450 font-semibold">{att.date}</p>
                              </div>
                              {!isReviewing && (
                                <button 
                                  onClick={(e) => deleteAttachment(att.id, e)}
                                  className="absolute top-2 right-2 bg-red-50 text-red-500 p-1 rounded-md opacity-0 group-hover/att:opacity-100 hover:bg-red-150 transition-all shadow-sm"
                                >
                                  <Trash2 size={10} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Right: Main Report sections */}
                    <div className="col-span-9 space-y-6">
                      {Object.keys(sections).map((key) => {
                        const isFieldEmpty = !sections[key] || sections[key].trim() === '';
                        const isRequiredAndMissing = isReviewing && isFieldEmpty && ['Chief Complaint', 'Assessment', 'Recommendations'].includes(key);

                        return (
                          <div 
                            key={key} 
                            className={`p-3.5 rounded-2xl border transition-all ${
                              isRequiredAndMissing 
                                ? 'bg-yellow-50/70 border-yellow-300 shadow-xs' 
                                : 'border-transparent hover:border-gray-100'
                            }`}
                          >
                            <div className="flex justify-between items-center mb-1.5 font-sans">
                              <label className="text-[10px] font-black text-gray-650 uppercase tracking-widest flex items-center gap-1.5">
                                {key}
                                {['Chief Complaint', 'Assessment', 'Recommendations'].includes(key) && (
                                  <span className="text-[8px] text-[#22C55E] font-bold lowercase italic font-sans">(required)</span>
                                )}
                              </label>
                              {isRequiredAndMissing && (
                                <span className="text-[8px] font-black text-yellow-750 bg-yellow-100/50 px-2 py-0.5 rounded-md flex items-center gap-0.5">
                                  <AlertCircle size={9} />
                                  Requires Entry
                                </span>
                              )}
                            </div>

                            {isReviewing ? (
                              <p className="text-xs text-gray-800 leading-relaxed whitespace-pre-wrap pl-1 font-serif">
                                {sections[key] || <span className="text-gray-300 italic">No entry provided.</span>}
                              </p>
                            ) : (
                              <textarea
                                value={sections[key]}
                                onChange={(e) => handleSectionChange(key, e.target.value)}
                                placeholder={`Describe ${key.toLowerCase()}...`}
                                rows={key === 'Consultation Summary' ? 4 : 3}
                                className="w-full text-xs font-medium text-gray-800 bg-transparent focus:bg-gray-50/30 p-2.5 rounded-xl border border-transparent hover:border-gray-150 focus:border-[#22C55E]/40 focus:outline-none resize-none leading-relaxed transition-all font-serif"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                  </div>

                  {/* Signature and Footer line */}
                  <div className="border-t border-gray-100 pt-8 mt-12 flex justify-between items-end">
                    <div className="text-[9px] text-gray-400 font-bold font-sans">
                      Health Portal Electronic Clinical Record System • Verified and digitally hashed
                    </div>
                    
                    {/* Doctor Signature Block */}
                    <div className="text-right space-y-1.5 font-sans">
                      <div className="font-serif italic text-gray-700 text-lg leading-none pr-2">
                        {signature}
                      </div>
                      <div className="text-[10px] text-gray-400 font-bold whitespace-pre-line leading-relaxed border-t border-gray-100 pt-1.5 pr-2 font-sans">
                        {footerText}
                      </div>
                    </div>
                  </div>

                </div>

              </div>
            </div>

          </div>

        </div>

        {/* MODAL FOOTER */}
        <div className="flex justify-between items-center px-8 py-5 border-t border-gray-100 bg-white shrink-0">
          <Button 
            onClick={handleSaveAsDraft}
            variant="outline"
            className="border-gray-200 hover:bg-gray-50 text-gray-750 font-bold px-6 py-4.5 rounded-2xl text-xs flex items-center gap-1.5"
          >
            <Save size={14} />
            Save as Draft
          </Button>

          <div className="flex items-center gap-3">
            <Button 
              onClick={handleReviewReport}
              variant="outline"
              className="border-gray-200 hover:bg-gray-50 text-gray-750 font-bold px-6 py-4.5 rounded-2xl text-xs flex items-center gap-1.5"
            >
              <Eye size={14} />
              Review Report
            </Button>
            
            <Button 
              onClick={handleSubmitReport}
              className="bg-[#22C55E] hover:bg-[#1caa4d] text-white font-bold px-8 py-4.5 rounded-2xl text-xs flex items-center gap-1.5 shadow-md shadow-green-100"
            >
              <FileCheck size={14} />
              Submit Report
            </Button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default GenerateReportModal;
