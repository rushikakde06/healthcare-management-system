import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, FileText, MessageSquare, Loader2, Clock, Pill, Download, Mic, Sparkles, Bot, Pencil } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/apiClient';
import { useToast } from '@/hooks/use-toast';
import PrescriptionForm, { PrescriptionFormValues } from '@/components/doctor/PrescriptionForm';
import prescriptionApi from '@/api/prescriptionApi';
import { format } from 'date-fns';
import { parseFrequencyToCheckboxes, deriveTimeOfDay, deriveFoodTiming } from '@/lib/utils';

/* ─────────── Types ─────────── */

interface TranscriptEntry {
  id?: number;
  sequence?: number;
  speaker: string;
  text: string;
  time?: string;
}

interface Medicine {
  name: string;
  dose: string;
  duration: string;
  frequency: string;
  time_of_day?: string | null;
  food_timing?: string | null;
  instructions?: string | null;
  frequency_checkboxes?: any;
}

interface Prescription {
  prescription_id: number;
  consultation_id: number;
  doctor_name?: string;
  patient_name?: string;
  diagnosis: string;
  medicines: Medicine[];
  notes: string;
  created_at: string;
  is_ai_draft?: boolean;
  investigations?: string | null;
  reference_nutritionist?: boolean | null;
  reference_physiotherapist?: boolean | null;
  reference_other?: string | null;
  follow_up_date?: string | null;
}

/* ─────────── Component ─────────── */

const ConsultationDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptSummary, setTranscriptSummary] = useState<string | null>(null);
  const [prescription, setPrescription] = useState<Prescription | null>(null);
  const [prescriptionLoading, setPrescriptionLoading] = useState(false);
  const [consultation, setConsultation] = useState<any | null>(null);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);

  const fetchPrescriptionOnly = async () => {
    try {
      const response = await apiClient.get(`/prescriptions/`);
      if (response.data) {
        const allPrescriptions: Prescription[] = response.data.prescriptions || [];
        const existingPrescription = allPrescriptions.find(p => p.consultation_id === Number(id)) || null;
        if (existingPrescription) {
          setPrescription(existingPrescription);
        }
      }
    } catch (err) {
      console.error('Error fetching prescription:', err);
    }
  };

  const handleEditSubmit = async (data: PrescriptionFormValues) => {
    if (!prescription) return;
    setEditSubmitting(true);
    try {
      const payload = {
        diagnosis: data.diagnosis,
        medicines: data.medicines.map(m => ({
          name: m.name,
          dose: m.dose || '',
          frequency: m.frequency || '',
          duration: m.duration || '',
          time_of_day: m.time_of_day || '',
          food_timing: m.food_timing || '',
          instructions: m.instructions || '',
          frequency_checkboxes: parseFrequencyToCheckboxes(m),
        })),
        notes: data.notes || '',
      };
      await prescriptionApi.update(prescription.prescription_id, payload);
      toast({ title: 'Prescription Updated', description: 'Prescription updated successfully.' });
      await fetchPrescriptionOnly();
      setIsEditing(false);
    } catch (error: any) {
      console.error('Update failed', error);
      toast({ 
        title: 'Error', 
        description: error?.response?.data?.message || 'Failed to update prescription.', 
        variant: 'destructive' 
      });
    } finally {
      setEditSubmitting(false);
    }
  };

  /* ─── Download PDF ─── */
  const handleDownload = async () => {
    if (!prescription) return;
    setIsDownloading(true);
    try {
      const response = await apiClient.get(`/prescriptions/download/${prescription.prescription_id}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      
      const patName = consultation?.patientName || prescription?.patient_name || 'Patient';
      const cleanPatientName = patName.replace(/[/\\?%*:|"<>\s]/g, '_');
      const filename = `${cleanPatientName}_Prescription.pdf`;

      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (error) {
      console.error('Error downloading prescription:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  /* ─── Data Fetching ─── */
  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);
      try {
        // Fetch prescriptions and consultation list in parallel
        const [prescriptionsRes, consultationsRes] = await Promise.allSettled([
          apiClient.get(`/prescriptions/`),
          apiClient.get(`/consultations/`)
        ]);

        let existingPrescription: Prescription | null = null;
        if (prescriptionsRes.status === 'fulfilled' && prescriptionsRes.value.data) {
          const allPrescriptions: Prescription[] = prescriptionsRes.value.data.prescriptions || [];
          existingPrescription = allPrescriptions.find(p => p.consultation_id === Number(id)) || null;
          if (existingPrescription) {
            const updatedMedicines = existingPrescription.medicines.map((m: any) => {
              const cb = parseFrequencyToCheckboxes(m);
              return {
                ...m,
                time_of_day: m.time_of_day || deriveTimeOfDay(cb),
                food_timing: m.food_timing || deriveFoodTiming(cb),
                frequency_checkboxes: cb
              };
            });
            const needsUpdate = existingPrescription.medicines.some((m: any, i: number) => {
              const parsed = updatedMedicines[i].frequency_checkboxes;
              if (!m.frequency_checkboxes) return true;
              return JSON.stringify(m.frequency_checkboxes) !== JSON.stringify(parsed);
            });
            if (needsUpdate) {
              existingPrescription.medicines = updatedMedicines;
              prescriptionApi.update(existingPrescription.prescription_id, {
                diagnosis: existingPrescription.diagnosis,
                medicines: updatedMedicines.map((m: any) => ({
                  name: m.name,
                  dose: m.dose || '',
                  frequency: m.frequency || '',
                  duration: m.duration || '',
                  time_of_day: m.time_of_day || '',
                  food_timing: m.food_timing || '',
                  instructions: m.instructions || '',
                  route: m.route || null,
                  frequency_checkboxes: m.frequency_checkboxes
                })),
                notes: existingPrescription.notes
              }).catch(e => console.error('Silent frequency checkboxes update failed:', e));
            }
            setPrescription(existingPrescription);
          }
        }

        // If no existing prescription found, auto-generate one via AI
        if (!existingPrescription) {
          setPrescriptionLoading(true);
          try {
            const aiRes = await apiClient.post(`/prescriptions/generate-ai/${id}`);
            if (aiRes.data?.success) {
              const data = aiRes.data.prescription || aiRes.data;
              const parsedMedicines = (data.medicines || []).map((m: any) => {
                const cb = parseFrequencyToCheckboxes(m);
                return {
                  name: m.name || '',
                  dose: m.dose || '',
                  frequency: m.frequency || '',
                  duration: m.duration || '',
                  time_of_day: m.time_of_day || deriveTimeOfDay(cb),
                  food_timing: m.food_timing || deriveFoodTiming(cb),
                  instructions: m.instructions || '',
                  route: m.route || null,
                  frequency_checkboxes: cb
                };
              });
              
              prescriptionApi.update(data.prescription_id, {
                diagnosis: data.diagnosis || '',
                medicines: parsedMedicines,
                notes: data.notes || ''
              }).catch(e => console.error('Silent AI frequency checkboxes update failed:', e));

              setPrescription({
                prescription_id: data.prescription_id,
                consultation_id: Number(id),
                diagnosis: data.diagnosis || '',
                medicines: parsedMedicines,
                notes: data.notes || '',
                created_at: data.created_at || new Date().toISOString(),
                is_ai_draft: true
              });
            }
          } catch (aiErr) {
            console.warn('AI prescription generation failed:', aiErr);
          } finally {
            setPrescriptionLoading(false);
          }
        }

        if (consultationsRes.status === 'fulfilled' && consultationsRes.value.data) {
          const resData = consultationsRes.value.data;
          const list = Array.isArray(resData)
            ? resData
            : Array.isArray(resData?.data)
              ? resData.data
              : Array.isArray(resData?.consultations)
                ? resData.consultations
                : [];
          const matched = list.find((c: any) => (c.consultation_id ?? c.id) === Number(id));
          if (matched) setConsultation(matched);
        }

        // Fetch voice recording status
        setAudioLoading(true);
        apiClient.get(`/voice-meeting/${id}/recording`, { skipAuthRedirect: true })
          .then(async (res) => {
            if (res.data?.recording_available) {
              try {
                const downloadUrl = res.data.download_url || `/voice-meeting/${id}/recording/download`;
                const downloadRes = await apiClient.get(downloadUrl, {
                  responseType: 'blob'
                });
                const blob = new Blob([downloadRes.data], { type: 'audio/wav' });
                const localUrl = URL.createObjectURL(blob);
                setRecordingUrl(localUrl);
              } catch (downloadErr) {
                console.error('Failed to download recording file blob:', downloadErr);
              }
            }
          })
          .catch(() => {
            // No recording for this consultation — the player stays hidden.
          })
          .finally(() => setAudioLoading(false));

        // ── Transcript ─────────────────────────────────────────────
        // The stored transcript is canonical: every finalized consultation has
        // its turns saved. Voice-meeting and re-split are only fallbacks for
        // consultations recorded through the microphone flow.
        setTranscriptLoading(true);
        try {
          const stored = await apiClient.get(`/transcribe/${id}`, { skipAuthRedirect: true });
          const entries = stored.data?.transcript;

          if (Array.isArray(entries) && entries.length > 0) {
            setTranscript(entries);
          } else {
            const voice = await apiClient.get(`/voice-meeting/${id}/transcript`, { skipAuthRedirect: true });
            if (Array.isArray(voice.data?.transcript) && voice.data.transcript.length > 0) {
              setTranscript(voice.data.transcript);
              setTranscriptSummary(voice.data.summary || null);
            }
          }
        } catch {
          // No transcript for this consultation yet — the panel shows its empty state.
          setTranscript([]);
        } finally {
          setTranscriptLoading(false);
        }

        // ── AI clinical summary ────────────────────────────────────
        try {
          const summaryRes = await apiClient.get(`/consultations/${id}/summary`, { skipAuthRedirect: true });
          if (summaryRes.data?.summary) {
            setTranscriptSummary(summaryRes.data.summary);
          }
        } catch {
          // Summary is optional.
        }


      } catch (err) {
        console.error('Error fetching consultation details:', err);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchDetails();
  }, [id]);

  /* ─── Full-page loading skeleton ─── */
  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center space-y-4">
        <Loader2 className="h-10 w-10 animate-spin text-[#22C55E]" />
        <p className="text-sm font-bold text-gray-500">Loading consultation details...</p>
      </div>
    );
  }

  /* ─── Derived values ─── */
  const typeLower = (consultation?.consultation_type || '').toLowerCase();
  const isInPerson =
    typeLower === 'in_person' ||
    typeLower.includes('offline') ||
    typeLower.includes('in-person') ||
    typeLower.includes('in_person') ||
    typeLower.includes('physical');

  const showAudioRecordingWidget = user?.type === 'doctor' && (recordingUrl || (consultation && isInPerson));

  /* ─── Render ─── */
  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in fade-in duration-500 pb-12">

      {/* ── Header ── */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Button
            variant="ghost"
            className="mb-2 -ml-3 text-gray-500 hover:text-gray-900"
            onClick={() => navigate('/doctor-portal/consultations')}
          >
            <ArrowLeft size={16} className="mr-2" />
            Back to Consultations
          </Button>
          <h2 className="text-3xl font-black tracking-tight text-[#22C55E]">
            Consultation #{id}
          </h2>
          <p className="mt-1 font-semibold text-gray-400">
            Review patient transcript and prescription details
          </p>
        </div>

        {/* Route through to the formatted, printable clinical report. */}
        <Button
          onClick={() => navigate(`/doctor-portal/consultations/${id}/report`)}
          className="gap-2 rounded-xl bg-[#22C55E] px-5 font-bold text-white shadow-lg shadow-emerald-100 hover:bg-emerald-600"
        >
          <FileText size={16} />
          Open Full Report
        </Button>
      </div>

      {/* ── Audio Recording Widget (doctors only / in-person) ── */}
      {showAudioRecordingWidget && (
        <Card className="border-0 shadow-lg shadow-gray-100/40 bg-white rounded-[32px] overflow-hidden mb-6">
          <CardContent className="p-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                <Mic size={22} className={recordingUrl ? 'animate-pulse' : ''} />
              </div>
              <div>
                <h3 className="text-sm font-black text-gray-900">Consultation Audio Recording</h3>
                <p className="text-xs text-gray-400 font-semibold mt-0.5">
                  {audioLoading
                    ? 'Checking for audio file...'
                    : recordingUrl
                      ? 'Play or download the recorded audio file'
                      : 'No audio recording found for this physical consultation'}
                </p>
              </div>
            </div>

            {audioLoading ? (
              <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
                <Loader2 size={16} className="animate-spin text-blue-600" />
                Loading audio...
              </div>
            ) : recordingUrl ? (
              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
                <audio controls src={recordingUrl} className="h-10 w-full sm:w-[320px] rounded-full bg-slate-50 border border-slate-100">
                  Your browser does not support the audio element.
                </audio>
                <a
                  href={recordingUrl}
                  download={`Consultation_${id}_recording.wav`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 rounded-full transition-all flex items-center justify-center shrink-0"
                  title="Download Recording File"
                >
                  <Download size={16} />
                </a>
              </div>
            ) : (
              <div className="text-xs font-bold text-amber-600 bg-amber-50 border border-amber-100/50 px-4 py-2 rounded-full">
                No recording available for this consultation
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Two-Column Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* ── Prescription ── */}
        <Card className="border-0 shadow-xl shadow-gray-100/50 bg-white rounded-[32px] overflow-hidden">
          <CardHeader className="p-6 sm:p-8 border-b border-gray-50 bg-gradient-to-b from-white to-gray-50/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-black text-gray-900 flex flex-wrap items-center gap-2">
                <span>{isEditing ? 'Edit Prescription' : 'Prescription Details'}</span>
                {!isEditing && prescription?.is_ai_draft && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-purple-50 border border-purple-200/60 text-purple-700 text-[10px] font-extrabold uppercase tracking-wider rounded-full whitespace-nowrap shrink-0">
                    <Bot size={12} className="shrink-0 text-purple-600" />
                    AI Draft
                  </span>
                )}
              </CardTitle>
              <CardDescription className="text-gray-400 font-semibold text-xs mt-1">
                {isEditing
                  ? 'Modify medication list and clinical diagnosis for this consultation'
                  : prescription?.is_ai_draft
                    ? 'Auto-generated from the consultation transcript — review before sharing'
                    : 'Medication and clinical notes recorded during the visit'}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isEditing ? (
                <Button
                  onClick={() => setIsEditing(false)}
                  variant="outline"
                  className="rounded-xl border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-700 font-bold gap-2 shadow-sm"
                >
                  Cancel
                </Button>
              ) : (
                <>
                  {prescriptionLoading && (
                    <div className="flex items-center gap-2 text-xs font-bold text-purple-500">
                      <Loader2 size={14} className="animate-spin" />
                      Generating AI prescription…
                    </div>
                  )}
                  {prescription && (
                    <Button
                      onClick={() => setIsEditing(true)}
                      variant="outline"
                      className="rounded-xl border-[#22C55E]/30 text-[#22C55E] hover:bg-green-50 hover:text-emerald-700 font-bold gap-2 shadow-sm"
                    >
                      <Pencil size={14} />
                      
                    </Button>
                  )}
                  {prescription && (
                    <Button
                      onClick={handleDownload}
                      disabled={isDownloading}
                      variant="outline"
                      className="rounded-xl border-blue-200 text-blue-600 hover:bg-blue-50 hover:text-blue-700 font-bold gap-2 shadow-sm"
                    >
                      {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                      {isDownloading ? 'Downloading...' : 'Download PDF'}
                    </Button>
                  )}
                </>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-6 sm:p-8">
            {isEditing && prescription ? (
              <PrescriptionForm
                defaultValues={{
                  diagnosis: prescription.diagnosis,
                  medicines: prescription.medicines.map((m: any) => {
                    const cb = parseFrequencyToCheckboxes(m);
                    return {
                      name: m.name || '',
                      dose: m.dose || '',
                      frequency: m.frequency || '',
                      duration: m.duration || '',
                      time_of_day: m.time_of_day || deriveTimeOfDay(cb),
                      food_timing: m.food_timing || deriveFoodTiming(cb),
                      instructions: m.instructions || '',
                      frequency_checkboxes: cb,
                    };
                  }),
                  notes: prescription.notes || '',
                }}
                isSubmitting={editSubmitting}
                onSubmit={handleEditSubmit}
              />
            ) : prescriptionLoading && !prescription ? (
              <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-purple-50 flex items-center justify-center">
                  <Loader2 className="h-7 w-7 text-purple-500 animate-spin" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-gray-800">Generating AI Prescription…</h4>
                  <p className="text-xs text-gray-400 font-semibold mt-1 max-w-xs">
                    Analyzing the consultation transcript to draft a prescription.
                  </p>
                </div>
              </div>
            ) : prescription ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100/50">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Diagnosis</span>
                    <span className="text-sm font-extrabold text-gray-800">{prescription.diagnosis || 'N/A'}</span>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100/50">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Created At</span>
                    <span className="text-sm font-extrabold text-gray-800 flex items-center gap-1.5">
                      <Clock size={14} className="text-blue-500" />
                      {prescription.created_at ? format(new Date(prescription.created_at), 'MMM dd, yyyy') : 'N/A'}
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-black text-gray-800 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Pill size={14} className="text-[#22C55E]" />
                    Medicines
                  </h4>
                  {prescription.medicines && prescription.medicines.length > 0 ? (
                    <div className="space-y-3">
                      {prescription.medicines.map((med, idx) => (
                        <div key={idx} className="p-4 bg-white border border-gray-100 rounded-2xl shadow-sm flex flex-col gap-2">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <span className="text-sm font-extrabold text-gray-800 block">{med.name}</span>
                              <span className="text-xs font-semibold text-gray-400">{med.dose || 'No dose specified'}</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <span className="px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-bold uppercase tracking-wide">{med.frequency}</span>
                              <span className="px-2.5 py-1 bg-orange-50 text-orange-600 rounded-lg text-[10px] font-bold uppercase tracking-wide">{med.duration}</span>
                            </div>
                          </div>
                          
                          {(med.time_of_day || med.food_timing || med.instructions) && (
                            <div className="pt-2 border-t border-gray-50 flex flex-col gap-1 text-[11px] font-semibold text-gray-500">
                              {med.time_of_day && <div><span className="text-gray-400">Time of Day:</span> {med.time_of_day}</div>}
                              {med.food_timing && <div><span className="text-gray-400">Food Timing:</span> {med.food_timing}</div>}
                              {med.instructions && <div><span className="text-gray-400">Instructions:</span> {med.instructions}</div>}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400 font-medium bg-gray-50 p-4 rounded-2xl">No medicines prescribed.</p>
                  )}
                </div>

                {prescription.investigations && (
                  <div>
                    <h4 className="text-xs font-black text-gray-800 uppercase tracking-widest mb-2">Investigations</h4>
                    <div className="p-4 bg-blue-50/50 border border-blue-100 text-blue-800 text-sm font-medium rounded-2xl mb-4">
                      {prescription.investigations}
                    </div>
                  </div>
                )}

                {prescription.notes && (
                  <div>
                    <h4 className="text-xs font-black text-gray-800 uppercase tracking-widest mb-2">Clinical Notes</h4>
                    <div className="p-4 bg-yellow-50/50 border border-yellow-100 text-yellow-800 text-sm font-medium rounded-2xl">
                      {prescription.notes}
                    </div>
                  </div>
                )}

                {/* Additional prescription metadata fields if present */}
                {(prescription.investigations || prescription.follow_up_date || prescription.reference_nutritionist || prescription.reference_physiotherapist || prescription.reference_other) && (
                  <div className="pt-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {prescription.investigations && (
                      <div className="bg-blue-50/20 p-3.5 rounded-2xl border border-blue-100/50">
                        <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest block mb-1">Investigations Required</span>
                        <span className="text-xs font-semibold text-gray-700 leading-relaxed">{prescription.investigations}</span>
                      </div>
                    )}
                    {prescription.follow_up_date && (
                      <div className="bg-slate-50 p-3.5 rounded-2xl border border-gray-100/50">
                        <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-1">Follow-Up Date</span>
                        <span className="text-xs font-bold text-gray-800">
                          {format(new Date(prescription.follow_up_date), 'MMMM dd, yyyy')}
                        </span>
                      </div>
                    )}
                    {(prescription.reference_nutritionist || prescription.reference_physiotherapist || prescription.reference_other) && (
                      <div className="bg-slate-50 p-3.5 rounded-2xl border border-gray-100/50 md:col-span-2">
                        <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-1.5">Referrals & Recommendations</span>
                        <div className="flex flex-wrap gap-2">
                          {prescription.reference_nutritionist && (
                            <span className="px-2.5 py-1 bg-teal-50 text-teal-700 rounded-lg text-[10px] font-extrabold uppercase border border-teal-150">Nutritionist Referral</span>
                          )}
                          {prescription.reference_physiotherapist && (
                            <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-[10px] font-extrabold uppercase border border-indigo-150">Physiotherapist Referral</span>
                          )}
                          {prescription.reference_other && (
                            <span className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg text-[10px] font-extrabold uppercase">Referral (Other): {prescription.reference_other}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="h-12 w-12 text-gray-200 mb-3" />
                <h3 className="text-lg font-bold text-gray-800">No Prescription Found</h3>
                <p className="text-sm text-gray-400 font-medium max-w-xs mt-1">A prescription has not been generated for this consultation yet.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Transcript ── */}
        {/* Height adapts to content and only scrolls once it gets tall, so an
            empty transcript no longer leaves a 700px void. */}
        <Card className="border-0 shadow-xl shadow-gray-100/50 bg-white rounded-[32px] overflow-hidden flex flex-col max-h-[700px]">
          <CardHeader className="p-6 sm:p-8 border-b border-gray-50 bg-gradient-to-b from-white to-gray-50/20 shrink-0">
            <CardTitle className="text-xl font-black text-gray-900 flex items-center gap-2">
              <MessageSquare className="text-purple-500" size={20} />
              Consultation Transcript
            </CardTitle>
            <CardDescription className="text-gray-400 font-semibold text-xs mt-1">
              AI-split speech-to-text recording — Doctor &amp; Patient turns
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 sm:p-8 flex-1 overflow-y-auto custom-scrollbar">

            {/* Loading state while AI processes the recording */}
            {transcriptLoading ? (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                <div className="relative">
                  <div className="w-16 h-16 rounded-2xl bg-purple-50 flex items-center justify-center">
                    <Loader2 className="h-8 w-8 text-purple-500 animate-spin" />
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-gray-800">Processing Recording…</h4>
                  <p className="text-xs text-gray-400 font-semibold max-w-xs mt-1">
                    AI Scribe is transcribing the recording and splitting Doctor &amp; Patient dialogue. This may take a moment.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* AI Summary pill */}
                {transcriptSummary && (
                  <div className="mb-5 p-4 bg-gradient-to-br from-purple-50 to-indigo-50/50 border border-purple-100 rounded-2xl">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Sparkles size={13} className="text-purple-500" />
                      <span className="text-[10px] font-black text-purple-600 uppercase tracking-widest">AI Summary</span>
                    </div>
                    <p className="text-xs font-semibold text-purple-900 leading-relaxed">{transcriptSummary}</p>
                  </div>
                )}

                {/* Conversation bubbles */}
                {transcript.length > 0 ? (
                  <div className="space-y-4">
                    {transcript
                      .filter(e => e.speaker.toLowerCase().includes('doctor') || e.speaker.toLowerCase().includes('patient'))
                      .map((entry, idx) => {
                        const isDoctor  = entry.speaker.toUpperCase() === 'DOCTOR';
                        const isPatient = entry.speaker.toUpperCase() === 'PATIENT';

                        const alignClass  = isDoctor ? 'ml-auto flex-row-reverse' : 'mr-auto';
                        const bubbleClass = isDoctor
                          ? 'bg-[#22C55E]/10 text-emerald-900 rounded-tl-2xl rounded-br-2xl rounded-bl-2xl'
                          : isPatient
                            ? 'bg-blue-50 text-blue-900 rounded-tr-2xl rounded-br-2xl rounded-bl-2xl'
                            : 'bg-gray-100 text-gray-800 rounded-tr-2xl rounded-br-2xl rounded-bl-2xl';
                        const iconClass   = isDoctor  ? 'bg-[#22C55E] text-white'
                                          : isPatient ? 'bg-blue-500 text-white'
                                          : 'bg-gray-200 text-gray-500';
                        const speakerName = isDoctor ? 'Doctor' : isPatient ? 'Patient' : 'System';
                        const entryKey    = entry.sequence ?? entry.id ?? idx;

                        // Safely format timestamp only when it exists and is parseable
                        let timeLabel = '';
                        if (entry.time) {
                          try {
                            timeLabel = ` • ${format(new Date(entry.time), 'hh:mm a')}`;
                          } catch {
                            // ignore unparseable time
                          }
                        }

                        return (
                          <div key={entryKey} className={`flex items-end gap-2 max-w-[85%] ${alignClass}`}>
                            {!isDoctor && (
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold ${iconClass}`}>
                                {speakerName[0]}
                              </div>
                            )}

                            <div className="flex flex-col gap-1">
                              <span className={`text-[9px] font-black uppercase tracking-widest text-gray-400 ${isDoctor ? 'text-right mr-1' : 'ml-1'}`}>
                                {speakerName}{timeLabel}
                              </span>
                              <div className={`p-4 text-sm font-medium shadow-sm border border-black/5 ${bubbleClass}`}>
                                {entry.text}
                              </div>
                            </div>

                            {isDoctor && (
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold ${iconClass}`}>
                                {speakerName[0]}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 px-6 py-10 text-center">
                    <MessageSquare className="mb-3 h-10 w-10 text-gray-300" />
                    <h3 className="text-base font-bold text-gray-800">No transcript yet</h3>
                    <p className="mt-1 max-w-xs text-sm font-medium text-gray-400">
                      Start a consultation from the appointments screen — the AI scribe
                      records and transcribes it automatically.
                    </p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ConsultationDetails;