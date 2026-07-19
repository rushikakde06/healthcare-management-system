/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, Mic, MicOff, Square, Play, X, Volume2, Sparkles, MessageSquare, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

// Declare Web Speech API types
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

interface Window {
  SpeechRecognition: new () => SpeechRecognition;
  webkitSpeechRecognition: new () => SpeechRecognition;
}

declare let window: Window;

interface VoiceMeetingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  consultationId: number;
  patientName: string;
  onSuccess?: () => void;
}

const VoiceMeetingModal: React.FC<VoiceMeetingModalProps> = ({
  open,
  onOpenChange,
  consultationId,
  patientName,
  onSuccess
}) => {
  const { toast } = useToast();
  
  // Recording states: 'idle' | 'recording' | 'processing' | 'success' | 'error'
  const [status, setStatus] = useState<'idle' | 'recording' | 'processing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [language, setLanguage] = useState<string>('mr');
  
  // Success payload from upload
  const [apiResult, setApiResult] = useState<{
    summary: string;
    conversation: Array<{ sequence: number; speaker: string; text: string }>;
  } | null>(null);

  // Web APIs refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Reset states on close/open
  useEffect(() => {
    if (open) {
      setStatus('idle');
      setRecordingSeconds(0);
      setApiResult(null);
      setErrorMessage('');
      setLanguage('mr'); // Default to Marathi on open
    } else {
      cleanupWebApis();
    }
  }, [open]);

  // Recording timer
  useEffect(() => {
    if (status === 'recording') {
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [status]);

  const cleanupWebApis = () => {
    // Stop recording if active
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {}
    }
    // Clear timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
  };

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const startRecording = async () => {
    setStatus('recording');
    audioChunksRef.current = [];

    // Initialize MediaRecorder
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
      setStatus('idle');
      return;
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      setStatus('processing');
      cleanupWebApis();
    } else {
      setStatus('idle');
    }
  };

  const cancelRecording = () => {
    cleanupWebApis();
    setStatus('idle');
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
    const formData = new FormData();
    // Rename standard webm output to match expected audio backend payloads
    formData.append('audio', audioBlob, 'meeting_audio.wav');
    formData.append('language', language);

    try {
      const response = await apiClient.post(`/voice-meeting/${consultationId}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        }
      });

      if (response.data && response.data.success) {
        setApiResult({
          summary: response.data.summary,
          conversation: response.data.conversation || []
        });
        setStatus('success');
        toast({
          title: 'Analysis Complete',
          description: 'Audio processed successfully. Generating AI Prescription...'
        });

        try {
          await apiClient.post(`/prescriptions/generate-ai/${consultationId}`, {});
          toast({
            title: 'AI Prescription Ready',
            description: 'Automatic medicines have been generated based on the transcript.'
          });
        } catch (aiError) {
          console.error('Failed to generate AI prescription:', aiError);
          toast({
            title: 'Prescription Generation Error',
            description: 'Transcript was saved, but failed to automatically generate prescription.',
            variant: 'destructive'
          });
        }

        if (onSuccess) onSuccess();
      } else {
        throw new Error('API returned unsuccessful response');
      }
    } catch (error: any) {
      console.error('Audio upload error:', error);
      const errMsg = error?.response?.data?.detail || error?.response?.data?.message || 'Failed to process audio meeting transcript.';
      setErrorMessage(errMsg);
      setStatus('error');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-white border border-gray-100 rounded-[32px] overflow-hidden p-0 shadow-2xl">
        <DialogHeader className="p-6 bg-gradient-to-b from-slate-50 to-white border-b border-gray-50 flex flex-row items-center justify-between">
          <div>
            <DialogTitle className="text-lg font-black text-gray-900 flex items-center gap-2">
              <Mic className="text-blue-600" size={20} />
              In-Person Consultation Audio Recorder
            </DialogTitle>
            <DialogDescription className="text-gray-400 font-semibold text-xs mt-1">
              Record doctor-patient dialogue for patient {patientName} (ID: #{consultationId})
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="p-8 space-y-6">
          {/* Status: IDLE */}
          {status === 'idle' && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-6">
              <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center animate-pulse shadow-md border border-blue-100">
                <Mic size={36} />
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-bold text-gray-800">Ready to Record</h3>
                <p className="text-xs text-gray-450 max-w-sm">
                  Click the start button to begin recording your consultation session. Keep your microphone close for clear transcripts.
                </p>
              </div>

              {/* Consultation Language Selection */}
              <div className="w-full max-w-sm p-4 bg-emerald-50/40 border border-emerald-100/50 rounded-2xl space-y-2 text-left">
                <Label className="text-[10px] font-black text-emerald-650 uppercase tracking-widest block">Select Consultation Language</Label>
                <Select
                  value={language}
                  onValueChange={(val) => setLanguage(val)}
                >
                  <SelectTrigger className="w-full bg-white border border-gray-200 rounded-xl h-11 px-4 text-sm font-semibold focus:ring-[#22C55E]/20 text-gray-700">
                    <SelectValue placeholder="-- Select Language --" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-gray-150 rounded-xl">
                    <SelectItem value="mr" className="font-semibold text-sm hover:bg-slate-50 cursor-pointer">Marathi (mr)</SelectItem>
                    <SelectItem value="hi" className="font-semibold text-sm hover:bg-slate-50 cursor-pointer">Hindi (hi)</SelectItem>
                    <SelectItem value="en" className="font-semibold text-sm hover:bg-slate-50 cursor-pointer">English (en)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-3">
                <Button 
                  onClick={startRecording}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-2xl h-12 px-6 font-bold flex items-center gap-2 text-sm shadow-lg shadow-blue-105"
                >
                  <Play size={16} /> Start Recording
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => onOpenChange(false)}
                  className="rounded-2xl h-12 px-6 font-bold border-gray-200 text-gray-650 hover:bg-gray-50"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Status: RECORDING */}
          {status === 'recording' && (
            <div className="flex flex-col items-center justify-center py-6 space-y-6">
              {/* Dynamic Sound Wave Animation */}
              <div className="flex items-end justify-center gap-1.5 h-16 w-full">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((val, idx) => (
                  <div 
                    key={idx}
                    className="w-1 bg-red-500 rounded-full animate-pulse"
                    style={{ 
                      height: `${val * 8}px`,
                      animationDelay: `${idx * 0.1}s`,
                      animationDuration: '0.6s'
                    }}
                  />
                ))}
              </div>

              {/* Timer */}
              <div className="text-center space-y-2">
                <span className="text-3xl font-black text-gray-900 font-mono tracking-wider block">
                  {formatTime(recordingSeconds)}
                </span>
                <span className="text-xs text-red-500 font-black uppercase tracking-widest flex items-center justify-center gap-1.5 animate-pulse">
                  <span className="w-2.5 h-2.5 bg-red-500 rounded-full" />
                  Recording Active
                </span>
              </div>

              {/* Stop & Submit and Retake Actions */}
              <div className="flex flex-col gap-3 w-full max-w-md">
                <div className="flex justify-between items-center w-full">
                  <Button 
                    onClick={handleRetakeRecording} 
                    variant="outline" 
                    className="rounded-xl h-11 px-5 font-bold border-yellow-300 text-yellow-600 hover:bg-yellow-50"
                  >
                    Retake
                  </Button>
                  <Button
                    onClick={stopRecording}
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

          {/* Status: PROCESSING (ASR + AI translation) */}
          {status === 'processing' && (
            <div className="flex flex-col items-center justify-center py-10 text-center space-y-6">
              <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
              <div className="space-y-2">
                <h3 className="text-base font-bold text-gray-800">Processing Audio Consultation</h3>
                <p className="text-xs text-gray-450 max-w-sm leading-relaxed">
                  ASR is transcribing and AI is summarizing the dialogue turns. This takes about 5 to 15 seconds. Please wait...
                </p>
              </div>
            </div>
          )}

          {/* Status: ERROR */}
          {status === 'error' && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-6">
              <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center border border-rose-100">
                <AlertCircle size={32} />
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-bold text-gray-800">Upload Processing Failed</h3>
                <p className="text-xs text-rose-600 font-semibold max-w-md bg-rose-50 p-4 rounded-xl border border-rose-100">
                  {errorMessage}
                </p>
              </div>
              <div className="flex gap-3">
                <Button 
                  onClick={startRecording}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-2xl h-12 px-6 font-bold"
                >
                  Retry Recording
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => onOpenChange(false)}
                  className="rounded-2xl h-12 px-6 font-bold border-gray-200 text-gray-650 hover:bg-gray-50"
                >
                  Close
                </Button>
              </div>
            </div>
          )}

          {/* Status: SUCCESS */}
          {status === 'success' && apiResult && (
            <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
              {/* AI Summary card */}
              <div className="bg-emerald-50/30 border border-emerald-100/50 rounded-2xl p-5 space-y-2">
                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-1">
                  <Sparkles size={12} />
                  AI Clinical Consultation Summary
                </span>
                <p className="text-xs font-semibold text-gray-700 leading-relaxed">
                  {apiResult.summary}
                </p>
              </div>

              {/* Dialogue Transcript list */}
              <div className="space-y-4">
                <span className="text-[10px] font-black text-gray-450 uppercase tracking-widest flex items-center gap-1 px-1">
                  <MessageSquare size={12} className="text-blue-500" />
                  Dialogue Transcript Turns ({apiResult.conversation.length})
                </span>

                <div className="space-y-3">
                  {apiResult.conversation.map((turn, idx) => {
                    const isDoctor = turn.speaker.toUpperCase() === 'DOCTOR';
                    return (
                      <div 
                        key={idx}
                        className={`flex gap-3 max-w-[85%] ${isDoctor ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
                      >
                        <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-xs ${
                          isDoctor ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-650'
                        }`}>
                          {isDoctor ? 'Dr' : 'Pt'}
                        </div>
                        <div className={`p-3 rounded-2xl text-xs font-semibold leading-relaxed ${
                          isDoctor 
                            ? 'bg-blue-50/50 border border-blue-100 text-gray-805 rounded-tr-none' 
                            : 'bg-slate-50 border border-gray-100 text-gray-700 rounded-tl-none'
                        }`}>
                          <span className="text-[9px] font-black block uppercase mb-0.5 tracking-wider opacity-60">
                            {turn.speaker}
                          </span>
                          {turn.text}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-end">
                <Button 
                  onClick={() => onOpenChange(false)}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-2xl h-11 px-6 font-bold"
                >
                  Done & Close
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default VoiceMeetingModal;
