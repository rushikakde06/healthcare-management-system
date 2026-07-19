import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Sparkles, 
  FileEdit, 
  User, 
  Clipboard,
  CheckCircle,
  LayoutTemplate,
  Loader2
} from 'lucide-react';
import { 
  getTemplateById, 
  getPatients, 
  saveDraft,
  DraftReport, 
  Patient 
} from './reportsDashboardData';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const TemplateSelectionPreview: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [template, setTemplate] = useState<any>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  
  // AI Generation Loading State
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);

  const steps = [
    'Parsing clinician audio transcript & raw notes...',
    'Matching clinical entities with template sections...',
    'Synthesizing diagnostic assessment hypotheses...',
    'Structuring physical examination & recommendations...',
    'Formatting finalized medical report draft...'
  ];

  useEffect(() => {
    if (id) {
      const temp = getTemplateById(id);
      if (temp) {
        setTemplate(temp);
      } else {
        toast.error('Template not found');
        navigate('/doctor/reports/templates');
      }
    }
    setPatients(getPatients());
  }, [id, navigate]);

  const handlePreFill = () => {
    const mockDictations: Record<string, string> = {
      temp_cardio: "Patient James Carter, 45-year-old male. Sudden onset of chest tightness since yesterday, starts when walking up hill, goes away with 5 mins rest. No arm pain, no diaphoresis. Vitals are 130/85, HR is 76, lungs clear, heart sounds normal S1 and S2. ECG shows normal sinus rhythm. Suspect atypical angina, need to rule out CAD. Start stress echo next week and nitroglycerin sublingual tabs PRN. Counsel on quitting smoking.",
      temp_soap: "Patient Eleanor Vance, 29yo female, asthma follow up. Ventolin use down to once a week. Breathing fine, no nighttime waking. Symbicort 160/4.5 2 puffs BID is working. Vitals: BP 115/70, pulse 65, SpO2 99%. Chest clear, good air flow. Refill Symbicort, follow up in 6 months.",
      temp_neuro: "Marcus Aurelius, 62yo male. Tremor in right hand noticed 4 months ago. Rest tremor, goes away when reaching. Left side normal. Tone shows mild cogwheel rigidity in right wrist. Walk is slightly slow with reduced right arm swing. Strength 5/5, reflexes symmetric. Probable early Parkinson's disease. Start Rasagiline 1mg daily. Check back in 3 months."
    };

    setClinicalNotes(mockDictations[template?.id] || "Patient presents for regular checkup. No acute symptoms reported. Vitals stable. Physical exam normal. Will follow up in 12 months.");
    toast.success('Clinical notes pre-filled with realistic sample dictation!');
  };

  const startAIGeneration = () => {
    if (!selectedPatientId) {
      toast.error('Please select a patient first');
      return;
    }
    if (!clinicalNotes.trim()) {
      toast.error('Please enter clinical notes or dictation source');
      return;
    }

    setIsGenerating(true);
    setGenerationStep(0);

    // Dynamic simulated loader
    const timer = setInterval(() => {
      setGenerationStep((prev) => {
        if (prev >= steps.length - 1) {
          clearInterval(timer);
          finishAIGeneration();
          return prev;
        }
        return prev + 1;
      });
    }, 900);
  };

  const finishAIGeneration = () => {
    const selectedPatient = patients.find(p => p.id === selectedPatientId)!;
    
    // Simple mock AI generation of sections
    const generatedSections: Record<string, string> = {};
    
    if (template.id === 'temp_cardio') {
      generatedSections['Chief Complaint'] = 'Sudden onset chest tightness.';
      generatedSections['History of Present Illness'] = `The patient is a ${selectedPatient.age}-year-old ${selectedPatient.gender.toLowerCase()} who reports chest tightness starting yesterday. Symptoms occur during exertion (e.g. walking up a hill) and resolve within 5 minutes of rest. Denies radiation to left arm or neck. No associated shortness of breath or sweating.`;
      generatedSections['Past Cardiovascular History'] = 'Significant for hypertension. Social history notable for active smoking. Current medications include antihypertensives.';
      generatedSections['Physical Examination (Vitals & Cardiac)'] = 'BP 130/85 mmHg, HR 76 bpm. Lungs are clear to auscultation bilaterally. Heart rate and rhythm regular. S1 and S2 normal. No murmurs, rubs, or gallops present.';
      generatedSections['Electrocardiogram (ECG) Findings'] = 'Normal sinus rhythm. No acute ST-T segment changes or T-wave abnormalities identified.';
      generatedSections['Clinical Impression / Diagnosis'] = '1. Atypical angina pectoris - exertional component noted. Coronary Artery Disease (CAD) must be ruled out.\n2. Tobacco use disorder.';
      generatedSections['Treatment Plan & Recommendations'] = '1. Order outpatient Exercise Stress Echocardiogram for next week.\n2. Prescribe Nitroglycerin 0.4mg sublingual tablets PRN for chest tightness.\n3. Extensively counseled on smoking cessation benefits and strategies.';
    } else if (template.id === 'temp_soap') {
      generatedSections['Subjective Findings'] = `A ${selectedPatient.age}-year-old ${selectedPatient.gender.toLowerCase()} here for asthma follow-up. Reports Symbicort 160/4.5 (2 puffs BID) provides good control. Rescue inhaler (Albuterol) usage is minimal at once per week. Denies coughing fits, dyspnea, or nocturnal awakening.`;
      generatedSections['Objective Measurements (Physical Exam & Labs)'] = 'BP 115/70 mmHg, HR 65 bpm, SpO2 99% on room air. Chest is clear with good air entry bilaterally. No wheezes, crackles, or rhonchi.';
      generatedSections['Assessment (Diagnostic Hypothesis)'] = 'Asthma, persistent, currently stable and well-controlled on current ICS-LABA therapy.';
      generatedSections['Plan (Medications, Referrals, Follow-up)'] = '1. Refill Symbicort 160/4.5 mcg, 2 puffs BID.\n2. Continue Albuterol PRN as rescue inhaler.\n3. Return to clinic in 6 months for routine evaluation.';
    } else {
      // General fallback mapping
      template.sections.forEach((sec: string) => {
        generatedSections[sec] = `AI generated clinical notes summarizing: ${clinicalNotes.slice(0, 100)}... under section ${sec}.`;
      });
    }

    const newDraft: DraftReport = {
      id: `draft_${Date.now()}`,
      patientId: selectedPatient.id,
      patientName: selectedPatient.name,
      patientAge: selectedPatient.age,
      patientGender: selectedPatient.gender,
      patientMRN: selectedPatient.mrn,
      templateId: template.id,
      title: `${template.name} - ${selectedPatient.name}`,
      status: 'AI Draft',
      dateCreated: new Date().toISOString(),
      lastModified: new Date().toISOString(),
      clinicalNotes,
      sections: generatedSections
    };

    saveDraft(newDraft);
    setIsGenerating(false);
    toast.success('AI Report Draft Generated!', {
      description: 'Review the generated sections side-by-side.',
    });
    navigate(`/doctor/reports/review/${newDraft.id}`);
  };

  const handleManualStart = () => {
    if (!selectedPatientId) {
      toast.error('Please select a patient first');
      return;
    }

    const selectedPatient = patients.find(p => p.id === selectedPatientId)!;
    const emptySections: Record<string, string> = {};
    template.sections.forEach((sec: string) => {
      emptySections[sec] = '';
    });

    const newDraft: DraftReport = {
      id: `draft_${Date.now()}`,
      patientId: selectedPatient.id,
      patientName: selectedPatient.name,
      patientAge: selectedPatient.age,
      patientGender: selectedPatient.gender,
      patientMRN: selectedPatient.mrn,
      templateId: template.id,
      title: `${template.name} - ${selectedPatient.name}`,
      status: 'Draft',
      dateCreated: new Date().toISOString(),
      lastModified: new Date().toISOString(),
      clinicalNotes: clinicalNotes || 'Started as manual draft.',
      sections: emptySections
    };

    saveDraft(newDraft);
    toast.success('Manual Report Draft Created');
    navigate(`/doctor/reports/review/${newDraft.id}`);
  };

  if (!template) return null;

  return (
    <div className="space-y-8 max-w-5xl mx-auto animate-in fade-in duration-500 pb-12">
      {/* Loading Overlay */}
      {isGenerating && (
        <div className="fixed inset-0 z-50 bg-gray-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-white px-4">
          <div className="bg-[#121826] p-8 md:p-12 rounded-[32px] border border-gray-800 shadow-2xl max-w-md w-full text-center space-y-6 animate-in zoom-in-95 duration-350">
            <div className="relative w-16 h-16 mx-auto">
              <Loader2 className="w-16 h-16 text-[#22C55E] animate-spin absolute" />
              <Sparkles className="w-8 h-8 text-purple-400 absolute top-4 left-4 animate-pulse" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-black tracking-tight">AI Report Writer Active</h3>
              <p className="text-xs text-purple-300 font-bold uppercase tracking-wider flex items-center justify-center gap-1">
                <Sparkles size={12} className="fill-purple-400/20" /> Synthesizing Clinical Draft
              </p>
            </div>
            {/* Step Indicators */}
            <div className="space-y-2 text-left bg-black/30 p-4 rounded-2xl border border-gray-800/50">
              {steps.map((step, idx) => {
                const isActive = idx === generationStep;
                const isCompleted = idx < generationStep;
                return (
                  <div key={idx} className="flex items-start gap-2.5 py-1">
                    <div className="mt-0.5">
                      {isCompleted ? (
                        <CheckCircle size={12} className="text-emerald-500 fill-emerald-500/20" />
                      ) : isActive ? (
                        <Loader2 size={12} className="text-[#22C55E] animate-spin" />
                      ) : (
                        <div className="w-3 h-3 rounded-full border border-gray-700" />
                      )}
                    </div>
                    <span className={`text-[11px] font-semibold transition-all ${
                      isCompleted ? 'text-gray-550 line-through' : isActive ? 'text-white font-bold' : 'text-gray-500'
                    }`}>
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Back Button */}
      <button 
        onClick={() => navigate('/doctor/reports/templates')} 
        className="flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-widest"
      >
        <ArrowLeft size={14} />
        Back to Templates
      </button>

      {/* Header */}
      <div>
        <h2 className="text-4xl font-black text-gray-900 tracking-tight leading-tight">
          Template Preview & <span className="text-[#22C55E]">Setup</span>
        </h2>
        <p className="text-gray-400 font-semibold mt-1">
          Link a patient and write or dictate clinical notes to generate a structured medical report.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Form & Notes */}
        <div className="lg:col-span-2 space-y-6 bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm">
          <h3 className="font-black text-gray-800 text-lg border-b border-gray-50 pb-3">Report Parameters</h3>

          {/* Patient Selection */}
          <div className="space-y-2">
            <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1">
              <User size={14} className="text-gray-400" />
              Link Patient *
            </label>
            <select
              required
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-transparent hover:bg-gray-100/50 focus:bg-white focus:border-[#22C55E]/50 rounded-xl focus:outline-none transition-all font-semibold text-sm cursor-pointer"
            >
              <option value="">-- Choose Patient --</option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.gender}, {p.age}y, MRN: {p.mrn})
                </option>
              ))}
            </select>
          </div>

          {/* Dictation / Notes input */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1">
                <Clipboard size={14} className="text-gray-400" />
                Raw Dictation / Consultation Notes
              </label>
              <button
                type="button"
                onClick={handlePreFill}
                className="text-[10px] text-[#22C55E] hover:text-[#1eb053] font-black uppercase tracking-wider"
              >
                Pre-fill Demo Data
              </button>
            </div>
            <textarea
              rows={8}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Paste patient consult notes, raw audio-to-text dictation, or summary points here..."
              className="w-full px-4 py-3 bg-gray-50 border border-transparent hover:bg-gray-100/50 focus:bg-white focus:border-[#22C55E]/50 rounded-xl focus:outline-none transition-all font-medium text-xs resize-none leading-relaxed"
            />
            <p className="text-[10px] text-gray-400 font-semibold leading-relaxed">
              Tip: Providing detailed consult notes helps the AI write more specific and accurate assessments.
            </p>
          </div>
        </div>

        {/* Right Column: Template Preview & Action Panel */}
        <div className="space-y-6">
          
          {/* Template Details Card */}
          <div className="bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm space-y-5">
            <div className="border-b border-gray-50 pb-3">
              <span className="text-[10px] text-[#22C55E] font-black uppercase tracking-wider">Active Template</span>
              <h3 className="font-black text-gray-800 text-lg leading-snug mt-1">{template.name}</h3>
              <Badge className="bg-emerald-50 hover:bg-emerald-50 text-emerald-700 border-none font-bold uppercase text-[9px] tracking-wider mt-1.5">
                {template.specialty}
              </Badge>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-black text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <LayoutTemplate size={12} />
                Expected Structure
              </h4>
              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                {template.sections.map((section: string, idx: number) => (
                  <div key={idx} className="flex items-center gap-2 text-xs font-bold text-gray-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                    {section}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="bg-white p-6 rounded-[28px] border border-gray-100 shadow-sm space-y-3">
            <Button
              onClick={startAIGeneration}
              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold rounded-xl py-6 flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all text-xs"
            >
              <Sparkles size={16} fill="white" />
              Generate AI Report Draft
            </Button>
            <Button
              onClick={handleManualStart}
              variant="outline"
              className="w-full border-gray-200 hover:bg-blue-50/30 text-gray-700 hover:text-blue-700 font-bold rounded-xl py-6 flex items-center justify-center gap-2 text-xs"
            >
              <FileEdit size={16} className="text-blue-600" />
              Start Manual Draft
            </Button>
          </div>

        </div>
      </div>
    </div>
  );
};

export default TemplateSelectionPreview;
