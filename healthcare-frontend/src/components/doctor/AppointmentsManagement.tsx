import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Video,
  User,
  Activity,
  CalendarDays,
  Loader2,
  MapPin,
  Pill,
  ClipboardPlus,
  FileText,
  Heart,
  Sparkles,
  Baby,
  Brain,
  Trash2,
  Mic,
  MicOff,
  Play,
  Square,
  Save,
  Plus,
  PhoneOff,
  X
} from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Declare Web Speech API types for audio scribe
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: (event: any) => void;
  onerror: (event: any) => void;
  onend: () => void;
}
import { useAuth } from '@/contexts/AuthContext';
import DemoMeetingRoom from './DemoMeetingRoom';
import { useAppointmentRefresh } from '@/contexts/AppointmentRefreshContext';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';
import prescriptionApi from '@/api/prescriptionApi';
import { getPatients, saveDraft, DraftReport } from '@/pages/doctor/reports/reportsDashboardData';
import { parseFrequencyToCheckboxes, deriveTimeOfDay, deriveFoodTiming } from '@/lib/utils';

/* ---------------- Types ---------------- */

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

type ActionName = 'approve' | 'reject';

const CONFIRMED_STATUSES = new Set(['confirmed', 'approved', 'scheduled']);

interface TemplatePreset {
  id: string;
  name: string;
  description: string;
  theme: 'green' | 'blue' | 'rose' | 'indigo' | 'teal' | 'purple';
  sections: Record<string, string>;
}

const TEMPLATE_PRESETS: Record<string, TemplatePreset> = {
  general: {
    id: 'general',
    name: 'General Consultation Report',
    description: 'Comprehensive report for general medical consultations and symptoms.',
    theme: 'green',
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

const getTemplateIcon = (id: string) => {
  switch (id) {
    case 'general': return FileText;
    case 'cardiology': return Heart;
    case 'dermatology': return Sparkles;
    case 'followup': return Clock;
    case 'pediatric': return Baby;
    case 'neurology': return Brain;
    default: return FileText;
  }
};

const getTemplateBgColor = (theme: string) => {
  switch (theme) {
    case 'green': return 'bg-green-50/80';
    case 'blue': return 'bg-blue-50/80';
    case 'rose': return 'bg-rose-50/80';
    case 'indigo': return 'bg-indigo-50/80';
    case 'teal': return 'bg-teal-50/80';
    case 'purple': return 'bg-purple-50/80';
    default: return 'bg-gray-50/80';
  }
};

const getTemplateTextColor = (theme: string) => {
  switch (theme) {
    case 'green': return 'text-[#22C55E]';
    case 'blue': return 'text-blue-600';
    case 'rose': return 'text-rose-500';
    case 'indigo': return 'text-indigo-600';
    case 'teal': return 'text-teal-500';
    case 'purple': return 'text-purple-650';
    default: return 'text-gray-500';
  }
};

const AppointmentsManagement: React.FC = () => {
  const { user } = useAuth();
  const doctorDisplayName = user?.name || 'Doctor';
  const { refreshCount } = useAppointmentRefresh();
  const { toast } = useToast();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<Record<string | number, ActionName | null>>({});
  const [activeTab, setActiveTab] = useState('Pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [dropdownOpenAppointmentId, setDropdownOpenAppointmentId] = useState<string | number | null>(null);
  const [deletingId, setDeletingId] = useState<string | number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | number | null>(null);
  const navigate = useNavigate();

  // Offline Consultation States
  const [patients, setPatients] = useState<any[]>([]);
  const [showOfflineDialog, setShowOfflineDialog] = useState(false);
  const [selectedPatientIdForOffline, setSelectedPatientIdForOffline] = useState<string>('');
  const [selectedLanguageForOffline, setSelectedLanguageForOffline] = useState<string>('mr');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingStep, setRecordingStep] = useState<'idle' | 'recording' | 'stopped'>('idle');
  const [transcript, setTranscript] = useState<Array<{ sender: 'Doctor' | 'Patient'; text: string; time: string }>>([]);
  const [savedConsultations, setSavedConsultations] = useState<any[]>(() => {
    try {
      const local = localStorage.getItem('offline_consultations');
      return local ? JSON.parse(local) : [];
    } catch {
      return [];
    }
  });
  const [selectedOfflineView, setSelectedOfflineView] = useState<any | null>(null);
  const [activeScribeAppointmentId, setActiveScribeAppointmentId] = useState<string | number | null>(null);

  // Prescription Form States
  const [prescriptionDiagnosis, setPrescriptionDiagnosis] = useState('');
  const [prescriptionInvestigations, setPrescriptionInvestigations] = useState('');
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [prescriptionMedicines, setPrescriptionMedicines] = useState<Array<{ 
    name: string; 
    dose: string; 
    frequency: string; 
    duration: string;
    route?: string;
    instructions?: string;
    frequency_checkboxes?: any;
  }>>([]);
  const [isSavingPrescription, setIsSavingPrescription] = useState(false);
  const [prescriptionFollowUpDate, setPrescriptionFollowUpDate] = useState('');
  const [prescriptionRefNutritionist, setPrescriptionRefNutritionist] = useState(false);
  const [prescriptionRefPhysiotherapist, setPrescriptionRefPhysiotherapist] = useState(false);
  const [prescriptionRefOther, setPrescriptionRefOther] = useState('');

  // Real Recording States & Refs
  const [isUploading, setIsUploading] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [summary, setSummary] = useState('');
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Notes Dictation & Discard Fix States
  const [isDictating, setIsDictating] = useState(false);
  const [isDictationTranscribing, setIsDictationTranscribing] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [wasConsultationCreatedLocally, setWasConsultationCreatedLocally] = useState(false);
  const [isInitializingScribe, setIsInitializingScribe] = useState(false);

  // Inline Video Call State
  const [activeCall, setActiveCall] = useState<{ url: string; patientName: string; appointmentId: string | number } | null>(null);
  const [isEndingCall, setIsEndingCall] = useState(false);
  
  const dictationMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const dictationAudioChunksRef = useRef<Blob[]>([]);

  // Recording Timer
  useEffect(() => {
    if (isRecording) {
      timerRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  const startRecording = async () => {
    setLiveTranscript('');
    setTranscript([]);
    setSummary('');
    audioChunksRef.current = [];

    // 1. Initialize MediaRecorder
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await handleAudioUpload(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
    } catch (err) {
      console.error('Mic permission or recorder initialization failed:', err);
      toast({
        title: 'Microphone Error',
        description: 'Could not access microphone. Please check permissions.',
        variant: 'destructive'
      });
      setIsRecording(false);
      setRecordingStep('idle');
      return;
    }

  };

  const cleanupWebApis = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop(); } catch (e) {}
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (e) {}
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    // Also clean up dictation if running
    if (dictationMediaRecorderRef.current && dictationMediaRecorderRef.current.state !== 'inactive') {
      try {
        dictationMediaRecorderRef.current.onstop = null;
        dictationMediaRecorderRef.current.stop();
      } catch (e) {}
    }
    if (dictationMediaRecorderRef.current && dictationMediaRecorderRef.current.stream) {
      dictationMediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const startDictation = async () => {
    dictationAudioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      dictationMediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          dictationAudioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(dictationAudioChunksRef.current, { type: 'audio/webm' });
        await handleDictationUpload(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsDictating(true);
    } catch (err) {
      console.error('Failed to start dictation:', err);
      toast({
        title: 'Microphone Error',
        description: 'Could not access microphone for dictation. Please check permissions.',
        variant: 'destructive'
      });
      setIsDictating(false);
    }
  };

  const stopDictation = () => {
    if (dictationMediaRecorderRef.current && dictationMediaRecorderRef.current.state !== 'inactive') {
      try {
        dictationMediaRecorderRef.current.stop();
      } catch (e) {
        console.error('Error stopping dictation recorder:', e);
      }
    }
    setIsDictating(false);
  };

  const handleToggleDictation = () => {
    if (isDictating) {
      stopDictation();
    } else {
      startDictation();
    }
  };

  const handleDictationUpload = async (audioBlob: Blob) => {
    setIsDictationTranscribing(true);
    const formData = new FormData();
    formData.append("audio", audioBlob, "notes_dictation.webm");

    try {
      const response = await apiClient.post('/transcribe/quick-audio', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        }
      });

      if (response.data && response.data.success) {
        const newText = response.data.text || '';
        if (newText.trim()) {
          setPrescriptionNotes(prev => prev ? `${prev.trim()} ${newText.trim()}` : newText.trim());
          toast({
            title: 'Dictation Transcribed',
            description: 'Notes successfully appended.'
          });
        } else {
          toast({
            title: 'No speech detected',
            description: 'Could not capture any clear speech. Please try speaking again.'
          });
        }
      } else {
        throw new Error(response.data?.message || 'Failed to transcribe audio.');
      }
    } catch (error: any) {
      console.error('Dictation upload error:', error);
      const errMsg = error?.response?.data?.detail || error?.response?.data?.message || 'Failed to transcribe notes.';
      toast({
        title: 'Transcription Failed',
        description: errMsg,
        variant: 'destructive'
      });
    } finally {
      setIsDictationTranscribing(false);
    }
  };

  const handleStartRecording = async () => {
    if (!selectedPatientIdForOffline) {
      toast({
        title: "Validation Error",
        description: "Please select a patient first.",
        variant: "destructive"
      });
      return;
    }

    setIsInitializingScribe(true);
    try {
      let consultId = activeScribeAppointmentId;
      if (!consultId) {
        const docId = user?.id || (user as any)?.user_id || (user as any)?.userId || (user as any)?._id;
        const localISO = new Date().toISOString();
        const payload = {
          doctor_id: Number(docId),
          patient_id: Number(selectedPatientIdForOffline),
          scheduled_at: localISO,
          notes: 'Offline physical consultation recording initiated via AI Scribe.',
          consultation_type: 'in_person',
          status: 'completed'
        };
        const consultRes = await apiClient.post('/consultations/', payload);
        consultId = consultRes.data?.consultation_id || consultRes.data?.id;
        if (consultId) {
          setActiveScribeAppointmentId(consultId);
          setWasConsultationCreatedLocally(true);
        }
      }
      
      // Start recording
      setIsRecording(true);
      setRecordingSeconds(0);
      setRecordingStep('recording');
      await startRecording();
    } catch (err: any) {
      console.error('Failed to initialize offline consultation:', err);
      toast({
        title: 'Initialization Failed',
        description: err?.response?.data?.message || err?.message || 'Failed to initialize consultation session.',
        variant: 'destructive'
      });
    } finally {
      setIsInitializingScribe(false);
    }
  };

  const handleToggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
      setRecordingStep('stopped');
      cleanupWebApis();
    } else {
      setIsRecording(true);
      setRecordingSeconds(0);
      setRecordingStep('recording');
      startRecording();
    }
  };

  const handleRetakeRecording = async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {}
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.stream) {
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
    audioChunksRef.current = [];
    setRecordingSeconds(0);
    toast({
      title: 'Retaking Recording',
      description: 'Previous recording discarded. Starting a new session...'
    });
    await startRecording();
  };

  const handleAudioUpload = async (audioBlob: Blob) => {
    if (!activeScribeAppointmentId) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('audio', audioBlob, 'meeting_audio.wav');
    formData.append('language', selectedLanguageForOffline || 'mr');

    try {
      const response = await apiClient.post(`/voice-meeting/${activeScribeAppointmentId}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        }
      });

      if (response.data && response.data.success) {
        const mappedConversation = (response.data.conversation || []).map((turn: any) => ({
          sender: turn.speaker.toUpperCase() === 'DOCTOR' ? 'Doctor' : 'Patient',
          text: turn.text,
          time: new Date().toLocaleTimeString()
        }));
        setTranscript(mappedConversation);
        setSummary(response.data.summary || '');
        toast({
          title: 'Analysis Complete',
          description: 'Audio processed successfully. Generating AI Prescription...'
        });

        // Generate AI Prescription and populate fields
        try {
          const aiResponse = await apiClient.post(`/prescriptions/generate-ai/${activeScribeAppointmentId}`, {});
          if (aiResponse.data && aiResponse.data.success) {
            const data = aiResponse.data.prescription || aiResponse.data;
            setPrescriptionDiagnosis(data.diagnosis || '');
            setPrescriptionNotes(data.notes || '');
            
            // Populate new fields from AI response
            setPrescriptionInvestigations(
              Array.isArray(data.investigations) 
                ? data.investigations.join(', ') 
                : data.investigations || ''
            );
            setPrescriptionFollowUpDate(data.follow_up_date || '');
            setPrescriptionRefNutritionist(!!data.reference_nutritionist);
            setPrescriptionRefPhysiotherapist(!!data.reference_physiotherapist);
            setPrescriptionRefOther(data.reference_other || '');

            if (data.medicines && Array.isArray(data.medicines)) {
              const parsedMeds = data.medicines.map((m: any) => {
                const cb = parseFrequencyToCheckboxes(m);
                return {
                  name: m.name || '',
                  dose: m.dose || '',
                  frequency: m.frequency || '',
                  duration: m.duration || '',
                  route: m.route || '',
                  instructions: m.instructions || '',
                  frequency_checkboxes: cb
                };
              });
              setPrescriptionMedicines(parsedMeds);

              const createdId = data.prescription_id || data.id;
              if (createdId) {
                prescriptionApi.update(createdId, {
                  diagnosis: data.diagnosis || '',
                  medicines: parsedMeds,
                  notes: data.notes || '',
                  investigations: Array.isArray(data.investigations) ? data.investigations : (data.investigations ? [data.investigations] : []),
                  reference_nutritionist: !!data.reference_nutritionist,
                  reference_physiotherapist: !!data.reference_physiotherapist,
                  reference_other: data.reference_other || null,
                  follow_up_date: data.follow_up_date || null
                }).catch(e => console.error('Silent Scribe AI checkboxes update failed:', e));
              }
            }
            toast({
              title: 'AI Prescription Ready',
              description: 'Automatic medicines have been generated based on the transcript.'
            });
          }
        } catch (aiError) {
          console.error('Failed to generate AI prescription:', aiError);
          toast({
            title: 'Prescription Error',
            description: 'Transcript was saved, but failed to automatically generate prescription.',
            variant: 'destructive'
          });
        }
      } else {
        throw new Error('API returned unsuccessful response');
      }
    } catch (error: any) {
      console.error('Audio upload error:', error);
      const errMsg = error?.response?.data?.detail || error?.response?.data?.message || 'Failed to process audio meeting transcript.';
      toast({
        title: 'Upload Failed',
        description: errMsg,
        variant: 'destructive'
      });
      setRecordingStep('idle');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveOfflineConsultation = async () => {
    if (!selectedPatientIdForOffline) {
      toast({
        title: "Validation Error",
        description: "Please select a patient first.",
        variant: "destructive"
      });
      return;
    }

    // Validate prescription if diagnosis or medicines are entered
    const hasPrescriptionData = prescriptionDiagnosis.trim() || prescriptionInvestigations.trim() || prescriptionMedicines.length > 0 || prescriptionNotes.trim();
    if (hasPrescriptionData) {
      if (!prescriptionDiagnosis.trim()) {
        toast({
          title: "Validation Error",
          description: "Please enter a diagnosis when providing prescription details.",
          variant: "destructive"
        });
        return;
      }
      for (const med of prescriptionMedicines) {
        if (!med.name.trim()) {
          toast({
            title: "Validation Error",
            description: "Please enter a name for all medicines.",
            variant: "destructive"
          });
          return;
        }
      }
    }

    setIsSavingPrescription(true);
    let consultId = activeScribeAppointmentId;

    try {
      // If we don't have a consultation ID (e.g. general offline consultation), we create one first.
      if (!consultId) {
        const docId = user?.id || (user as any)?.user_id || (user as any)?.userId || (user as any)?._id;
        const localISO = new Date().toISOString();
        const payload = {
          doctor_id: Number(docId),
          patient_id: Number(selectedPatientIdForOffline),
          scheduled_at: localISO,
          notes: summary || 'Offline physical consultation recorded via AI Scribe.',
          consultation_type: 'in_person',
          status: 'completed'
        };
        const consultRes = await apiClient.post('/consultations/', payload);
        consultId = consultRes.data?.consultation_id || consultRes.data?.id;
      }

      // If we have a consultation ID (or just created one), and we have prescription info:
      if (consultId && hasPrescriptionData) {
        const prescriptionPayload = {
          consultation_id: Number(consultId),
          diagnosis: prescriptionDiagnosis.trim(),
          medicines: prescriptionMedicines.map(m => ({
            name: m.name.trim(),
            dose: m.dose.trim(),
            frequency: m.frequency.trim(),
            duration: m.duration.trim(),
            route: m.route?.trim() || 'Oral',
            instructions: m.instructions?.trim() || '',
            frequency_checkboxes: parseFrequencyToCheckboxes(m)
          })),
          notes: prescriptionNotes.trim(),
          investigations: prescriptionInvestigations.trim() ? [prescriptionInvestigations.trim()] : [],
          reference_nutritionist: prescriptionRefNutritionist,
          reference_physiotherapist: prescriptionRefPhysiotherapist,
          reference_other: prescriptionRefOther.trim() || null,
          follow_up_date: prescriptionFollowUpDate.trim() || null
        };
        await prescriptionApi.create(prescriptionPayload);
        toast({
          title: "Prescription Saved",
          description: "Prescription details saved successfully."
        });
      }

      // If we saved it for an active appointment in the doctor's schedule, update its status in the list
      if (activeScribeAppointmentId) {

        updateAppointment(activeScribeAppointmentId, { status: 'completed' });
      }

    } catch (err: any) {
      console.error('Failed to save prescription/consultation on backend:', err);
      toast({
        title: "Backend Save Failed",
        description: err?.response?.data?.message || err?.message || "Failed to complete the consultation on the server.",
        variant: "destructive"
      });
      setIsSavingPrescription(false);
      return; // Stop and let the user try again.
    }

    setIsSavingPrescription(false);

    // Save locally
    const patientObj = patients.find(p => String(p.patient_id || p.id) === String(selectedPatientIdForOffline));
    const patientName = patientObj
      ? `${patientObj.first_name || ''} ${patientObj.last_name || ''}`.trim() || patientObj.name
      : 'Walk-in Patient';

    const newConsultation = {
      id: consultId || `offline_${Date.now()}`,
      patientName: patientName || 'Walk-in Patient',
      patientId: `P-${selectedPatientIdForOffline}`,
      date: new Date().toISOString(),
      duration: recordingSeconds,
      transcript: transcript,
      notes: summary || 'Offline physical consultation recorded via AI Scribe.',
      prescription: {
        diagnosis: prescriptionDiagnosis.trim(),
        investigations: prescriptionInvestigations.trim(),
        medicines: prescriptionMedicines,
        notes: prescriptionNotes.trim()
      }
    };

    const updated = [newConsultation, ...savedConsultations];
    setSavedConsultations(updated);
    localStorage.setItem('offline_consultations', JSON.stringify(updated));

    toast({
      title: 'Consultation Saved',
      description: `Offline consultation for ${patientName} has been successfully recorded.`,
    });

    // Reset states
    setRecordingStep('idle');
    setIsRecording(false);
    setRecordingSeconds(0);
    setTranscript([]);
    setSummary('');
    setLiveTranscript('');
    setSelectedPatientIdForOffline('');
    setSelectedLanguageForOffline('mr');
    setPrescriptionDiagnosis('');
    setPrescriptionInvestigations('');
    setPrescriptionMedicines([]);
    setPrescriptionNotes('');
    setShowOfflineDialog(false);
    setActiveScribeAppointmentId(null);
    setWasConsultationCreatedLocally(false);
  };

  const handleCancelOfflineConsultation = async () => {
    cleanupWebApis();
    
    if (activeScribeAppointmentId) {
      setIsDiscarding(true);
      try {
        if (wasConsultationCreatedLocally) {
          // If we created the walk-in consultation at the start of this session, delete it entirely
          await apiClient.delete(`/consultations/${activeScribeAppointmentId}`);
          toast({
            title: "Consultation Canceled",
            description: "The walk-in consultation has been removed."
          });
        } else {
          // Otherwise, delete only the draft prescription
          await apiClient.delete(`/prescriptions/draft/${activeScribeAppointmentId}`);
          toast({
            title: "Draft Discarded",
            description: "The draft prescription has been deleted successfully."
          });
        }
      } catch (err: any) {
        console.error("Failed to discard draft/consultation:", err);
      } finally {
        setIsDiscarding(false);
      }
    }

    setIsRecording(false);
    setRecordingStep('idle');
    setRecordingSeconds(0);
    setTranscript([]);
    setSummary('');
    setLiveTranscript('');
    setSelectedPatientIdForOffline('');
    setSelectedLanguageForOffline('mr');
    setPrescriptionDiagnosis('');
    setPrescriptionInvestigations('');
    setPrescriptionMedicines([]);
    setPrescriptionNotes('');
    setShowOfflineDialog(false);
    setActiveScribeAppointmentId(null);
    setWasConsultationCreatedLocally(false);
  };

  useEffect(() => {
    const handleOutsideClick = () => {
      setDropdownOpenAppointmentId(null);
    };
    if (dropdownOpenAppointmentId !== null) {
      document.addEventListener('click', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [dropdownOpenAppointmentId]);

  /* ---------------- Helpers ---------------- */

  const parseDateSafe = useCallback((dateStr: any) => {
    if (!dateStr) return new Date(0);
    const str = String(dateStr).replace(/\s+IST$/i, '').trim();
    const date = new Date(str);
    if (!Number.isNaN(date.getTime())) return date;
    try {
      return parseISO(str);
    } catch {
      return new Date(0);
    }
  }, []);

  const isSameDaySafe = useCallback((date1: Date, date2: Date) => {
    return date1.getFullYear() === date2.getFullYear()
      && date1.getMonth() === date2.getMonth()
      && date1.getDate() === date2.getDate();
  }, []);

  const normalizeStatus = useCallback((status?: string) => {
    const statusLower = (status || 'pending').toLowerCase();
    return statusLower === 'approved' || statusLower === 'scheduled' ? 'confirmed' : statusLower;
  }, []);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token') || localStorage.getItem('access_token');
    return token ? { Authorization: `Bearer ${token}` } : undefined;
  };

  const getAppointmentId = useCallback((consultation: any) => (
    consultation.id
    ?? consultation.consultation_id
    ?? consultation.appointment_id
  ), []);

  const extractList = useCallback((res: any) => {
    const data = res?.data;
    return Array.isArray(data)
      ? data
      : Array.isArray(data?.consultations)
        ? data.consultations
        : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.pending_requests)
            ? data.pending_requests
            : Array.isArray(data?.approved_requests)
              ? data.approved_requests
              : Array.isArray(data?.rejected_requests)
                ? data.rejected_requests
                : [];
  }, []);

  const getPatientName = useCallback((consultation: any, patient: any) => {
    const patientFullName = `${patient?.first_name || ''} ${patient?.last_name || ''}`.trim();
    return consultation.patient_name
      || consultation.patient?.name
      || consultation.patient?.patient_name
      || patient?.name
      || patient?.patient_name
      || patient?.patientName
      || patientFullName
      || `Patient #${consultation.patient_id}`;
  }, []);

  const getVisitTypeLabel = useCallback((type?: string) => {
    const normalized = (type || '').toLowerCase().trim();
    if (normalized.includes('offline') || normalized.includes('in-person') || normalized.includes('physical') || normalized === 'inperson' || normalized.includes('in_person')) {
      return 'In Person';
    }
    return 'On Video Call';
  }, []);

  const toAppointment = useCallback((
    consultation: any,
    patientMap: Record<number, any>,
    patientByNameMap?: Record<string, any>,
    fallbackStatus?: string
  ): Appointment | null => {
    const id = getAppointmentId(consultation);
    if (!id) return null;

    let patientId = Number(consultation.patient_id ?? consultation.patient?.id ?? 0);
    let patient = patientMap[patientId];
    if (!patient && consultation.patient_name && patientByNameMap) {
      patient = patientByNameMap[consultation.patient_name.trim().toLowerCase()];
      if (patient) {
        patientId = Number(patient.patient_id || patient.id || 0);
      }
    }

    const externalPatientId = patient?.abha_number
      || patient?.uhid
      || patient?.id
      || consultation.patient_id
      || consultation.patient?.id
      || id;

    const resolvedDoctorId = user?.id || (user as any)?.user_id || (user as any)?.userId || (user as any)?._id;
    return {
      id,
      patient_id: patientId,
      doctor_id: Number(consultation.doctor_id || resolvedDoctorId || 0),
      status: normalizeStatus(consultation.status || fallbackStatus),
      notes: consultation.notes || consultation.reason || 'No notes provided',
      scheduled_at: consultation.scheduled_at || consultation.appointment_time || consultation.date || '',
      jitsi_room_id: consultation.jitsi_url || consultation.jitsi_room_id || consultation.jitsi_room || null,
      created_at: consultation.created_at || '',
      updated_at: consultation.updated_at || null,
      patientName: getPatientName(consultation, patient),
      patientId: `P-${externalPatientId}`,
      type: getVisitTypeLabel(consultation.consultation_type || consultation.visit_type || consultation.type || consultation.notes),
      reason: consultation.notes || consultation.reason || 'Telehealth Consultation'
    };
  }, [getAppointmentId, getPatientName, normalizeStatus, user, getVisitTypeLabel]);

  const mergeAppointments = useCallback((
    lists: Array<{ items: any[]; fallbackStatus?: string }>,
    patientMap: Record<number, any>,
    patientByNameMap?: Record<string, any>
  ) => {
    const merged = new Map<string | number, Appointment>();

    lists.forEach(({ items, fallbackStatus }) => {
      items.forEach((consultation) => {
        const appointment = toAppointment(consultation, patientMap, patientByNameMap, fallbackStatus);
        if (!appointment) return;

        merged.set(appointment.id, {
          ...merged.get(appointment.id),
          ...appointment
        });
      });
    });

    return Array.from(merged.values()).sort((a, b) => {
      const timeA = parseDateSafe(a.created_at || a.scheduled_at).getTime();
      const timeB = parseDateSafe(b.created_at || b.scheduled_at).getTime();
      if (timeB !== timeA) return timeB - timeA;
      return Number(b.id) - Number(a.id);
    });
  }, [parseDateSafe, toAppointment]);

  const updateAppointment = (id: string | number, changes: Partial<Appointment>) => {
    setAppointments(prev => prev.map(appointment => (
      appointment.id === id ? { ...appointment, ...changes } : appointment
    )));

    setSelectedAppointment(prev => (
      prev?.id === id ? { ...prev, ...changes } : prev
    ));
  };

  const openMeeting = (appointment: Appointment) => {
    setActiveCall({
      url: '',
      patientName: appointment.patientName,
      appointmentId: appointment.id
    });
  };

  /**
   * The meeting room finalizes the consultation itself (transcript -> AI summary
   * -> prescription -> completed), so this only reconciles local state.
   */
  const handleMeetingComplete = useCallback((result: { status?: string } | null) => {
    if (!activeCall) return;

    if (result) {
      updateAppointment(activeCall.appointmentId, { status: 'completed' });
      void fetchAppointments();
      toast({
        title: 'Consultation Completed',
        description: 'Transcript, AI summary and prescription draft are ready for review.',
      });
    } else {
      toast({
        title: 'AI Processing Failed',
        description: 'The consultation could not be finalized. Please try again.',
        variant: 'destructive',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCall]);

  const endCall = useCallback(() => {
    setActiveCall(null);
    setIsEndingCall(false);
  }, []);

  /* ---------------- API Fetch & Mapping ---------------- */

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      // Parallel fetches for all needed endpoints, including patients to map patient names
      const [allRes, pendingRes, approvedRes, rejectedRes, completedRes, patientsRes] = await Promise.all([
        apiClient.get('/consultations/', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/consultations/pending/requests', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/consultations/approved/requests', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/consultations/rejected/requests', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/consultations/completed', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/patients/all', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
      ]);

      const allList = extractList(allRes);
      const pendingList = extractList(pendingRes);
      const approvedList = extractList(approvedRes);
      const rejectedList = extractList(rejectedRes);
      const completedList = extractList(completedRes);

      // Build patient map
      const patientMap: Record<number, any> = {};
      const patientByNameMap: Record<string, any> = {};
      const patientsData = patientsRes?.data;
      const patientsList = Array.isArray(patientsData)
        ? patientsData
        : Array.isArray(patientsData?.patients)
          ? patientsData.patients
          : Array.isArray(patientsData?.data)
            ? patientsData.data
            : [];

      let finalPatientsList = patientsList;
      if (finalPatientsList.length === 0) {
        finalPatientsList = [
          { id: 101, patient_id: 101, first_name: 'Amit', last_name: 'Sharma', age: 34, gender: 'Male', name: 'Amit Sharma' },
          { id: 102, patient_id: 102, first_name: 'Priya', last_name: 'Patel', age: 29, gender: 'Female', name: 'Priya Patel' },
          { id: 103, patient_id: 103, first_name: 'Rohan', last_name: 'Mehta', age: 45, gender: 'Male', name: 'Rohan Mehta' },
          { id: 104, patient_id: 104, first_name: 'Anjali', last_name: 'Desai', age: 38, gender: 'Female', name: 'Anjali Desai' },
        ];
      }
      setPatients(finalPatientsList);

      finalPatientsList.forEach((p: any) => {
        const pId = Number(p.patient_id || p.id || p._id);
        if (pId) {
          patientMap[pId] = p;
        }
        const pName = (p.name || `${p.first_name || ''} ${p.last_name || ''}`).trim().toLowerCase();
        if (pName) {
          patientByNameMap[pName] = p;
        }
      });

      // Merge lists, deduplicate by appointment id
      const mergedMap = new Map<string | number, any>();
      const addToMap = (list: any[]) => {
        list.forEach((c) => {
          const id = getAppointmentId(c);
          if (id) {
            const existing = mergedMap.get(id) || {};
            mergedMap.set(id, { ...existing, ...c });
          }
        });
      };
      addToMap(allList);
      addToMap(pendingList);
      addToMap(approvedList);
      addToMap(rejectedList);
      addToMap(completedList);

      const merged = Array.from(mergedMap.values()).map((c) => toAppointment(c, patientMap, patientByNameMap));
      // Filter out any null results from toAppointment
      const finalList = merged.filter(Boolean) as any[];

      // Sort descending by created_at (latest created at the top)
      finalList.sort((a, b) => {
        const timeA = parseDateSafe(a.created_at || a.scheduled_at).getTime();
        const timeB = parseDateSafe(b.created_at || b.scheduled_at).getTime();
        if (timeB !== timeA) return timeB - timeA;
        return Number(b.id) - Number(a.id);
      });

      setAppointments(finalList);
    } catch (error) {
      console.error('Failed to load appointments:', error);
      toast({
        title: 'Load Error',
        description: 'Could not retrieve appointments. Please try again.',
        variant: 'destructive',
      });
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [toast, parseDateSafe, getAppointmentId, toAppointment, extractList]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments, refreshCount]);

  const handleSelectTemplate = (templateKey: string, appointment: Appointment) => {
    const patients = getPatients();
    const actualId = appointment.patientId.replace(/^P-/, '');
    const patient = patients.find(p => String(p.id) === String(actualId) || p.name === appointment.patientName);

    const patientName = patient?.name || appointment.patientName || 'Unknown Patient';
    const patientId = patient?.id || actualId || `pat_${Date.now()}`;
    const patientAge = patient?.age || 45;
    const patientGender = patient?.gender || 'Male';
    const patientMRN = patient?.mrn || `MRN-${Math.floor(10000 + Math.random() * 90000)}-A`;

    const selectedTemplate = TEMPLATE_PRESETS[templateKey];
    if (!selectedTemplate) return;

    const newDraft: DraftReport = {
      id: `draft_${Date.now()}`,
      patientId: String(patientId),
      patientName,
      patientAge,
      patientGender,
      patientMRN,
      templateId: templateKey,
      title: `${selectedTemplate.name} - ${patientName}`,
      status: 'AI Draft',
      dateCreated: new Date().toISOString(),
      lastModified: new Date().toISOString(),
      clinicalNotes: appointment.reason || appointment.notes || 'Consultation summary.',
      sections: { ...selectedTemplate.sections }
    };

    saveDraft(newDraft);

    toast({
      title: 'AI Report Draft Created',
      description: `Draft created for ${patientName} using ${selectedTemplate.name}.`,
    });

    navigate(`/doctor-portal/reports/review/${newDraft.id}`);
  };

  /* ---------------- Derived Filter Arrays ---------------- */

  const confirmedAppointments = useMemo(() => {
    return appointments.filter(appointment => {
      const s = normalizeStatus(appointment.status);
      return s === 'confirmed';
    });
  }, [appointments, normalizeStatus]);

  const pendingAppointments = useMemo(() => {
    return appointments.filter(appointment => normalizeStatus(appointment.status) === 'pending');
  }, [appointments, normalizeStatus]);

  const completedAppointments = useMemo(() => {
    return appointments.filter(appointment => normalizeStatus(appointment.status) === 'completed');
  }, [appointments, normalizeStatus]);

  const cancelledAppointments = useMemo(() => {
    return appointments.filter(appointment => {
      const s = normalizeStatus(appointment.status);
      return s === 'rejected' || s === 'cancelled' || s === 'canceled';
    });
  }, [appointments, normalizeStatus]);

  const currentTabAppointments = useMemo(() => {
    switch (activeTab) {
      case 'Confirmed':
      case 'Scheduled':
        return confirmedAppointments;
      case 'Pending':
        return pendingAppointments;
      case 'Completed':
        return completedAppointments;
      case 'Cancelled':
        return cancelledAppointments;
      default:
        return pendingAppointments;
    }
  }, [activeTab, confirmedAppointments, pendingAppointments, completedAppointments, cancelledAppointments]);

  const filteredAppointments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return currentTabAppointments;

    return currentTabAppointments.filter((appointment) => {
      return appointment.patientName.toLowerCase().includes(query)
        || appointment.patientId.toLowerCase().includes(query)
        || appointment.reason.toLowerCase().includes(query);
    });
  }, [currentTabAppointments, searchQuery]);

  /* ---------------- Actions ---------------- */

  const handleApprove = async (id: string | number) => {
    setActionLoading((prev) => ({ ...prev, [id]: 'approve' as ActionName }));
    try {
      const response = await apiClient.post(
        `/consultations/${id}/approve`,
        undefined,
        { headers: getAuthHeaders() }
      );
      const approved = response.data?.consultation || response.data?.data || response.data || {};
      updateAppointment(id, {
        status: 'confirmed',
        jitsi_room_id: approved.jitsi_room_id || approved.jitsi_room || approved.room_id || null,
      });
      toast({
        title: 'Consultation Approved',
        description: 'Appointment confirmed and ready for meeting.',
      });
    } catch (error: any) {
      console.error('Failed to approve consultation:', error);
      toast({
        title: 'Approval Failed',
        description: error.response?.data?.message || 'Could not approve. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: null }));
    }
  };

  const handleReject = async (id: string | number) => {
    setActionLoading((prev) => ({ ...prev, [id]: 'reject' as ActionName }));
    try {
      await apiClient.post(
        `/consultations/${id}/reject`,
        undefined,
        { headers: getAuthHeaders() }
      );
      updateAppointment(id, { status: 'rejected' });
      toast({
        title: 'Consultation Rejected',
        description: 'Appointment moved to Cancelled.',
      });
    } catch (error: any) {
      console.error('Failed to reject consultation:', error);
      toast({
        title: 'Rejection Failed',
        description: error.response?.data?.message || 'Could not reject. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [id]: null }));
    }
  };

  const deleteAppointment = async (appointmentId: string | number) => {
    setDeletingId(appointmentId);
    try {
      await apiClient.delete(`/consultations/${appointmentId}`);
      setAppointments(prev => prev.filter(a => a.id !== appointmentId));
      toast({
        title: 'Appointment Deleted',
        description: 'The appointment has been successfully removed.',
      });
    } catch (err: any) {
      console.error('Failed to delete appointment:', err);
      toast({
        title: 'Delete Failed',
        description: err?.response?.data?.msg || 'Could not delete this appointment.',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
      setShowDeleteConfirm(null);
    }
  };


  /* ---------------- Display Helpers ---------------- */

  const getFormattedTime = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const str = String(dateStr).replace(/\s+IST$/i, '').trim();
      return format(new Date(str), 'hh:mm a');
    } catch {
      return dateStr;
    }
  };

  const getFormattedDate = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const str = String(dateStr).replace(/\s+IST$/i, '').trim();
      return format(new Date(str), 'yyyy-MM-dd');
    } catch {
      return dateStr;
    }
  };

  const renderDeleteButton = (appointment: Appointment) => {
    if (showDeleteConfirm === appointment.id) {
      return (
        <div className="flex gap-1">
          <Button
            size="sm"
            variant="destructive"
            className="h-10 px-3 rounded-xl font-bold"
            disabled={deletingId === appointment.id}
            onClick={(e) => { e.stopPropagation(); deleteAppointment(appointment.id); }}
          >
            {deletingId === appointment.id ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-10 px-3 rounded-xl font-bold"
            onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(null); }}
          >
            Cancel
          </Button>
        </div>
      );
    }
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(appointment.id); }}
              className="h-10 w-10 rounded-xl border border-red-100 bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-700 transition-all shadow-sm flex items-center justify-center"
              title="Delete Appointment"
              aria-label="Delete appointment"
            >
              <Trash2 size={18} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Delete Appointment</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const renderActions = (appointment: Appointment) => {
    const status = normalizeStatus(appointment.status);
    const loading = actionLoading[appointment.id];

    if (status === 'pending') {
      return (
        <div className="flex gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={Boolean(loading)}
                  onClick={() => handleApprove(appointment.id)}
                  className="h-10 w-10 rounded-xl border border-green-100 bg-green-50 text-green-600 hover:bg-green-100 transition-all shadow-sm flex items-center justify-center"
                  title="Approve Consultation"
                  aria-label="Approve consultation"
                >
                  {loading === 'approve' ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Approve Consultation</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={Boolean(loading)}
                  onClick={() => handleReject(appointment.id)}
                  className="h-10 w-10 rounded-xl border border-red-100 bg-red-50 text-red-600 hover:bg-red-100 transition-all shadow-sm flex items-center justify-center"
                  title="Reject Consultation"
                  aria-label="Reject consultation"
                >
                  {loading === 'reject' ? <Loader2 className="h-5 w-5 animate-spin" /> : <XCircle className="h-5 w-5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Reject Consultation</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      );
    }

    if (CONFIRMED_STATUSES.has(status)) {
      const isOffline = appointment.type === 'In Person' || appointment.type === 'Offline Consultation';
      return (
        <div className="flex gap-2">
          {isOffline ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const cleanPatientId = appointment.patient_id || appointment.patientId.replace(/^P-/, '');
                setSelectedPatientIdForOffline(String(cleanPatientId));
                setActiveScribeAppointmentId(appointment.id);
                setRecordingStep('idle');
                setIsRecording(false);
                setRecordingSeconds(0);
                setTranscript([]);
                setShowOfflineDialog(true);
              }}
              className="h-10 px-4 rounded-xl border border-amber-100 bg-amber-50 text-amber-600 hover:bg-amber-100 font-bold flex items-center gap-1.5"
              title="Start Offline Consultation AI Scribe"
            >
              <Mic size={16} className="animate-pulse" />
              <span>Start</span>
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openMeeting(appointment)}
              className="h-10 px-4 rounded-xl border border-green-100 text-[#22C55E] hover:bg-green-50 font-black"
              title="Join Video Consultation"
            >
              <Video size={16} />
              <span>Meet</span>
            </Button>
          )}
        </div>
      );
    }

    if (status === 'completed') {
      return (
        <>
          {/* <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => { e.stopPropagation(); navigate(`/doctor-portal/prescriptions/create/${appointment.id}`); }}
                  className="h-10 w-10 rounded-xl border border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 transition-all shadow-sm flex items-center justify-center"
                  title="Create Prescription"
                  aria-label="Create prescription"
                >
                  <ClipboardPlus size={18} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Create Prescription</TooltipContent>
            </Tooltip>
          </TooltipProvider> */}
          <div className="relative inline-block">
            {/* <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDropdownOpenAppointmentId(
                        dropdownOpenAppointmentId === appointment.id ? null : appointment.id
                      );
                    }}
                    className={`h-10 w-10 rounded-xl border transition-all shadow-sm flex items-center justify-center ${dropdownOpenAppointmentId === appointment.id
                        ? 'border-green-500 bg-[#22C55E] text-white hover:bg-[#1eb053] hover:text-white'
                        : 'border-green-100 bg-green-50 text-green-600 hover:bg-green-100 hover:text-green-700'
                      }`}
                    title="Generate Clinical Report"
                    aria-label="Generate clinical report"
                  >
                    <FileText size={18} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Generate Clinical Report</TooltipContent>
              </Tooltip>
            </TooltipProvider> */}

            {dropdownOpenAppointmentId === appointment.id && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-gray-100 shadow-xl z-50 p-3 animate-in fade-in slide-in-from-top-2 duration-200 text-left"
              >
                <div className="px-3 py-1.5 text-[9px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 mb-1">
                  Select Report Template
                </div>
                <div className="space-y-0.5">
                  {Object.values(TEMPLATE_PRESETS).map((tmpl) => {
                    const IconComp = getTemplateIcon(tmpl.id);
                    return (
                      <button
                        key={tmpl.id}
                        onClick={() => {
                          handleSelectTemplate(tmpl.id, appointment);
                          setDropdownOpenAppointmentId(null);
                        }}
                        className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-gray-50 text-xs font-bold text-gray-750 hover:text-gray-900 transition-all text-left group"
                      >
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${getTemplateBgColor(tmpl.theme)}`}>
                          <IconComp size={14} className={getTemplateTextColor(tmpl.theme)} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-gray-800">{tmpl.name}</div>
                          <div className="text-[10px] text-gray-400 font-semibold truncate mt-0.5">{tmpl.description}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          {/* <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setSelectedAppointment(appointment);
                    setShowDetails(true);
                  }}
                  className="h-10 w-10 rounded-xl border border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-all shadow-sm flex items-center justify-center"
                  title="View Details"
                  aria-label="View appointment details"
                >
                  <Eye size={18} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>View Details</TooltipContent>
            </Tooltip>
          </TooltipProvider> */}
        </>
      );
    }
    if (status === 'rejected' || status === 'cancelled' || status === 'canceled') {
      return (
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled
            className="h-10 px-4 rounded-xl border border-red-100 bg-red-50 text-red-500 font-black opacity-100 disabled:opacity-100 cursor-default"
            title="Cancelled Appointment"
          >
            <span>Cancelled</span>
          </Button>
        </div>
      );
    }

    return <span className="text-gray-300 font-bold pr-3">--</span>;
  };

  /* ---------------- Render ---------------- */

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <Card className="rounded-[32px] border-gray-100 shadow-sm overflow-hidden">
        {/* <CardHeader className="bg-white border-b border-gray-50 p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle className="text-2xl sm:text-3xl font-black text-gray-800 flex items-center gap-3">
                <CalendarDays className="text-[#22C55E]" size={32} />
                Appointment Center
              </CardTitle>
              <CardDescription className="text-gray-400 font-bold mt-1">
                Manage telehealth requests, approved visits, and completed consultations.
              </CardDescription>
            </div>

          </div>
        </CardHeader> */}

        <CardContent className="p-4 sm:p-8">
          <div className="space-y-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full xl:w-auto overflow-x-auto">
                <TabsList className="bg-gray-50/80 p-1 rounded-2xl min-w-max">
                  {['Pending', 'Scheduled', 'Completed', 'Cancelled'].map(tab => (
                    <TabsTrigger
                      key={tab}
                      value={tab}
                      className="rounded-xl font-black text-xs px-4 sm:px-5 py-2.5 data-[state=active]:bg-white data-[state=active]:text-[#22C55E] data-[state=active]:shadow-sm"
                    >
                      {tab}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              <div className="relative group w-full xl:w-[320px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#22C55E] transition-colors" size={18} />
                <Input
                  placeholder="Search patient, ID, or reason..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="pl-12 pr-4 h-12 bg-gray-50 border-transparent rounded-2xl focus:bg-white focus:ring-2 focus:ring-[#22C55E]/10 transition-all font-medium text-sm"
                />
              </div>
            </div>

            <div className="border border-gray-50 rounded-[24px] overflow-x-auto bg-white shadow-sm">
              <Table>
                <TableHeader className="bg-gray-50/50">
                  {activeTab === 'Offline Consultations' ? (
                    <TableRow className="border-gray-50">
                      <TableHead className="min-w-[60px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">ID</TableHead>
                      <TableHead className="min-w-[180px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Patient Details</TableHead>
                      <TableHead className="min-w-[140px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Date & Time</TableHead>
                      <TableHead className="min-w-[150px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Recording Duration</TableHead>
                      <TableHead className="min-w-[150px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                    </TableRow>
                  ) : (
                    <TableRow className="border-gray-50">
                      <TableHead className="min-w-[60px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">ID</TableHead>
                      <TableHead className="min-w-[160px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Patient Details</TableHead>
                      <TableHead className="min-w-[110px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Visit Type</TableHead>
                      <TableHead className="min-w-[120px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Schedule</TableHead>
                      <TableHead className="min-w-[180px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Notes / Reason</TableHead>
                      <TableHead className="min-w-[90px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Status</TableHead>
                      <TableHead className="min-w-[130px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                    </TableRow>
                  )}
                </TableHeader>
                <TableBody>
                  {activeTab === 'Offline Consultations' ? (
                    savedConsultations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-20 text-center">
                          <div className="flex flex-col items-center gap-4 text-gray-300">
                            <Mic size={48} strokeWidth={1} />
                            <p className="font-bold text-lg">No offline consultations recorded yet</p>
                            <Button
                              onClick={() => setShowOfflineDialog(true)}
                              className="bg-[#22C55E] hover:bg-green-600 text-white font-bold rounded-xl px-4 py-2"
                            >
                              Record First Consultation
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      savedConsultations.map((consultation) => (
                        <TableRow
                          key={consultation.id}
                          className="border-gray-50 hover:bg-gray-50/30 transition-colors group cursor-pointer"
                          onClick={() => setSelectedOfflineView(consultation)}
                        >
                          <TableCell className="p-5 sm:p-6">
                            <span className="font-extrabold text-gray-700 text-sm">#{consultation.id}</span>
                          </TableCell>
                          <TableCell className="p-5 sm:p-6">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-emerald-50 text-[#22C55E] flex items-center justify-center font-black text-xs shrink-0">
                                {consultation.patientName.charAt(0)}
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-gray-800 truncate">{consultation.patientName}</h4>
                                <p className="text-[10px] text-gray-400 font-bold uppercase truncate">{consultation.patientId}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="p-5 sm:p-6">
                            <div className="flex flex-col">
                              <span className="font-black text-gray-800 text-sm">
                                {format(new Date(consultation.date), 'hh:mm a')}
                              </span>
                              <span className="text-[10px] text-gray-400 font-bold uppercase">
                                {format(new Date(consultation.date), 'yyyy-MM-dd')}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="p-5 sm:p-6">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-emerald-50 text-[#22C55E]">
                                <Mic size={14} />
                              </div>
                              <span className="text-sm font-bold text-gray-600">
                                {Math.floor(consultation.duration / 60)}:{String(consultation.duration % 60).padStart(2, '0')} mins
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="p-5 sm:p-6 text-right" onClick={(event) => event.stopPropagation()}>
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedOfflineView(consultation)}
                                className="h-10 px-4 rounded-xl border border-emerald-100 bg-emerald-50/50 text-[#22C55E] hover:bg-emerald-100 font-bold"
                              >
                                <Eye size={16} className="mr-1" /> View Transcript
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  const updated = savedConsultations.filter(c => c.id !== consultation.id);
                                  setSavedConsultations(updated);
                                  localStorage.setItem('offline_consultations', JSON.stringify(updated));
                                  toast({
                                    title: 'Consultation Deleted',
                                    description: 'The recorded consultation has been removed.'
                                  });
                                }}
                                className="h-10 w-10 rounded-xl border border-red-100 bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-700 transition-all shadow-sm flex items-center justify-center"
                                title="Delete Record"
                              >
                                <Trash2 size={16} />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )
                  ) : loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-20 text-center">
                        <div className="flex flex-col items-center gap-4 text-gray-400">
                          <Loader2 className="h-8 w-8 animate-spin text-[#22C55E]" />
                          <p className="font-bold">Loading appointments...</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredAppointments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-20 text-center">
                        <div className="flex flex-col items-center gap-4 text-gray-300">
                          <CalendarIcon size={48} strokeWidth={1} />
                          <p className="font-bold text-lg">No appointments found</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAppointments.map((appointment) => (
                      <TableRow
                        key={appointment.id}
                        className="border-gray-50 hover:bg-gray-50/30 transition-colors group cursor-pointer"
                        onClick={() => {
                          setSelectedAppointment(appointment);
                          setShowDetails(true);
                        }}
                      >
                        <TableCell className="p-5 sm:p-6">
                          <span className="font-extrabold text-gray-700 text-sm">#{appointment.id}</span>
                        </TableCell>
                        <TableCell className="p-5 sm:p-6">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-[#22C55E] font-black text-xs shrink-0">
                              {(appointment.patientName || 'P').charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-bold text-gray-800 truncate">{appointment.patientName}</h4>
                              <p className="text-[10px] text-gray-400 font-bold uppercase truncate">{appointment.patientId}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="p-5 sm:p-6">
                          <div className="flex items-center gap-2">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${appointment.type === 'In Person' || appointment.type === 'Offline Consultation'
                                ? 'bg-amber-50 text-amber-600'
                                : 'bg-blue-50 text-blue-600'
                              }`}>
                              {appointment.type === 'In Person' || appointment.type === 'Offline Consultation' ? (
                                <MapPin size={14} />
                              ) : (
                                <Video size={14} />
                              )}
                            </div>
                            <span className="text-sm font-bold text-gray-600">{appointment.type}</span>
                          </div>
                        </TableCell>
                        <TableCell className="p-5 sm:p-6">
                          <div className="flex flex-col">
                            <span className="font-black text-gray-800 text-sm">{getFormattedTime(appointment.scheduled_at)}</span>
                            <span className="text-[10px] text-gray-400 font-bold uppercase">{getFormattedDate(appointment.scheduled_at)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="p-5 sm:p-6">
                          <p className="text-sm font-medium text-gray-650 max-w-[200px] truncate" title={appointment.notes || appointment.reason}>
                            {appointment.notes || appointment.reason || 'No notes provided'}
                          </p>
                        </TableCell>
                        <TableCell className="p-5 sm:p-6">
                          <Badge className={`${
                            appointment.status === 'confirmed' || appointment.status === 'scheduled' || appointment.status === 'approved'
                              ? 'bg-green-50 text-green-600'
                              : appointment.status === 'pending'
                                ? 'bg-amber-50 text-amber-600'
                                : appointment.status === 'completed'
                                  ? 'bg-blue-50 text-blue-600'
                                  : 'bg-red-50 text-red-500'
                            } border-0 rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider`}>
                            {appointment.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="p-5 sm:p-6 text-right" onClick={(event) => event.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2">
                            {renderActions(appointment)}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="sm:max-w-xl bg-white rounded-3xl p-6 border-0 shadow-2xl">
          <DialogHeader className="border-b border-gray-100 pb-4 mb-4">
            <DialogTitle className="text-xl font-black text-gray-900 flex items-center gap-2">
              <Activity className="text-[#22C55E]" size={20} />
              Consultation Details
            </DialogTitle>
            <DialogDescription className="text-gray-400 font-semibold text-xs mt-1">
                 #{selectedAppointment?.id}
            </DialogDescription>
          </DialogHeader>

          {selectedAppointment && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100/50">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Patient</span>
                  <div className="flex items-center gap-2 mt-1">
                    <User size={16} className="text-[#22C55E]" />
                    <span className="text-sm font-extrabold text-gray-800">{selectedAppointment.patientName}</span>
                  </div>
                  <span className="text-[10px] font-semibold text-gray-400 block mt-0.5">ID: {selectedAppointment.patientId}</span>
                </div>

                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100/50">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Type & Status</span>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-gray-700">{selectedAppointment.type}</span>
                    <Badge className={`${
                      selectedAppointment?.status === 'confirmed' || selectedAppointment?.status === 'scheduled' || selectedAppointment?.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-250'
                        : selectedAppointment?.status === 'pending'
                          ? 'bg-amber-50 text-amber-600 border-amber-250'
                          : selectedAppointment?.status === 'completed'
                            ? 'bg-blue-50 text-blue-600 border-blue-250'
                            : 'bg-rose-50 text-rose-700 border-rose-250'
                      } border rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider`}>
                      {selectedAppointment.status}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100/50 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-gray-400 uppercase tracking-wider">Scheduled For:</span>
                  <span className="font-extrabold text-gray-800 flex items-center gap-1">
                    <CalendarIcon size={12} className="text-[#22C55E]" />
                    {getFormattedDate(selectedAppointment.scheduled_at)} · {getFormattedTime(selectedAppointment.scheduled_at)}
                  </span>
                </div>

                {selectedAppointment.created_at && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-gray-400 uppercase tracking-wider">Created On:</span>
                    <span className="font-semibold text-gray-600">
                      {getFormattedDate(selectedAppointment.created_at)} · {getFormattedTime(selectedAppointment.created_at)}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Clinical Notes / Complaint</span>
                <div className="bg-slate-50 border border-gray-100 rounded-2xl p-4 text-xs font-semibold text-gray-750 leading-relaxed max-h-32 overflow-y-auto">
                  {selectedAppointment.reason || selectedAppointment.notes || 'No symptoms or details specified.'}
                </div>
              </div>

              {selectedAppointment?.jitsi_room_id && normalizeStatus(selectedAppointment.status) === 'confirmed' && (
                <section className="space-y-4">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Meeting Link</span>
                  <div className="p-3 border border-gray-100 rounded-2xl bg-white shadow-sm flex items-center justify-between gap-4">
                    <p className="text-xs font-bold text-[#22C55E] truncate">
                      {selectedAppointment.jitsi_room_id.startsWith('http')
                        ? selectedAppointment.jitsi_room_id
                        : `https://meet.example.local/${selectedAppointment.jitsi_room_id}`}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const url = selectedAppointment.jitsi_room_id!.startsWith('http')
                          ? selectedAppointment.jitsi_room_id!
                          : `https://meet.example.local/${selectedAppointment.jitsi_room_id}`;
                        navigator.clipboard.writeText(url);
                        toast({ title: "Copied!", description: "Meeting link copied to clipboard." });
                      }}
                      className="shrink-0 text-gray-500 hover:text-[#22C55E] hover:bg-green-50 rounded-xl"
                    >
                      Copy
                    </Button>
                  </div>
                </section>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
                  {/* <Button className="h-14 rounded-2xl bg-gray-900 text-white font-black hover:bg-gray-800">
                    <FileText className="mr-2" size={18} />
                    View History
                  </Button> */}
                {selectedAppointment && normalizeStatus(selectedAppointment.status) === 'confirmed' && (
                  <Button
                    onClick={() => openMeeting(selectedAppointment)}
                    className="h-14 rounded-2xl bg-[#22C55E] text-white font-black hover:bg-[#16a34a] shadow-lg shadow-green-100"
                  >
                    <Video className="mr-2" size={18} />
                    Join Call
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* GenerateReportModal is no longer used here as templates dropdown navigates directly to report editor draft */}

      {/* Offline Consultation Dialog */}
      <Dialog open={showOfflineDialog} onOpenChange={(open) => {
        if (!open) handleCancelOfflineConsultation();
      }}>
        <DialogContent 
          className="sm:max-w-2xl rounded-3xl p-6 overflow-hidden bg-white"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <style dangerouslySetInnerHTML={{
            __html: `
            @keyframes soundwave {
              0%, 100% { height: 8px; }
              50% { height: 28px; }
            }
            .soundbar {
              animation: soundwave 1.2s ease-in-out infinite;
            }
          `}} />
          <DialogHeader className="mb-4">
            <DialogTitle className="text-2xl font-black text-gray-800 flex items-center gap-2">
              <Mic className="text-[#22C55E]" size={24} />
              Offline Consultation AI Scribe
            </DialogTitle>
            <DialogDescription className="text-gray-400 font-bold">
              Record physical, in-person patient consultations. The AI Scribe automatically records, structures, and transcribes the check-up conversation.
            </DialogDescription>
          </DialogHeader>

          {isUploading && (
            <div className="flex flex-col items-center justify-center py-10 text-center space-y-6 animate-in fade-in duration-305">
              <Loader2 className="h-12 w-12 animate-spin text-[#22C55E]" />
              <div className="space-y-2">
                <h3 className="text-base font-bold text-gray-800">Processing Audio Consultation</h3>
                <p className="text-xs text-gray-400 font-semibold max-w-sm leading-relaxed">
                  ASR is transcribing and AI is summarizing the dialogue turns. This takes about 5 to 15 seconds. Please wait...
                </p>
              </div>
            </div>
          )}

          {!isUploading && recordingStep === 'idle' && (
            <div className="space-y-6">
              <div className="p-4 bg-emerald-50/40 border border-emerald-100/50 rounded-2xl">
                {activeScribeAppointmentId ? (
                  <div className="flex items-center justify-between w-full">
                    <div>
                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block mb-0.5">Patient for Consultation</span>
                      <span className="text-base font-extrabold text-gray-800 font-sans">
                        {(() => {
                          const selectedPat = patients.find(pat => String(pat.patient_id ?? pat.id) === String(selectedPatientIdForOffline));
                          return selectedPat 
                            ? `${selectedPat.first_name || ''} ${selectedPat.last_name || ''}`.trim() || selectedPat.name 
                            : 'Patient #' + selectedPatientIdForOffline;
                        })()}
                      </span>
                    </div>
                    <Badge className="bg-[#22C55E] text-white font-extrabold uppercase text-[10px] rounded-md px-2.5 py-1 border-transparent">
                      ID: {selectedPatientIdForOffline}
                    </Badge>
                  </div>
                ) : (
                  <div className="space-y-2 w-full">
                    <label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block mb-0.5">Select Patient for Consultation</label>
                    <Select
                      value={selectedPatientIdForOffline}
                      onValueChange={(val) => setSelectedPatientIdForOffline(val)}
                    >
                      <SelectTrigger className="w-full bg-white border border-gray-200 rounded-xl h-11 px-4 text-sm font-semibold focus:ring-[#22C55E]/20 text-gray-700">
                        <SelectValue placeholder="-- Choose Patient --" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border border-gray-150 rounded-xl max-h-[200px] overflow-y-auto">
                        {patients.map((pat) => {
                          const pId = String(pat.patient_id ?? pat.id);
                          const pName = `${pat.first_name || ''} ${pat.last_name || ''}`.trim() || pat.name || `Patient #${pId}`;
                          return (
                            <SelectItem key={pId} value={pId} className="font-semibold text-sm hover:bg-slate-50 cursor-pointer">
                              {pName} (ID: {pId})
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Consultation Language Selection Card */}
              <div className="p-4 bg-emerald-50/40 border border-emerald-100/50 rounded-2xl space-y-2">
                <label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block mb-0.5">Select Consultation Language</label>
                <Select
                  value={selectedLanguageForOffline}
                  onValueChange={(val) => setSelectedLanguageForOffline(val)}
                >
                  <SelectTrigger className="w-full bg-white border border-gray-200 rounded-xl h-11 px-4 text-sm font-semibold focus:ring-[#22C55E]/20 text-gray-700">
                    <SelectValue placeholder="-- Select Language --" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-gray-150 rounded-xl">
                    <SelectItem value="en" className="font-semibold text-sm hover:bg-slate-50 cursor-pointer">English (en)</SelectItem>
                    <SelectItem value="hi" className="font-semibold text-sm hover:bg-slate-50 cursor-pointer">Hindi (hi)</SelectItem>
                    <SelectItem value="mr" className="font-semibold text-sm hover:bg-slate-50 cursor-pointer">Marathi (mr)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Button variant="outline" onClick={handleCancelOfflineConsultation} className="rounded-xl h-11 px-5 font-bold border-gray-250">
                  Cancel
                </Button>
                <Button
                  disabled={!selectedPatientIdForOffline || !selectedLanguageForOffline || isInitializingScribe}
                  onClick={handleStartRecording}
                  className="bg-[#22C55E] hover:bg-green-600 text-white font-bold h-11 px-5 rounded-xl flex items-center gap-2 shadow-sm"
                >
                  {isInitializingScribe ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      Initializing...
                    </>
                  ) : (
                    <>
                      <Play size={16} />
                      Start Consultation
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {!isUploading && recordingStep === 'recording' && (
            <div className="space-y-6">
              <div className="flex flex-col items-center justify-center p-6 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <div className="relative flex items-center justify-center mb-4">
                  <span className="absolute inline-flex h-20 w-20 animate-ping rounded-full bg-red-400 opacity-20"></span>
                  <span className="absolute inline-flex h-16 w-16 animate-pulse rounded-full bg-red-500 opacity-35"></span>
                  <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg">
                    <Mic className="h-6 w-6 animate-bounce" />
                  </div>
                </div>

                <div className="text-xl font-black text-gray-800 tracking-wider font-mono">
                  {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}
                </div>
                <div className="text-xs text-red-500 font-bold uppercase tracking-widest mt-1 animate-pulse">
                  Recording Active
                </div>

                {/* Animated sound wave bars */}
                <div className="flex justify-center items-center gap-1.5 mt-6 h-10">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((bar) => (
                    <div
                      key={bar}
                      className="w-1.5 rounded-full bg-red-500 soundbar"
                      style={{
                        animationDelay: `${bar * 0.12}s`,
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-4 border-t border-gray-100">
                <div className="flex justify-between items-center w-full">
                  <Button 
                    onClick={handleRetakeRecording} 
                    variant="outline" 
                    className="rounded-xl h-11 px-5 font-bold border-yellow-300 text-yellow-600 hover:bg-yellow-50"
                  >
                    Retake
                  </Button>
                  <Button
                    onClick={handleToggleRecording}
                    className="bg-slate-900 hover:bg-slate-950 text-white font-bold h-11 px-5 rounded-xl flex items-center gap-2 shadow-sm"
                  >
                    <Square size={16} />
                    Stop & Submit
                  </Button>
                </div>
                <p className="text-[11px] text-gray-400 font-semibold text-center leading-relaxed">
                  * Note: Clicking "Retake" will completely discard the current recording progress and start a new one automatically.
                </p>
              </div>
            </div>
          )}

          {!isUploading && recordingStep === 'stopped' && (
            <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar">
              <div className="bg-emerald-50 border border-emerald-100/60 rounded-xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-emerald-900">Recording Completed</h4>
                  <p className="text-xs text-emerald-700">Total duration: {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')} mins. Review transcription summary below.</p>
                </div>
              </div>

              {summary && (
                <div className="bg-emerald-50/30 border border-emerald-100/50 rounded-2xl p-4 space-y-1">
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block">AI Summary Assessment</span>
                  <p className="text-xs font-semibold text-gray-700 leading-relaxed">
                    {summary}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-black text-gray-400 uppercase tracking-wider">Recorded Conversation Flow</div>
                <div className="border border-gray-200 rounded-xl p-4 bg-white max-h-[160px] overflow-y-auto space-y-3">
                  {transcript.length > 0 ? (
                    transcript.map((msg, i) => (
                      <div key={i} className={`flex flex-col ${msg.sender === 'Doctor' ? 'items-end' : 'items-start'}`}>
                        <span className={`text-[9px] font-black ${msg.sender === 'Doctor' ? 'text-emerald-600' : 'text-blue-600'}`}>{msg.sender}</span>
                        <div className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs font-medium ${msg.sender === 'Doctor' ? 'bg-emerald-50 text-emerald-950 border border-emerald-100' : 'bg-blue-50 text-blue-950 border border-blue-100'
                          }`}>
                          {msg.text}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-gray-400 text-xs italic font-medium">
                      No speech turns detected in this conversation.
                    </div>
                  )}
                </div>
              </div>

              {/* Add Prescription details Section */}
              <div className="border-t border-gray-150 pt-4 space-y-4">
                <h4 className="text-sm font-black text-gray-800 flex items-center gap-1.5">
                  <Pill className="text-[#22C55E]" size={18} />
                  Prescription Details
                </h4>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider block">
                    Diagnosis
                  </label>
                  <Input
                    value={prescriptionDiagnosis}
                    onChange={(e) => setPrescriptionDiagnosis(e.target.value)}
                    placeholder="e.g. Viral fever"
                    className="w-full bg-gray-50 border-gray-200 rounded-xl h-11 focus:ring-green-500/20 focus:border-green-500 text-sm font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider block">
                    Investigations
                  </label>
                  <Input
                    value={prescriptionInvestigations}
                    onChange={(e) => setPrescriptionInvestigations(e.target.value)}
                    placeholder="e.g. Complete Blood Count, Chest X-Ray"
                    className="w-full bg-gray-50 border-gray-200 rounded-xl h-11 focus:ring-green-500/20 focus:border-green-500 text-sm font-semibold"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-black text-gray-400 uppercase tracking-wider">Medicines</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPrescriptionMedicines(prev => [...prev, { 
                        name: '', 
                        dose: '', 
                        frequency: '', 
                        duration: '', 
                        route: 'Oral', 
                        instructions: '',
                        frequency_checkboxes: {
                          as_needed: false,
                          evening_after: false,
                          morning_after: false,
                          evening_before: false,
                          morning_before: false,
                          afternoon_after: false,
                          afternoon_before: false
                        }
                      }])}
                      className="text-xs font-bold text-emerald-600 border-emerald-100 hover:bg-emerald-50 rounded-lg flex items-center gap-1"
                    >
                      <Plus size={14} />
                      Add Medicine
                    </Button>
                  </div>
                  {prescriptionMedicines.length > 0 ? (
                    <div className="space-y-4">
                      {prescriptionMedicines.map((med, index) => (
                        <div key={index} className="p-4 bg-white border border-gray-150 rounded-xl shadow-sm space-y-3 relative">
                          <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Medicine #{index + 1}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setPrescriptionMedicines(prev => prev.filter((_, i) => i !== index));
                              }}
                              className="h-8 w-8 text-red-500 hover:text-red-750 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 size={16} />
                            </Button>
                          </div>

                          {/* Row 1: Name, Dose, Frequency, Duration */}
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-gray-450 uppercase tracking-wider block">Medicine Name *</label>
                              <Input
                                value={med.name}
                                onChange={(e) => {
                                  const updated = [...prescriptionMedicines];
                                  updated[index].name = e.target.value;
                                  setPrescriptionMedicines(updated);
                                }}
                                placeholder="e.g. Paracetamol"
                                className="h-9 px-3 rounded-lg border-gray-200 focus:ring-green-500/20 text-xs font-semibold bg-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-gray-455 uppercase tracking-wider block">Dose</label>
                              <Input
                                value={med.dose}
                                onChange={(e) => {
                                  const updated = [...prescriptionMedicines];
                                  updated[index].dose = e.target.value;
                                  setPrescriptionMedicines(updated);
                                }}
                                placeholder="e.g. 650 mg"
                                className="h-9 px-3 rounded-lg border-gray-200 focus:ring-green-500/20 text-xs font-semibold bg-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-gray-455 uppercase tracking-wider block">Frequency</label>
                              <Input
                                value={med.frequency}
                                onChange={(e) => {
                                  const updated = [...prescriptionMedicines];
                                  updated[index].frequency = e.target.value;
                                  setPrescriptionMedicines(updated);
                                }}
                                placeholder="e.g. 3 times daily"
                                className="h-9 px-3 rounded-lg border-gray-200 focus:ring-green-500/20 text-xs font-semibold bg-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-gray-455 uppercase tracking-wider block">Duration</label>
                              <Input
                                value={med.duration}
                                onChange={(e) => {
                                  const updated = [...prescriptionMedicines];
                                  updated[index].duration = e.target.value;
                                  setPrescriptionMedicines(updated);
                                }}
                                placeholder="e.g. 5 days"
                                className="h-9 px-3 rounded-lg border-gray-200 focus:ring-green-500/20 text-xs font-semibold bg-white"
                              />
                            </div>
                          </div>

                          {/* Row 2: Route, Instructions */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-gray-455 uppercase tracking-wider block">Route</label>
                              <Input
                                value={med.route || ''}
                                onChange={(e) => {
                                  const updated = [...prescriptionMedicines];
                                  updated[index].route = e.target.value;
                                  setPrescriptionMedicines(updated);
                                }}
                                placeholder="e.g. Oral, Topical, IV"
                                className="h-9 px-3 rounded-lg border-gray-200 focus:ring-green-500/20 text-xs font-semibold bg-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black text-gray-455 uppercase tracking-wider block">Instructions</label>
                              <Input
                                value={med.instructions || ''}
                                onChange={(e) => {
                                  const updated = [...prescriptionMedicines];
                                  updated[index].instructions = e.target.value;
                                  setPrescriptionMedicines(updated);
                                }}
                                placeholder="e.g. Take with water."
                                className="h-9 px-3 rounded-lg border-gray-200 focus:ring-green-500/20 text-xs font-semibold bg-white"
                              />
                            </div>
                          </div>

                          {/* Row 3: Frequency Checkboxes */}
                          <div className="space-y-2 p-3 bg-slate-50/50 border border-slate-100 rounded-xl">
                            <span className="text-[10px] font-black text-gray-455 uppercase tracking-widest block mb-1">Frequency Checkboxes</span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                              {[
                                { key: 'morning_before', label: 'Morning (Before Food)' },
                                { key: 'morning_after', label: 'Morning (After Food)' },
                                { key: 'afternoon_before', label: 'Afternoon (Before Food)' },
                                { key: 'afternoon_after', label: 'Afternoon (After Food)' },
                                { key: 'evening_before', label: 'Evening (Before Food)' },
                                { key: 'evening_after', label: 'Evening (After Food)' },
                                { key: 'as_needed', label: 'As Needed' }
                              ].map(({ key, label }) => {
                                const checkboxes = med.frequency_checkboxes || {
                                  as_needed: false,
                                  evening_after: false,
                                  morning_after: false,
                                  evening_before: false,
                                  morning_before: false,
                                  afternoon_after: false,
                                  afternoon_before: false
                                };
                                const isChecked = !!(checkboxes as any)[key];
                                return (
                                  <div key={key} className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      id={`med-${index}-${key}`}
                                      checked={isChecked}
                                      onChange={(e) => {
                                        const updated = [...prescriptionMedicines];
                                        if (!updated[index].frequency_checkboxes) {
                                          updated[index].frequency_checkboxes = {
                                            as_needed: false,
                                            evening_after: false,
                                            morning_after: false,
                                            evening_before: false,
                                            morning_before: false,
                                            afternoon_after: false,
                                            afternoon_before: false
                                          };
                                        }
                                        (updated[index].frequency_checkboxes as any)[key] = e.target.checked;
                                        setPrescriptionMedicines(updated);
                                      }}
                                      className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5"
                                    />
                                    <label htmlFor={`med-${index}-${key}`} className="text-[10px] font-bold text-gray-650 cursor-pointer">
                                      {label}
                                    </label>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6 border border-dashed border-gray-205 rounded-xl bg-gray-50/50 text-gray-400 text-xs font-medium">
                      No medicines added yet. Click "Add Medicine" to specify prescription details.
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider block">
                    Prescription Notes / Instructions
                  </label>
                  <div className="relative">
                    <textarea
                      value={prescriptionNotes}
                      onChange={(e) => setPrescriptionNotes(e.target.value)}
                      placeholder="e.g. Drink plenty of fluids and take adequate rest."
                      rows={3}
                      className="w-full px-4 py-3 pr-12 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 text-xs font-medium resize-none leading-relaxed"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={handleToggleDictation}
                      className={`absolute right-3 top-2.5 h-8 w-8 rounded-lg flex items-center justify-center transition-all ${
                        isDictating 
                          ? 'text-white bg-red-500 hover:bg-red-650' 
                          : 'text-[#22C55E] hover:bg-green-50'
                      }`}
                      disabled={isDictationTranscribing || isSavingPrescription || isDiscarding}
                    >
                      {isDictating ? (
                        <span className="relative flex h-4 w-4 items-center justify-center">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                          <Mic className="relative z-10 h-4 w-4" />
                        </span>
                      ) : isDictationTranscribing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Investigations & Follow Up */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-black text-gray-500 uppercase tracking-wider block">
                      Investigations Required
                    </label>
                    <Input
                      value={prescriptionInvestigations}
                      onChange={(e) => setPrescriptionInvestigations(e.target.value)}
                      placeholder="e.g. CBC, Thyroid Profile"
                      className="h-10 px-4 rounded-xl border border-gray-200 focus:ring-[#22C55E]/20 text-xs font-semibold bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-black text-gray-500 uppercase tracking-wider block">
                      Follow-up Date
                    </label>
                    <Input
                      value={prescriptionFollowUpDate}
                      onChange={(e) => setPrescriptionFollowUpDate(e.target.value)}
                      placeholder="e.g. after 3 days"
                      className="h-10 px-4 rounded-xl border border-gray-200 focus:ring-[#22C55E]/20 text-xs font-semibold bg-white"
                    />
                  </div>
                </div>

                {/* Referrals */}
                <div className="p-4 bg-emerald-50/20 border border-emerald-100/50 rounded-2xl space-y-3">
                  <label className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block">
                    Referrals & Recommendations
                  </label>
                  <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="refNutritionist"
                        checked={prescriptionRefNutritionist}
                        onChange={(e) => setPrescriptionRefNutritionist(e.target.checked)}
                        className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                      />
                      <label htmlFor="refNutritionist" className="text-xs font-bold text-gray-700 cursor-pointer">
                        Nutritionist Referral
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="refPhysiotherapist"
                        checked={prescriptionRefPhysiotherapist}
                        onChange={(e) => setPrescriptionRefPhysiotherapist(e.target.checked)}
                        className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                      />
                      <label htmlFor="refPhysiotherapist" className="text-xs font-bold text-gray-700 cursor-pointer">
                        Physiotherapist Referral
                      </label>
                    </div>
                  </div>
                  <div className="space-y-1 pt-1">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider block">Other Referrals</label>
                    <Input
                      value={prescriptionRefOther}
                      onChange={(e) => setPrescriptionRefOther(e.target.value)}
                      placeholder="e.g. Cardiologist"
                      className="h-9 px-3 rounded-lg border-gray-200 focus:ring-green-500/20 text-xs font-semibold bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <Button 
                  variant="outline" 
                  disabled={isDiscarding || isSavingPrescription}
                  onClick={handleCancelOfflineConsultation} 
                  className="rounded-xl h-11 px-5 font-bold border-gray-250 flex items-center gap-2"
                >
                  {isDiscarding && <Loader2 className="animate-spin" size={16} />}
                  Discard
                </Button>
                <Button
                  disabled={isSavingPrescription || isDiscarding}
                  onClick={handleSaveOfflineConsultation}
                  className="bg-[#22C55E] hover:bg-green-600 text-white font-bold h-11 px-5 rounded-xl flex items-center gap-2 shadow-sm"
                >
                  {isSavingPrescription ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      Save Consultation
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Offline View Dialog */}
      <Dialog open={Boolean(selectedOfflineView)} onOpenChange={(open) => !open && setSelectedOfflineView(null)}>
        <DialogContent className="sm:max-w-xl bg-white rounded-[32px] p-0 border-0 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-500 to-teal-600 p-8 text-white relative overflow-hidden shrink-0">
            <DialogHeader className="relative z-10 text-left">
              <DialogTitle className="text-3xl font-black text-white">Offline Consultation Record</DialogTitle>
              <DialogDescription className="text-emerald-50 font-bold uppercase tracking-widest text-xs opacity-90 mt-1">
                Ref: #{selectedOfflineView?.id}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="flex-1 p-6 space-y-6 overflow-y-auto min-h-0 bg-gray-50/50">
            {selectedOfflineView && (
              <>
                <section className="space-y-3 bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                  <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Consultation Summary</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-gray-400 font-medium">Patient Name</div>
                      <div className="text-sm font-bold text-gray-800">{selectedOfflineView.patientName}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 font-medium">Date & Time</div>
                      <div className="text-sm font-semibold text-gray-700">
                        {format(new Date(selectedOfflineView.date), 'yyyy-MM-dd hh:mm a')}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 font-medium">Recording Duration</div>
                      <div className="text-sm font-bold text-emerald-600">
                        {Math.floor(selectedOfflineView.duration / 60)}:
                        {String(selectedOfflineView.duration % 60).padStart(2, '0')} mins
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 font-medium">Scribe Method</div>
                      <div className="text-sm font-semibold text-blue-600">AI Voice Scribe</div>
                    </div>
                  </div>
                </section>

                <section className="space-y-3 flex-1 flex flex-col min-h-0">
                  <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Full Dialogue Transcript</h4>
                  <div className="border border-gray-100 rounded-2xl p-4 bg-white space-y-3 overflow-y-auto flex-1 max-h-[350px]">
                    {selectedOfflineView.transcript && selectedOfflineView.transcript.length > 0 ? (
                      selectedOfflineView.transcript.map((msg: any, i: number) => (
                        <div key={i} className={`flex flex-col ${msg.sender === 'Doctor' ? 'items-end' : 'items-start'}`}>
                          <div className={`text-[10px] font-black mb-1 px-1 ${msg.sender === 'Doctor' ? 'text-emerald-600' : 'text-blue-600'
                            }`}>
                            {msg.sender}
                          </div>
                          <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-xs font-semibold leading-relaxed ${msg.sender === 'Doctor'
                              ? 'bg-emerald-50/70 text-emerald-950 rounded-tr-none border border-emerald-100/50'
                              : 'bg-blue-50/70 text-blue-950 rounded-tl-none border border-blue-100/50'
                            }`}>
                            {msg.text}
                          </div>
                          <span className="text-[8px] text-gray-400 mt-1 px-1 font-semibold">{msg.time}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-10 text-gray-400 text-xs font-semibold">No transcript saved for this consultation.</div>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ===================== SIMULATED CONSULTATION ROOM ===================== */}
      {activeCall && (
        <DemoMeetingRoom
          consultationId={activeCall.appointmentId}
          patientName={activeCall.patientName}
          doctorName={doctorDisplayName}
          onComplete={handleMeetingComplete}
          onClose={endCall}
        />
      )}
    </div>
  );
};

export default AppointmentsManagement;
