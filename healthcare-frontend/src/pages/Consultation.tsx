import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  PhoneOff,
  Mic,
  FileText,
  Download,
  User,
  Stethoscope,
  Clock,
  Copy,
  Play,
  Square,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  Home,
  Syringe,
  Package,
  CalendarDays
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

// Declare Web Speech API types
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface Window {
  SpeechRecognition: new () => SpeechRecognition;
  webkitSpeechRecognition: new () => SpeechRecognition;
}

declare let window: Window;

interface TranscriptMessage {
  id: string;
  speaker: 'patient' | 'doctor';
  message: string;
  timestamp: string;
}

const Consultation = () => {
  const { appointmentId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [recordingStep, setRecordingStep] = useState<'idle' | 'recording' | 'processing' | 'success'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [summary, setSummary] = useState('');
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [appointmentDetails, setAppointmentDetails] = useState<any>(null);
  const [prescription, setPrescription] = useState<any | null>(null);
  const [downloadingPrescriptionId, setDownloadingPrescriptionId] = useState<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch consultation details
  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    const fetchDetails = async () => {
      try {
        const [consultationsRes, patientsRes, prescriptionsRes] = await Promise.all([
          apiClient.get('/consultations/'),
          apiClient.get('/patients/all').catch(() => ({ data: [] })),
          apiClient.get('/prescriptions/').catch(() => ({ data: { prescriptions: [] } }))
        ]);
        const list = consultationsRes.data || [];
        const found = list.find((item: any) => String(item.consultation_id || item.id) === String(appointmentId));
        if (found) {
          const rawPatients = Array.isArray(patientsRes.data)
            ? patientsRes.data
            : Array.isArray(patientsRes.data?.patients)
              ? patientsRes.data.patients
              : Array.isArray(patientsRes.data?.data)
                ? patientsRes.data.data
                : [];
          const patientId = Number(found.patient_id);
          const patient = rawPatients.find((p: any) => Number(p.patient_id || p.id) === patientId);
          if (patient) {
            found.patientName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || patient.name || `Patient #${patientId}`;
            found.pet_type = patient.pet_type || patient.type || 'Pet';
          } else {
            found.patientName = found.patient_name || `Patient #${patientId}`;
            found.pet_type = 'Pet';
          }
          setAppointmentDetails(found);
        }

        const rawPrescriptions = prescriptionsRes.data?.prescriptions || prescriptionsRes.data || [];
        const foundPresc = rawPrescriptions.find((p: any) => String(p.consultation_id) === String(appointmentId));
        if (foundPresc) {
          setPrescription(foundPresc);
        }
      } catch (err) {
        console.error("Failed to fetch consultation details:", err);
      }
    };
    if (appointmentId) {
      fetchDetails();
    }
  }, [appointmentId, user, navigate]);

  const handleDownloadPrescription = async () => {
    if (!prescription) return;
    setDownloadingPrescriptionId(prescription.prescription_id);
    try {
      const response = await apiClient.get(`/prescriptions/download/${prescription.prescription_id}`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      
      const patName = appointmentDetails?.patientName || 'Patient';
      const cleanPatientName = patName.replace(/[/\\?%*:|"<>\s]/g, '_');
      const filename = `${cleanPatientName}_Prescription.pdf`;

      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: 'Success',
        description: 'Prescription downloaded successfully.',
      });
    } catch (error) {
      console.error('Error downloading prescription:', error);
      toast({
        title: 'Error',
        description: 'Failed to download prescription PDF.',
        variant: 'destructive',
      });
    } finally {
      setDownloadingPrescriptionId(null);
    }
  };

  // Recording Timer
  useEffect(() => {
    if (recordingStep === 'recording') {
      timerRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [recordingStep]);

  const startRecording = async () => {
    setTranscript([]);
    setSummary('');
    audioChunksRef.current = [];
    setRecordingSeconds(0);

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
      setRecordingStep('recording');
    } catch (err) {
      console.error('Microphone initialization failed:', err);
      toast({
        title: 'Microphone Error',
        description: 'Could not access microphone. Please check permissions.',
        variant: 'destructive'
      });
      setRecordingStep('idle');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setRecordingStep('processing');
    }
  };

  const handleAudioUpload = async (audioBlob: Blob) => {
    setIsUploading(true);
    const formData = new FormData();
    formData.append('audio', audioBlob, 'consultation_audio.wav');

    try {
      const response = await apiClient.post(`/voice-meeting/${appointmentId}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        }
      });

      if (response.data && response.data.success) {
        const mappedConversation = (response.data.conversation || []).map((turn: any) => ({
          id: turn.db_id?.toString() || Date.now().toString(),
          speaker: turn.speaker.toLowerCase() === 'doctor' ? 'doctor' : 'patient',
          message: turn.text,
          timestamp: new Date().toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit' })
        }));
        setTranscript(mappedConversation);
        setSummary(response.data.summary || '');
        setRecordingStep('success');
        toast({
          title: 'Analysis Complete',
          description: 'Consultation audio processed successfully.'
        });
      } else {
        throw new Error('API response unsuccessful');
      }
    } catch (error: any) {
      console.error('Audio upload error:', error);
      const errMsg = error?.response?.data?.detail || error?.response?.data?.message || 'Failed to process audio consultation.';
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

  const formatTimer = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const patientDisplay = appointmentDetails
    ? `${appointmentDetails.patientName || 'Patient'} · ${appointmentDetails.pet_type || 'Pet'}`
    : 'Patient · Pet';

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 text-sans flex flex-col">
      {/* Header */}
      <header className="bg-[#0D9488] text-white py-4 px-6 flex items-center justify-between sticky top-0 z-50 shadow-sm shrink-0">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="text-white hover:bg-teal-700/50 rounded-full h-10 w-10 shrink-0"
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <div className="text-left">
            <h1 className="text-lg font-bold tracking-tight">Consultation</h1>
            <p className="text-teal-100 text-xs font-semibold">{patientDisplay}</p>
          </div>
        </div>
        <div className="flex items-center justify-center h-10 w-10 rounded-full bg-teal-700/30 text-white border border-teal-400/20 shrink-0">
          <CalendarDays size={18} />
        </div>
      </header>

      {/* Main Body content */}
      <div className="flex-1 w-full max-w-md mx-auto px-4 py-6 space-y-6">
        <div className="w-full">
          <Select defaultValue="Follow-up Visit">
            <SelectTrigger className="w-full h-12 bg-white rounded-2xl border-gray-200 font-semibold text-gray-700 shadow-sm">
              <SelectValue placeholder="Select Visit Type" />
            </SelectTrigger>
            <SelectContent className="bg-white rounded-xl">
              <SelectItem value="Follow-up Visit">Follow-up Visit</SelectItem>
              <SelectItem value="Routine Check-up">Routine Check-up</SelectItem>
              <SelectItem value="New Consultation">New Consultation</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* AI Voice Consultation Card */}
        <div className={`w-full bg-white rounded-[32px] p-6 border ${recordingStep === 'recording' ? 'border-red-500' : 'border-gray-200'} shadow-sm flex flex-col items-center justify-between min-h-[380px] relative`}>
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

          {/* Card Header */}
          <div className="w-full flex justify-between items-center mb-6 shrink-0">
            <div className="flex items-center gap-2">
              <Mic className="text-teal-600 h-5 w-5" />
              <span className="font-extrabold text-sm text-gray-800">AI Voice Consultation</span>
            </div>
            {recordingStep === 'recording' ? (
              <span className="bg-red-500 text-white font-black uppercase text-[9px] tracking-wider rounded-full px-3 py-1 flex items-center gap-1.5 animate-pulse">
                <span className="h-1.5 w-1.5 bg-white rounded-full"></span>
                Live Rec
              </span>
            ) : (
              <span className="bg-teal-50 text-teal-600 border border-teal-100 font-black uppercase text-[9px] tracking-wider rounded-full px-3 py-1 flex items-center gap-1">
                AI Powered
              </span>
            )}
          </div>

          {/* Center Content */}
          <div className="flex-1 flex flex-col items-center justify-center my-4 w-full">
            {recordingStep === 'processing' || isUploading ? (
              <div className="flex flex-col items-center justify-center text-center space-y-4">
                <div className="relative flex items-center justify-center">
                  <div className="w-24 h-24 rounded-full bg-teal-50 flex items-center justify-center border border-teal-100">
                    <Loader2 className="h-10 w-10 animate-spin text-teal-600" />
                  </div>
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-gray-850">AI Processing Consultation...</h3>
                  <p className="text-[11px] font-semibold text-gray-400 max-w-[240px]">
                    Diarizing speakers & generating clinical summary (5–10 sec)
                  </p>
                </div>
              </div>
            ) : recordingStep === 'recording' ? (
              <div className="flex flex-col items-center justify-center text-center space-y-5">
                <div className="relative flex items-center justify-center">
                  <span className="absolute inline-flex h-28 w-28 animate-ping rounded-full bg-red-400 opacity-20"></span>
                  <span className="absolute inline-flex h-24 w-24 animate-pulse rounded-full bg-red-500 opacity-30"></span>
                  <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full bg-red-500 text-white shadow-lg">
                    <Mic className="h-8 w-8 animate-bounce" />
                  </div>
                </div>

                {/* Sound waves animation */}
                <div className="flex justify-center items-center gap-1 h-8">
                  {[1, 2, 3, 4, 5, 6, 7].map((bar) => (
                    <div
                      key={bar}
                      className="w-1 rounded-full bg-red-500 soundbar"
                      style={{ animationDelay: `${bar * 0.15}s` }}
                    />
                  ))}
                </div>

                <div className="space-y-1">
                  <div className="text-3xl font-black text-red-500 tracking-wider font-mono">
                    {formatTimer(recordingSeconds)}
                  </div>
                  <div className="text-xs text-red-550 font-bold uppercase tracking-wider animate-pulse">
                    Listening to your dictation...
                  </div>
                </div>
              </div>
            ) : recordingStep === 'success' ? (
              <div className="flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-sm">
                  <CheckCircle2 className="h-10 w-10" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-gray-850">Consultation Transcribed</h3>
                  <p className="text-[11px] font-semibold text-gray-400 max-w-[240px]">
                    Review the AI summary and speaker turns below.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center space-y-4">
                <button
                  onClick={startRecording}
                  className="w-20 h-20 rounded-full bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center shadow-sm hover:scale-105 active:scale-95 transition-all duration-200"
                >
                  <Mic className="h-9 w-9" />
                </button>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-gray-850">AI Voice Consultation</h3>
                  <p className="text-[11px] font-semibold text-gray-400">
                    Click start to begin recording...
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer Action Button in Card */}
          <div className="w-full mt-6 shrink-0 flex justify-center">
            {recordingStep === 'recording' ? (
              <Button
                onClick={stopRecording}
                className="w-full max-w-[260px] h-12 bg-red-500 hover:bg-red-650 text-white rounded-full font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all active:scale-98"
              >
                <Square size={14} fill="white" />
                Stop & Transcribe
              </Button>
            ) : recordingStep === 'processing' || isUploading ? (
              <Button
                disabled
                className="w-full max-w-[260px] h-12 bg-gray-200 text-gray-400 rounded-full font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <Loader2 size={14} className="animate-spin" />
                Processing...
              </Button>
            ) : (
              <Button
                onClick={startRecording}
                className="w-full max-w-[260px] h-12 bg-teal-500 hover:bg-teal-600 text-white rounded-full font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all active:scale-98"
              >
                <Mic size={14} />
                Start Recording
              </Button>
            )}
          </div>
        </div>

        {/* API Response Display: Transcript & Summary */}
        {recordingStep === 'success' && (
          <div className="space-y-6 w-full animate-in fade-in duration-305">
            {summary && (
              <div className="bg-emerald-50/40 border border-emerald-100/50 rounded-3xl p-5 space-y-2">
                <span className="text-[10px] font-black text-emerald-650 uppercase tracking-widest block">AI Summary Assessment</span>
                <p className="text-xs font-semibold text-gray-700 leading-relaxed">
                  {summary}
                </p>
              </div>
            )}

            <div className="space-y-3">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Recorded Conversation Flow</span>
              <div className="bg-white border border-gray-200 rounded-[32px] p-5 space-y-4 max-h-[300px] overflow-y-auto custom-scrollbar shadow-sm">
                {transcript.length > 0 ? (
                  transcript.map((msg) => (
                    <div key={msg.id} className={`flex flex-col ${msg.speaker === 'doctor' ? 'items-end' : 'items-start'}`}>
                      <div className="flex items-center gap-1 mb-0.5">
                        <span className={`text-[9px] font-black uppercase tracking-wider ${msg.speaker === 'doctor' ? 'text-teal-600' : 'text-gray-500'}`}>
                          {msg.speaker === 'doctor' ? 'Doctor' : 'Patient'}
                        </span>
                      </div>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs font-medium leading-relaxed ${msg.speaker === 'doctor'
                          ? 'bg-teal-50 text-teal-950 border border-teal-100/50 rounded-tr-none'
                          : 'bg-gray-50 text-gray-800 border border-gray-100 rounded-tl-none'
                        }`}>
                        {msg.message}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-gray-400 text-xs italic font-medium">
                    No turns detected in the conversation.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex gap-4 pt-4 pb-12 shrink-0">
          <Button
            variant="outline"
            onClick={() => navigate(-1)}
            className="w-1/2 h-12 bg-white hover:bg-gray-50 border border-gray-250 text-gray-750 font-bold rounded-2xl shadow-sm"
          >
            Cancel
          </Button>
          {prescription ? (
            <Button
              onClick={handleDownloadPrescription}
              disabled={downloadingPrescriptionId === prescription.prescription_id}
              className="w-1/2 h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all shadow-md active:scale-98"
            >
              {downloadingPrescriptionId === prescription.prescription_id ? (
                <Loader2 size={16} className="h-4 w-4 animate-spin" />
              ) : (
                <Download size={16} />
              )}
              <span>Download Prescription</span>
            </Button>
          ) : (
            <Button
              disabled={recordingStep !== 'success'}
              onClick={() => navigate(`/doctor-portal/prescriptions/create/${appointmentId}`)}
              className={`w-1/2 h-12 font-bold rounded-2xl flex items-center justify-center gap-2 transition-all ${recordingStep === 'success'
                  ? 'bg-teal-500 hover:bg-teal-600 text-white shadow-md active:scale-98'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
            >
              <FileText size={16} />
              Create Prescription
            </Button>
          )}
        </div>
      </div>

      {/* Bottom Navigation Tabs */}
      <footer className="fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-gray-100 flex items-center justify-around z-50">
        <button
          onClick={() => navigate('/doctor-portal')}
          className="flex flex-col items-center justify-center text-gray-400 hover:text-teal-650 transition-colors"
        >
          <Home size={20} />
          <span className="text-[10px] font-bold mt-1">Home</span>
        </button>
        <button
          onClick={() => navigate('/doctor-portal/appointments')}
          className="flex flex-col items-center justify-center text-gray-400 hover:text-teal-650 transition-colors"
        >
          <CalendarDays size={20} />
          <span className="text-[10px] font-bold mt-1">Consult.</span>
        </button>
        <button
          onClick={() => navigate('/doctor-portal/patients')}
          className="flex flex-col items-center justify-center text-teal-600 transition-colors"
        >
          <User size={20} className="text-teal-600" />
          <span className="text-[10px] font-bold mt-1 text-teal-650">Patients</span>
        </button>
        <button
          onClick={() => navigate('/doctor-portal/vaccines')}
          className="flex flex-col items-center justify-center text-gray-400 hover:text-teal-650 transition-colors"
        >
          <Syringe size={20} />
          <span className="text-[10px] font-bold mt-1">Vaccines</span>
        </button>
        <button
          onClick={() => navigate('/doctor-portal/inventory')}
          className="flex flex-col items-center justify-center text-gray-400 hover:text-teal-650 transition-colors"
        >
          <Package size={20} />
          <span className="text-[10px] font-bold mt-1">Inventory</span>
        </button>
        <button
          onClick={() => navigate('/doctor-portal/profile')}
          className="flex flex-col items-center justify-center text-gray-400 hover:text-teal-650 transition-colors"
        >
          <User size={20} />
          <span className="text-[10px] font-bold mt-1">Profile</span>
        </button>
      </footer>
    </div>
  );
};

export default Consultation;