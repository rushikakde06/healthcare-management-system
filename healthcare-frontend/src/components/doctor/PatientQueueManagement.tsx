import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  ChevronRight,
  Video,
  User,
  Clock,
  Volume2,
  RefreshCw,
  UserPlus,
  Play,
  Eye,
  MoreVertical,
  Bell
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PatientRegistrationModal } from './PatientRegistrationModal';

/* ---------------- Types ---------------- */

interface QueuePatient {
  index: number;
  id: string | number;
  name: string;
  age: number;
  gender: string;
  mrn: string;
  symptoms: string;
  checkInTime: string;
  type: 'Hospital Visit' | 'Video Consultation';
  status: 'Waiting' | 'With Nurse' | 'Ready for Doctor' | 'In Consultation' | 'Completed';
  appointmentId?: string | number;
}



const PatientQueueManagement: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [queue, setQueue] = useState<QueuePatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'All' | 'Waiting' | 'With Nurse' | 'Ready for Doctor' | 'In Consultation' | 'Completed'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('checkin');
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Load and map queue list from backend & combine with mockup entries
  const fetchQueue = async () => {
    setLoading(true);
    try {
      // Fetch live pending requests and all patients to resolve names
      const [pendingRes, patientsRes] = await Promise.all([
        apiClient.get('/consultations/pending/requests', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
        apiClient.get('/patients/all', { skipAuthRedirect: true }).catch(() => ({ data: [] }))
      ]);

      const pendingData = pendingRes?.data;
      const pendingList = Array.isArray(pendingData)
        ? pendingData
        : Array.isArray(pendingData?.pending_requests)
          ? pendingData.pending_requests
          : Array.isArray(pendingData?.data)
            ? pendingData.data
            : [];

      // Create map of patients to fill details
      const patientsData = patientsRes?.data;
      const patientsList = Array.isArray(patientsData)
        ? patientsData
        : Array.isArray(patientsData?.patients)
          ? patientsData.patients
          : Array.isArray(patientsData?.data)
            ? patientsData.data
            : [];

      const patientMap: Record<number, any> = {};
      patientsList.forEach((p: any) => {
        const id = p.id || p.patient_id || p._id;
        if (id) patientMap[Number(id)] = p;
      });

      // Map live pending requests to queue structure
      const liveQueue: QueuePatient[] = pendingList.map((item: any, index: number) => {
        const pId = Number(item.patient_id);
        const patient = patientMap[pId] || {};
        const pName = item.patient_name || patient.name || `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || `Patient #${pId}`;
        const pAge = patient.age || 35;
        const pGender = patient.gender || 'Unknown';
        const checkIn = item.scheduled_at
          ? new Date(item.scheduled_at.replace(/\s+IST$/i, '')).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '10:00 AM';

        return {
          index: index + 1,
          id: item.id || item.consultation_id || `live_${index}`,
          name: pName,
          age: pAge,
          gender: pGender,
          mrn: patient.mrn || `MRN: 2025-${1000 + index}`,
          symptoms: item.notes || item.reason || 'General Consultation',
          checkInTime: checkIn,
          type: item.consultation_type === 'telehealth' ? 'Video Consultation' : 'Hospital Visit',
          status: 'Waiting', // Default status for fresh requests
          appointmentId: item.id || item.consultation_id
        };
      });

      setQueue(liveQueue);
    } catch (e) {
      console.error('Failed to load queue list from backend:', e);
      setQueue([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, [refreshTrigger]);

  const handleRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
    toast({
      title: 'Queue Refreshed',
      description: 'The check-in patient list has been updated.',
    });
  };

  // Actions
  const handleStartConsultation = (patient: QueuePatient) => {
    // Navigate to Consultation view if appointment ID is present, or fallback
    const id = patient.appointmentId || patient.id;
    toast({
      title: 'Consultation Initiated',
      description: `Starting physical consultation session for ${patient.name}...`,
    });
    navigate(`/consultation/${id}`);
  };

  const handleJoinCall = (patient: QueuePatient) => {
    const id = patient.appointmentId || patient.id;
    toast({
      title: 'Telehealth Connected',
      description: `Opening video call session for ${patient.name}...`,
    });
    navigate(`/consultation/${id}`);
  };

  const handleCallNext = (patient?: QueuePatient) => {
    const target = patient || queue.find(p => p.status === 'Ready for Doctor') || queue[0];
    if (!target) return;

    // Trigger audio cue or speak name
    try {
      const speech = new SpeechSynthesisUtterance(`Calling next patient, ${target.name}. Please proceed to cabin.`);
      window.speechSynthesis.speak(speech);
    } catch (err) {
      console.warn('Speech synthesis not supported');
    }

    toast({
      title: 'Patient Called',
      description: `Sound notification broadcasted for ${target.name}.`,
    });
  };

  // Status counters
  const counts = useMemo(() => {
    const total = queue.length;
    const waiting = queue.filter((p) => p.status === 'Waiting').length;
    const withNurse = queue.filter((p) => p.status === 'With Nurse').length;
    const ready = queue.filter((p) => p.status === 'Ready for Doctor').length;
    const active = queue.filter((p) => p.status === 'In Consultation').length;
    const done = queue.filter((p) => p.status === 'Completed').length;

    return {
      All: total,
      Waiting: waiting,
      'With Nurse': withNurse,
      'Ready for Doctor': ready,
      'In Consultation': active,
      Completed: done
    };
  }, [queue]);

  // Filters & Sorting logic
  const filteredQueue = useMemo(() => {
    let list = queue;

    // Tab filter
    if (activeTab !== 'All') {
      list = list.filter((p) => p.status === activeTab);
    }

    // Search query matching
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.mrn.toLowerCase().includes(q) ||
          p.symptoms.toLowerCase().includes(q)
      );
    }

    // Type filter dropdown
    if (typeFilter !== 'All') {
      list = list.filter((p) => p.type === typeFilter);
    }

    // Sort order
    if (sortBy === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'checkin') {
      list = [...list].sort((a, b) => a.checkInTime.localeCompare(b.checkInTime));
    }

    return list;
  }, [queue, activeTab, searchQuery, typeFilter, sortBy]);

  // Color mapping resolvers
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Ready for Doctor':
        return <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-250 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">Ready for Doctor</Badge>;
      case 'Waiting':
        return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-250 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">Waiting</Badge>;
      case 'With Nurse':
        return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-250 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">With Nurse</Badge>;
      case 'In Consultation':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-250 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">In Consultation</Badge>;
      default:
        return <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200 px-3 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider">Completed</Badge>;
    }
  };

  const getTypeBadge = (type: string) => {
    if (type === 'Video Consultation') {
      return (
        <span className="flex items-center gap-1 bg-blue-50 text-blue-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-blue-100/50">
          <Video size={10} />
          Video Consultation
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-emerald-100/50">
        <User size={10} />
        Hospital Visit
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500 pb-12">
      {/* Patient Registration Modal */}
      {(() => {
        const altId1 = (user as unknown as Record<string, unknown>)?._id;
        const altId2 = (user as unknown as Record<string, unknown>)?.userId;
        const resolvedDoctorId = user ? (user.id ?? (altId1 ? String(altId1) : undefined) ?? (altId2 ? String(altId2) : undefined)) : undefined;
        return (
          <PatientRegistrationModal
            open={showAddPatientModal}
            onOpenChange={setShowAddPatientModal}
            doctorId={resolvedDoctorId}
            onSuccess={fetchQueue}
          />
        );
      })()}

      {/* Queue Views Tabs */}
      <div className="flex flex-wrap gap-2.5 bg-gray-50/80 p-1.5 rounded-[24px] border border-gray-100 max-w-4xl">
        {(['All', 'Waiting', 'With Nurse', 'Ready for Doctor', 'In Consultation', 'Completed'] as const).map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-2.5 px-5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 ${
                isActive
                  ? 'bg-white text-blue-600 shadow-sm border border-gray-100'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100/40'
              }`}
            >
              {tab}
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                isActive ? 'bg-blue-50 text-blue-600' : 'bg-gray-200/60 text-gray-500'
              }`}>
                {counts[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Grid Layout: Left Queue list (3/4) & Right Stats panel (1/4) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Column - List of patient check-ins */}
        <div className="lg:col-span-3 space-y-4 flex flex-col">
          {/* List Toolbar Filters */}
          <div className="bg-white p-5 rounded-[24px] border border-gray-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative group flex-1 w-full max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-600 transition-colors" size={16} />
              <input
                type="text"
                placeholder="Search in queue..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-semibold text-gray-700 w-full"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              {/* Type Filter Select */}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-gray-50 border border-gray-100 rounded-full text-xs font-bold text-gray-600 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-600/20 cursor-pointer w-full sm:w-auto"
              >
                <option value="All">All Types</option>
                <option value="Hospital Visit">Hospital Visit</option>
                <option value="Video Consultation">Video Consultation</option>
              </select>

              {/* Sort By Select */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-gray-50 border border-gray-100 rounded-full text-xs font-bold text-gray-600 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-600/20 cursor-pointer w-full sm:w-auto"
              >
                <option value="checkin">Sort by: Check-in Time</option>
                <option value="name">Sort by: Name</option>
              </select>

              {/* Refresh button */}
              <Button
                variant="outline"
                size="icon"
                onClick={handleRefresh}
                className="rounded-full h-10 w-10 border-gray-200 shrink-0 text-gray-500 hover:text-blue-600"
                title="Refresh Queue"
              >
                <RefreshCw size={14} />
              </Button>
            </div>
          </div>

          {/* Patient Cards List */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="animate-pulse bg-white border border-gray-100 rounded-[28px] h-24" />
              ))}
            </div>
          ) : filteredQueue.length === 0 ? (
            <div className="bg-white rounded-[32px] border border-gray-100 p-16 text-center shadow-sm">
              <div className="w-12 h-12 bg-gray-50 border border-gray-100 rounded-full flex items-center justify-center text-gray-400 mx-auto mb-3">
                <Users size={20} />
              </div>
              <h3 className="font-extrabold text-gray-800 text-sm">No Patients in Queue</h3>
              <p className="text-xs text-gray-400 max-w-xs mx-auto mt-1">
                There are no patients checked in matching the active filters.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQueue.map((patient, idx) => {
                const nameInitials = patient.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <div
                    key={patient.id}
                    className="bg-white rounded-[28px] border border-gray-100/80 p-5 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                  >
                    {/* Index & Avatar & Basic Info */}
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      {/* Left index number in block */}
                      <div className="w-8 h-8 rounded-xl bg-gray-50 border border-gray-100/50 flex items-center justify-center text-xs font-black text-gray-400 shrink-0">
                        {idx + 1}
                      </div>

                      {/* Avatar initials circle */}
                      <div className="w-11 h-11 rounded-full bg-blue-50/50 border border-blue-100/50 flex items-center justify-center text-blue-600 font-black text-xs shrink-0">
                        {nameInitials}
                      </div>

                      <div className="min-w-0">
                        <h4 className="text-sm font-black text-gray-800 tracking-tight leading-tight">
                          {patient.name}
                        </h4>
                        <div className="flex items-center gap-2 mt-1 text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                          <span>{patient.age} Y, {patient.gender}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-250 inline-block" />
                          <span>{patient.mrn}</span>
                        </div>
                      </div>
                    </div>

                    {/* Symptoms/Reason & Type tag */}
                    <div className="md:w-1/4 shrink-0">
                      <p className="text-xs font-semibold text-gray-700 truncate leading-relaxed">
                        {patient.symptoms}
                      </p>
                      <div className="mt-1 flex">
                        {getTypeBadge(patient.type)}
                      </div>
                    </div>

                    {/* Checkin Time */}
                    <div className="shrink-0">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Check-in Time</span>
                      <span className="text-xs font-extrabold text-gray-850 mt-1 block">
                        {patient.checkInTime}
                      </span>
                    </div>

                    {/* Status Badge */}
                    <div className="shrink-0 w-28 text-left md:text-center">
                      {getStatusBadge(patient.status)}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                      {patient.status === 'Ready for Doctor' && (
                        <Button
                          onClick={() => handleStartConsultation(patient)}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-9 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                        >
                          <Play size={12} className="fill-white/20" />
                          Start Consultation
                        </Button>
                      )}

                      {patient.status === 'Waiting' && (
                        <Button
                          variant="outline"
                          onClick={() => handleCallNext(patient)}
                          className="border-gray-250 hover:bg-blue-50 text-blue-600 font-bold h-9 px-4 rounded-xl text-xs flex items-center gap-1.5"
                        >
                          <Bell size={12} />
                          Call Next
                        </Button>
                      )}

                      {patient.status === 'With Nurse' && (
                        <Button
                          variant="outline"
                          onClick={() => handleRefresh()}
                          className="border-gray-250 hover:bg-gray-50 text-gray-600 font-bold h-9 px-4 rounded-xl text-xs"
                        >
                          View Details
                        </Button>
                      )}

                      {patient.status === 'In Consultation' && (
                        <Button
                          onClick={() => handleJoinCall(patient)}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-9 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                        >
                          <Video size={12} />
                          Join Call
                        </Button>
                      )}

                      {patient.status === 'Completed' && (
                        <Button
                          variant="outline"
                          onClick={() => handleRefresh()}
                          className="border-gray-250 hover:bg-gray-50 text-gray-600 font-bold h-9 px-4 rounded-xl text-xs"
                        >
                          View Details
                        </Button>
                      )}

                      {/* Dropdown Menu trigger */}
                      <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl text-gray-400">
                        <MoreVertical size={16} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column - Stats & Queue Summary Panel */}
        <div className="lg:col-span-1 space-y-6">
          {/* Summary status counts */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-4">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">
              Queue Summary
            </h3>
            <div className="space-y-3.5">
              {[
                { label: 'Total Patients', value: counts.All, textClass: 'text-blue-600 font-extrabold text-sm' },
                { label: 'Waiting', value: counts.Waiting, textClass: 'text-amber-600' },
                { label: 'With Nurse', value: counts['With Nurse'], textClass: 'text-purple-600' },
                { label: 'Ready for Doctor', value: counts['Ready for Doctor'], textClass: 'text-emerald-600' },
                { label: 'In Consultation', value: counts['In Consultation'], textClass: 'text-blue-600' },
                { label: 'Completed', value: counts.Completed, textClass: 'text-gray-800' }
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between border-b border-gray-50 pb-2 last:border-b-0">
                  <span className="text-xs font-semibold text-gray-500">{item.label}</span>
                  <span className={`text-xs font-black ${item.textClass}`}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Average Wait Time */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Clock size={22} />
            </div>
            <div>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Average Wait Time</span>
              <span className="text-xl font-black text-gray-900 mt-1 block">18 mins</span>
            </div>
          </div>

          {/* Live notifications logs */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-5">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">
              Live Notifications
            </h3>

            <div className="space-y-4">
              {[
                { name: 'Michael Brown', status: 'Waiting for 10 mins', time: '09:25 AM', type: 'waiting' },
                { name: 'Sarah Wilson', status: 'Moved to With Nurse', time: '09:20 AM', type: 'nurse' },
                { name: 'Robert Davis', status: 'Ready for Doctor', time: '09:25 AM', type: 'ready' }
              ].map((notif, idx) => {
                const colorMap = {
                  waiting: 'bg-amber-500/10 text-amber-600',
                  nurse: 'bg-purple-500/10 text-purple-600',
                  ready: 'bg-emerald-500/10 text-emerald-600'
                }[notif.type];

                return (
                  <div key={idx} className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${colorMap}`} />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-gray-800 block truncate">{notif.name}</span>
                        <span className="text-[10px] text-gray-400 font-semibold block mt-0.5 leading-tight">{notif.status}</span>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold text-gray-400 shrink-0 mt-0.5">
                      {notif.time}
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => handleRefresh()}
              className="w-full text-center text-xs font-black text-blue-600 hover:text-blue-700 hover:underline pt-4 border-t border-gray-50 block uppercase tracking-wider"
            >
              View All Notifications -
            </button>
          </div>

          {/* Quick Actions Panel */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-4">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">
              Quick Actions
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Add Walk-in', icon: <UserPlus size={16} />, action: () => setShowAddPatientModal(true) },
                { label: 'Call Next', icon: <Volume2 size={16} />, action: () => handleCallNext() },
                { label: 'Refresh Queue', icon: <RefreshCw size={16} />, action: () => handleRefresh() }
              ].map((btn) => (
                <button
                  key={btn.label}
                  onClick={btn.action}
                  className="bg-gray-50 hover:bg-blue-50/50 hover:text-blue-600 border border-gray-100 rounded-2xl p-2.5 transition-all text-gray-500 flex flex-col items-center gap-1.5"
                >
                  {btn.icon}
                  <span className="text-[8px] font-black tracking-tight leading-none block">{btn.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientQueueManagement;
