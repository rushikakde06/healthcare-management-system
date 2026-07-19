/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Video,
  Loader2,
  ClipboardPlus,
  FileText,
  Activity,
  User,
  ExternalLink,
  ChevronRight,
  Mic,
  PhoneOff,
  Download
} from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';
import VoiceMeetingModal from '@/components/doctor/VoiceMeetingModal';
// import ReportUploadModal from '@/components/doctor/ReportUploadModal';
import CreateTemplateBuilder from '@/pages/doctor/CreateTemplateBuilder';
import DemoMeetingRoom from './DemoMeetingRoom';

/* ---------------- Types ---------------- */

interface Consultation {
  consultation_id: number;
  patient_id: number;
  doctor_id: number;
  scheduled_at: string;
  status: string;
  consultation_type: string;
  notes: string;
  created_at: string;
  jitsi_url?: string;
  patientName?: string;
  patientUHID?: string;
}

const STATUS_TABS = ['All', 'Confirmed', 'Pending', 'Completed', 'Cancelled'];

const CONFIRMED_STATUSES = new Set(['confirmed', 'approved', 'scheduled']);

const ConsultationsManagement: React.FC = () => {
  const { user } = useAuth();
  const doctorDisplayName = user?.name || 'Doctor';
  const { toast } = useToast();
  const navigate = useNavigate();

  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConsultation, setSelectedConsultation] = useState<Consultation | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [actionLoading, setActionLoading] = useState<Record<number, 'approve' | 'reject' | null>>({});
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [downloadingPrescriptionId, setDownloadingPrescriptionId] = useState<number | null>(null);
  
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceConsultationId, setVoiceConsultationId] = useState<number | null>(null);
  const [voicePatientName, setVoicePatientName] = useState('');

  // Inline Video Call State
  const [activeCall, setActiveCall] = useState<{ url: string; patientName: string; consultationId: number } | null>(null);
  const endCall = useCallback(() => {
    setActiveCall(null);
  }, []);

  /**
   * The meeting room finalizes the consultation itself, so this only refreshes
   * the list. Previously ending a call here did nothing at all — the status was
   * never advanced.
   */
  const handleMeetingComplete = useCallback((result: { status?: string } | null) => {
    if (result) {
      void fetchConsultations();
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
  }, []);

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

  const formatTimeStr = (dateStr: string) => {
    const d = parseDateSafe(dateStr);
    if (d.getTime() === 0) return dateStr || 'TBD';
    return format(d, 'hh:mm a');
  };

  const formatDateStr = (dateStr: string) => {
    const d = parseDateSafe(dateStr);
    if (d.getTime() === 0) return dateStr || 'TBD';
    return format(d, 'yyyy-MM-dd');
  };

  const getVisitTypeLabel = (type?: string) => {
    const normalized = (type || '').toLowerCase().trim();
    if (normalized.includes('offline') || normalized.includes('in-person') || normalized.includes('physical') || normalized === 'inperson' || normalized.includes('in_person')) {
      return 'In Person';
    }
    return 'On Video Call';
  };

  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (CONFIRMED_STATUSES.has(s)) {
      return (
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">
          Confirmed
        </Badge>
      );
    }
    if (s === 'pending') {
      return (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">
          Pending
        </Badge>
      );
    }
    if (s === 'completed') {
      return (
        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">
          Completed
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">
        Cancelled
      </Badge>
    );
  };

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token') || localStorage.getItem('access_token');
    return token ? { Authorization: `Bearer ${token}` } : undefined;
  };

  /* ---------------- API Fetch & Mapping ---------------- */

  const fetchConsultations = useCallback(async () => {
    setLoading(true);
    try {
      const [consultationsRes, patientsRes, prescriptionsRes] = await Promise.all([
        apiClient.get('/consultations/', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/patients/all', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/prescriptions/', { skipAuthRedirect: true }).catch(() => ({ data: { prescriptions: [] } }))
      ]);

      const rawConsultations = Array.isArray(consultationsRes.data) ? consultationsRes.data : [];
      const rawPrescriptions = prescriptionsRes.data?.prescriptions || prescriptionsRes.data || [];
      setPrescriptions(Array.isArray(rawPrescriptions) ? rawPrescriptions : []);
      const rawPatients = Array.isArray(patientsRes.data)
        ? patientsRes.data
        : Array.isArray(patientsRes.data?.patients)
          ? patientsRes.data.patients
          : Array.isArray(patientsRes.data?.data)
            ? patientsRes.data.data
            : [];

      // Map patients for fast lookup
      const patientMap: Record<number, any> = {};
      rawPatients.forEach((p: any) => {
        const id = Number(p.patient_id || p.id);
        if (id) {
          patientMap[id] = p;
        }
      });

      // Map patient details into consultations
      const mappedConsultations: Consultation[] = rawConsultations.map((c: any) => {
        const patientId = Number(c.patient_id);
        const patient = patientMap[patientId];
        const patientFullName = patient
          ? `${patient.first_name || ''} ${patient.last_name || ''}`.trim()
          : '';
        return { 
          ...c,
          patientName: c.patient_name || patientFullName || patient?.name || `Patient #${patientId}`,
          patientUHID: patient?.abha_number || patient?.uhid || String(patientId)
        };
      });

      // Sort: Latest created should be at top
      mappedConsultations.sort((a, b) => {
        const timeA = parseDateSafe(a.created_at || a.scheduled_at).getTime();
        const timeB = parseDateSafe(b.created_at || b.scheduled_at).getTime();
        if (timeB !== timeA) return timeB - timeA;
        return b.consultation_id - a.consultation_id;
      });

      setConsultations(mappedConsultations);
    } catch (error) {
      console.error('Failed to load consultations:', error);
      toast({
        title: 'Load Error',
        description: 'Could not retrieve consultations. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  }, [toast, parseDateSafe]);

  useEffect(() => {
    fetchConsultations();
  }, [fetchConsultations]);

  /* ---------------- Actions ---------------- */

  const handleApprove = async (id: number) => {
    setActionLoading(prev => ({ ...prev, [id]: 'approve' }));
    try {
      await apiClient.post(`/consultations/${id}/approve`, {}, { headers: getAuthHeaders() });
      toast({
        title: 'Consultation Approved',
        description: 'The consultation has been successfully approved.'
      });
      // Refresh list
      fetchConsultations();
    } catch (error) {
      console.error('Approval failed:', error);
      toast({
        title: 'Action Failed',
        description: 'Failed to approve consultation. Fallback to updating local state.',
        variant: 'destructive'
      });
      // Fallback local update
      setConsultations(prev => prev.map(c => c.consultation_id === id ? { ...c, status: 'confirmed' } : c));
    } finally {
      setActionLoading(prev => ({ ...prev, [id]: null }));
    }
  };

  const handleReject = async (id: number) => {
    setActionLoading(prev => ({ ...prev, [id]: 'reject' }));
    try {
      await apiClient.post(`/consultations/${id}/reject`, {}, { headers: getAuthHeaders() });
      toast({
        title: 'Consultation Rejected',
        description: 'The consultation has been successfully rejected.'
      });
      fetchConsultations();
    } catch (error) {
      console.error('Rejection failed:', error);
      toast({
        title: 'Action Failed',
        description: 'Failed to reject consultation. Fallback to updating local state.',
        variant: 'destructive'
      });
      setConsultations(prev => prev.map(c => c.consultation_id === id ? { ...c, status: 'cancelled' } : c));
    } finally {
      setActionLoading(prev => ({ ...prev, [id]: null }));
    }
  };

  const getPrescriptionForConsultation = (consultationId: number) => {
    return prescriptions.find((p: any) => p.consultation_id === consultationId);
  };

  const handleDownloadPrescription = async (prescriptionId: number, patientName: string) => {
    setDownloadingPrescriptionId(prescriptionId);
    try {
      const response = await apiClient.get(`/prescriptions/download/${prescriptionId}`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      
      const cleanPatientName = patientName.replace(/[/\\?%*:|"<>\s]/g, '_');
      const filename = `${cleanPatientName}_Prescription.pdf`;

      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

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

  const openMeeting = (c: Consultation) => {
    setActiveCall({
      url: '',
      patientName: c.patientName || `Patient #${c.patient_id}`,
      consultationId: c.consultation_id
    });
  };

  const filteredConsultations = useMemo(() => {
    return consultations.filter(c => {
      // 1. Status tab filter
      const s = c.status.toLowerCase();
      if (activeTab === 'Confirmed') {
        if (!CONFIRMED_STATUSES.has(s)) return false;
      } else if (activeTab === 'Pending') {
        if (s !== 'pending') return false;
      } else if (activeTab === 'Completed') {
        if (s !== 'completed') return false;
      } else if (activeTab === 'Cancelled') {
        if (s !== 'cancelled' && s !== 'rejected') return false;
      }

      // 2. Search query filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const idMatch = String(c.consultation_id).includes(query);
        const nameMatch = (c.patientName || '').toLowerCase().includes(query);
        const noteMatch = (c.notes || '').toLowerCase().includes(query);
        return idMatch || nameMatch || noteMatch;
      }

      return true;
    });
  }, [consultations, activeTab, searchQuery]);

  const patientHistory = useMemo(() => {
    if (!selectedConsultation) return [];
    return consultations.filter(
      c => c.patient_id === selectedConsultation.patient_id
    );
  }, [selectedConsultation, consultations]);

  const uniquePatients = useMemo(() => {
    const map = new Map<number, { patient_id: number, patientName: string, latestConsultation: string, consultationCount: number }>();
    
    filteredConsultations.forEach(c => {
      if (!map.has(c.patient_id)) {
        map.set(c.patient_id, {
          patient_id: c.patient_id,
          patientName: c.patientName || `Patient #${c.patient_id}`,
          latestConsultation: c.scheduled_at || c.created_at,
          consultationCount: 0
        });
      }
      const p = map.get(c.patient_id)!;
      p.consultationCount += 1;
      
      const currentLatest = new Date(p.latestConsultation || 0).getTime();
      const thisDate = new Date(c.scheduled_at || c.created_at || 0).getTime();
      if (thisDate > currentLatest) {
        p.latestConsultation = c.scheduled_at || c.created_at;
      }
    });
    
    return Array.from(map.values()).sort((a, b) => new Date(b.latestConsultation || 0).getTime() - new Date(a.latestConsultation || 0).getTime());
  }, [filteredConsultations]);

  /* ---------------- Rendering ---------------- */

  const renderActions = (c: Consultation) => {
    const s = c.status.toLowerCase();
    const loadingState = actionLoading[c.consultation_id];

    if (s === 'pending') {
      return (
        <div className="flex gap-2 justify-end">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={Boolean(loadingState)}
                  onClick={() => handleApprove(c.consultation_id)}
                  className="h-10 w-10 rounded-xl border border-green-100 bg-green-50 text-green-600 hover:bg-green-100 transition-all shadow-sm flex items-center justify-center"
                  title="Approve Consultation"
                  aria-label="Approve consultation"
                >
                  {loadingState === 'approve' ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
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
                  disabled={Boolean(loadingState)}
                  onClick={() => handleReject(c.consultation_id)}
                  className="h-10 w-10 rounded-xl border border-red-100 bg-red-50 text-red-600 hover:bg-red-100 transition-all shadow-sm flex items-center justify-center"
                  title="Reject Consultation"
                  aria-label="Reject consultation"
                >
                  {loadingState === 'reject' ? <Loader2 className="h-5 w-5 animate-spin" /> : <XCircle className="h-5 w-5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Reject Consultation</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      );
    }

    if (CONFIRMED_STATUSES.has(s)) {
      const isOffline = getVisitTypeLabel(c.consultation_type) === 'In Person';
      const presc = getPrescriptionForConsultation(c.consultation_id);
      return (
        <div className="flex gap-2 justify-end">
          {presc && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleDownloadPrescription(presc.prescription_id, c.patientName || 'Patient')}
              disabled={downloadingPrescriptionId === presc.prescription_id}
              className="h-10 px-4 rounded-xl border border-emerald-100 text-emerald-600 hover:bg-emerald-50 font-black flex items-center gap-1.5"
              title="Download Prescription"
            >
              {downloadingPrescriptionId === presc.prescription_id ? (
                <Loader2 size={16} className="animate-spin text-emerald-600" />
              ) : (
                <Download size={16} />
              )}
              <span>Rx Download</span>
            </Button>
          )}
          {!isOffline && c.jitsi_url && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openMeeting(c)}
              className="h-10 px-4 rounded-xl border border-green-100 text-[#22C55E] hover:bg-green-50 font-black flex items-center gap-1.5"
              title="Join Video Consultation"
            >
              <Video size={16} />
              <span>Meet</span>
            </Button>
          )}
          {isOffline && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setVoiceConsultationId(c.consultation_id);
                setVoicePatientName(c.patientName || `Patient #${c.patient_id}`);
                setVoiceModalOpen(true);
              }}
              className="h-10 px-4 rounded-xl border border-blue-100 text-blue-600 hover:bg-blue-50 font-black flex items-center gap-1.5"
              title="Record Voice Session"
            >
              <Mic size={16} />
              <span>Record</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              navigate('/doctor-portal/consultations/' + c.consultation_id);
            }}
            className="h-10 px-4 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-all shadow-sm font-bold"
          >
            View
          </Button>
        </div>
      );
    }



    return (
      <div className="flex gap-2 justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            navigate('/doctor-portal/consultations/' + c.consultation_id);
          }}
          className="h-10 px-4 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-all shadow-sm font-bold"
        >
          View
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-2">
        <div>
          <h2 className="text-4xl font-black text-[#22C55E] tracking-tight">
            Consultations
          </h2>
          <p className="text-gray-400 font-semibold mt-1">
            History and status of all telehealth and clinical consultations
          </p>
        </div>
        <div className="relative w-full md:w-[350px] group pt-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#22C55E] transition-colors mt-[2px]" size={18} />
          <Input
            placeholder="Search patient, ID, or notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 pr-4 h-12 bg-white border border-gray-100 rounded-full shadow-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#22C55E]/20 transition-all font-medium text-sm w-full"
          />
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-gray-150/50 p-1 rounded-2xl border border-gray-200/50 flex h-auto gap-1 w-max">
            {STATUS_TABS.map((tab) => (
              <TabsTrigger
                key={tab}
                value={tab}
                className="rounded-xl px-4 py-2 text-xs font-bold text-gray-500 data-[state=active]:bg-white data-[state=active]:text-gray-850 data-[state=active]:shadow-sm transition-all"
              >
                {tab}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {selectedConsultation ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start animate-fade-in">
          {/* Left Column: Consultations List */}
          <div className="xl:col-span-5">
            <Card className="border-0 shadow-xl shadow-gray-100/50 bg-white rounded-[32px] overflow-hidden">
              <CardHeader className="p-6 border-b border-gray-50 bg-gradient-to-b from-white to-gray-50/20">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg font-black text-gray-900 flex items-center gap-2">
                        <Activity className="text-[#22C55E]" size={20} />
                        Consultations
                      </CardTitle>
                    </div>
                    <span className="text-[10px] font-black text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      {filteredConsultations.length} Visits
                    </span>
                  </div>

                  <div className="relative group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#22C55E] transition-colors" size={16} />
                    <Input
                      placeholder="Search patient, ID, or notes..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-12 pr-4 h-11 bg-gray-50 border-transparent rounded-2xl focus:bg-white focus:ring-2 focus:ring-[#22C55E]/10 transition-all font-medium text-xs"
                    />
                  </div>

                  <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full overflow-x-auto">
                    <TabsList className="bg-gray-50/80 p-0.5 rounded-xl min-w-max w-full">
                      {STATUS_TABS.map(tab => (
                        <TabsTrigger
                          key={tab}
                          value={tab}
                          className="rounded-lg font-black text-[10px] px-2 py-1.5 data-[state=active]:bg-white data-[state=active]:text-[#22C55E] data-[state=active]:shadow-sm flex-1 text-center"
                        >
                          {tab}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </div>
              </CardHeader>

              <CardContent className="p-6 max-h-[70vh] overflow-y-auto custom-scrollbar space-y-3">
                {loading ? (
                  <div className="h-40 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="h-8 w-8 animate-spin text-[#22C55E]" />
                    <span className="text-xs font-semibold text-gray-400">Loading consultations...</span>
                  </div>
                ) : filteredConsultations.length === 0 ? (
                  <div className="h-40 flex flex-col items-center justify-center gap-2 text-center">
                    <Activity className="h-10 w-10 text-gray-300" />
                    <span className="text-xs font-bold text-gray-500">No consultations found</span>
                  </div>
                ) : (
                  filteredConsultations.map((c) => {
                    const isSelected = selectedConsultation.consultation_id === c.consultation_id;
                    return (
                      <div
                        key={c.consultation_id}
                        onClick={() => navigate('/doctor-portal/consultations/' + c.consultation_id)}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2 ${
                          isSelected
                            ? 'bg-emerald-50/40 border-emerald-300 shadow-sm ring-1 ring-emerald-300'
                            : 'bg-gray-50/50 border-gray-100 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-xs font-extrabold text-gray-850 block">
                              {c.patientName}
                            </span>
                            <span className="text-[9px] font-semibold text-gray-400 block mt-0.5">
                              ID: {c.patientUHID}
                            </span>
                          </div>
                          <span className="text-[10px] font-black text-[#22C55E]">
                            #{c.consultation_id}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[10px] text-gray-400 font-semibold mt-1">
                          <span className="flex items-center gap-1">
                            <CalendarIcon size={10} className="text-[#22C55E]" />
                            {formatDateStr(c.scheduled_at)}
                          </span>
                          <span className="bg-gray-100 px-2 py-0.5 rounded text-[9px] text-gray-650 font-bold uppercase tracking-wider">
                            {getVisitTypeLabel(c.consultation_type)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Selected Consultation Details */}
          <div className="xl:col-span-7">
            <Card className="border-0 shadow-xl shadow-gray-100/50 bg-white rounded-[32px] overflow-hidden">
              <CardHeader className="p-6 sm:p-8 border-b border-gray-50 bg-gradient-to-b from-white to-gray-50/20">
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="text-xl font-black text-gray-900 flex items-center gap-2">
                      <Activity className="text-[#22C55E]" size={20} />
                      Consultation Details
                    </CardTitle>
                    <CardDescription className="text-gray-400 font-semibold text-xs mt-1">
                      Complete metadata and details for Consultation #{selectedConsultation.consultation_id}
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedConsultation(null)}
                    className="rounded-full h-8 px-3 text-gray-400 hover:text-gray-700 hover:bg-gray-100 font-extrabold text-xs"
                  >
                    Close Details
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100/50">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Patient</span>
                    <div className="flex items-center gap-2 mt-1">
                      <User size={16} className="text-[#22C55E]" />
                      <span className="text-sm font-extrabold text-gray-800">{selectedConsultation.patientName}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-gray-400 block mt-0.5">ID: {selectedConsultation.patientUHID}</span>
                  </div>

                  <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100/50">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Visit Type</span>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-gray-700">{getVisitTypeLabel(selectedConsultation.consultation_type)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100/50 space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-gray-400 uppercase tracking-wider">Scheduled For:</span>
                    <span className="font-extrabold text-gray-800 flex items-center gap-1">
                      <CalendarIcon size={12} className="text-[#22C55E]" />
                      {formatDateStr(selectedConsultation.scheduled_at)} ┬╖ {formatTimeStr(selectedConsultation.scheduled_at)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-gray-400 uppercase tracking-wider">Created On:</span>
                    <span className="font-semibold text-gray-600">
                      {formatDateStr(selectedConsultation.created_at)} ┬╖ {formatTimeStr(selectedConsultation.created_at)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Clinical Notes / Complaint</span>
                  <div className="bg-slate-50 border border-gray-100 rounded-2xl p-4 text-xs font-semibold text-gray-750 leading-relaxed max-h-32 overflow-y-auto">
                    {selectedConsultation.notes || 'No symptoms or details specified.'}
                  </div>
                </div>

                <div className="flex gap-4 pt-4 border-t border-gray-150">
                  {(() => {
                    const presc = getPrescriptionForConsultation(selectedConsultation.consultation_id);
                    if (presc) {
                      return (
                        <Button
                          onClick={() => handleDownloadPrescription(presc.prescription_id, selectedConsultation.patientName || 'Patient')}
                          disabled={downloadingPrescriptionId === presc.prescription_id}
                          className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
                        >
                          {downloadingPrescriptionId === presc.prescription_id ? (
                            <Loader2 size={18} className="animate-spin text-emerald-600" />
                          ) : (
                            <Download size={18} />
                          )}
                          <span>Download Prescription</span>
                        </Button>
                      );
                    } else {
                      return (
                        <Button
                          onClick={() => navigate(`/doctor-portal/prescriptions/create/${selectedConsultation.consultation_id}`)}
                          className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
                        >
                          <ClipboardPlus size={18} />
                          <span>Create Prescription</span>
                        </Button>
                      );
                    }
                  })()}
                  {selectedConsultation.jitsi_url && CONFIRMED_STATUSES.has(selectedConsultation.status.toLowerCase()) && (
                    <Button
                      onClick={() => openMeeting(selectedConsultation)}
                      className="flex-1 h-12 bg-[#22C55E] hover:bg-green-600 text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
                    >
                      <Video size={16} />
                      <span>Join Call</span>
                    </Button>
                  )}
                </div>

                {/* Patient's All Consultations History */}
                <div className="space-y-3 pt-4 border-t border-gray-100">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">
                    Patient Consultation History ({patientHistory.length})
                  </span>
                  <div className="space-y-3 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                    {patientHistory.map((historyItem) => {
                      const isCurrent = historyItem.consultation_id === selectedConsultation.consultation_id;
                      return (
                        <div
                          key={historyItem.consultation_id}
                          className={`p-3 rounded-xl border transition-all text-xs flex flex-col gap-2 ${
                            isCurrent
                              ? 'bg-emerald-50/40 border-emerald-250 shadow-sm'
                              : 'bg-gray-50/50 border-gray-100 hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-extrabold text-gray-800">
                              Consultation #{historyItem.consultation_id} ┬╖ {getVisitTypeLabel(historyItem.consultation_type)}
                            </span>
                            <span className="text-[10px] font-semibold text-gray-400">
                              {formatDateStr(historyItem.scheduled_at)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center gap-4">
                            <p className="text-gray-550 font-medium line-clamp-1 flex-1">
                              {historyItem.notes || 'No symptoms/notes recorded.'}
                            </p>
                            {getStatusBadge(historyItem.status)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        /* Full-width Table View */
        <Card className="border-0 shadow-xl shadow-gray-100/50 bg-white rounded-[32px] overflow-hidden">


          <CardContent className="p-6 sm:p-8">
            <div className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full overflow-x-auto">
                <TabsList className="bg-gray-50/80 p-1 rounded-2xl min-w-max">
                  {STATUS_TABS.map(tab => (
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

              {/* Table Container */}
              <div className="border border-gray-50 rounded-[24px] overflow-x-auto bg-white shadow-sm">
                {!selectedPatientId ? (
                  <Table>
                    <TableHeader className="bg-gray-50/50">
                      <TableRow className="border-gray-50">
                        <TableHead className="p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Patient Name</TableHead>
                        <TableHead className="p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest text-center">Consultations</TableHead>
                        <TableHead className="p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Latest Visit</TableHead>
                        <TableHead className="p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow>
                          <TableCell colSpan={4} className="h-40 text-center">
                            <div className="flex flex-col items-center justify-center gap-2">
                              <Loader2 className="h-8 w-8 animate-spin text-[#22C55E]" />
                              <span className="text-sm font-semibold text-gray-400">Loading patients...</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : uniquePatients.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="h-40 text-center">
                            <div className="flex flex-col items-center justify-center gap-2">
                              <User className="h-10 w-10 text-gray-300" />
                              <span className="text-sm font-bold text-gray-500">No patients found</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        uniquePatients.map((p) => (
                          <TableRow key={p.patient_id} className="hover:bg-gray-50/50 border-gray-50 transition-colors cursor-pointer" onClick={() => setSelectedPatientId(p.patient_id)}>
                            <TableCell className="p-5 sm:p-6">
                              <span className="text-sm font-extrabold text-gray-850 hover:text-blue-600 transition-colors">
                                {p.patientName}
                              </span>
                            </TableCell>
                            <TableCell className="p-5 sm:p-6 text-center">
                              <Badge variant="secondary" className="bg-[#22C55E]/10 text-emerald-700 font-bold text-xs">
                                {p.consultationCount}
                              </Badge>
                            </TableCell>
                            <TableCell className="p-5 sm:p-6">
                              <div className="flex flex-col">
                                <span className="text-xs font-bold text-gray-800 flex items-center gap-1">
                                  <CalendarIcon size={12} className="text-[#22C55E]" />
                                  {formatDateStr(p.latestConsultation)}
                                </span>
                                <span className="text-[10px] font-semibold text-gray-400 mt-0.5 flex items-center gap-1">
                                  <Clock size={12} />
                                  {formatTimeStr(p.latestConsultation)}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="p-5 sm:p-6 text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPatientId(p.patient_id);
                                }}
                                className="h-10 px-4 rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-all shadow-sm font-bold"
                              >
                                View Consultations
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                ) : (
                  <div>
                    <div className="bg-gray-50/50 p-4 border-b border-gray-50 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => setSelectedPatientId(null)}
                          className="h-8 px-3 text-gray-500 hover:text-gray-900"
                        >
                          <ChevronRight size={16} className="rotate-180 mr-1" />
                          Back to Patients
                        </Button>
                        <h3 className="font-extrabold text-gray-800 text-sm">
                          {uniquePatients.find(p => p.patient_id === selectedPatientId)?.patientName}'s Consultations
                        </h3>
                      </div>
                    </div>
                    <Table>
                      <TableHeader className="bg-white">
                        <TableRow className="border-gray-50">
                          <TableHead className="min-w-[60px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">ID</TableHead>
                          <TableHead className="min-w-[110px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Visit Type</TableHead>
                          <TableHead className="min-w-[140px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Date & Time</TableHead>
                          <TableHead className="min-w-[180px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest">Notes / Reason</TableHead>
                          <TableHead className="min-w-[100px] p-5 sm:p-6 font-black text-gray-800 uppercase text-[10px] tracking-widest text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredConsultations.filter(c => c.patient_id === selectedPatientId).map((c) => (
                          <TableRow key={c.consultation_id} className="hover:bg-gray-50/50 border-gray-50 transition-colors">
                            <TableCell className="p-5 sm:p-6 text-xs font-black text-[#22C55E]">
                              #{c.consultation_id}
                            </TableCell>
                            <TableCell className="p-5 sm:p-6">
                              <Badge variant="secondary" className="bg-gray-100/80 text-gray-650 hover:bg-gray-100 font-bold text-[10px] tracking-wide">
                                {getVisitTypeLabel(c.consultation_type)}
                              </Badge>
                            </TableCell>
                            <TableCell className="p-5 sm:p-6">
                              <div className="flex flex-col">
                                <span className="text-xs font-bold text-gray-800 flex items-center gap-1">
                                  <CalendarIcon size={12} className="text-[#22C55E]" />
                                  {formatDateStr(c.scheduled_at)}
                                </span>
                                <span className="text-[10px] font-semibold text-gray-400 mt-0.5 flex items-center gap-1">
                                  <Clock size={12} />
                                  {formatTimeStr(c.scheduled_at)}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="p-5 sm:p-6">
                              <div className="text-xs font-medium text-gray-600 max-w-[200px] truncate" title={c.notes}>
                                {c.notes || 'No reason provided'}
                              </div>
                            </TableCell>
                            <TableCell className="p-5 sm:p-6 text-right">
                              {renderActions(c)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      {voiceConsultationId && (
        <VoiceMeetingModal
          open={voiceModalOpen}
          onOpenChange={setVoiceModalOpen}
          consultationId={voiceConsultationId}
          patientName={voicePatientName}
          onSuccess={fetchConsultations}
        />
      )}

      {/* ===================== SIMULATED CONSULTATION ROOM ===================== */}
      {activeCall && (
        <DemoMeetingRoom
          consultationId={activeCall.consultationId}
          patientName={activeCall.patientName}
          doctorName={doctorDisplayName}
          onComplete={handleMeetingComplete}
          onClose={endCall}
        />
      )}
    </div>
  );
};

export default ConsultationsManagement;