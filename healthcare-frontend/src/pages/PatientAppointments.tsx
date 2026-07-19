import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/apiClient';
import BookingFormDialog from "../components/BookingFormDialog";
import { getDoctorImage } from "@/lib/doctorImage";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  Plus, Bot, Phone, MessageSquare, Video, ChevronRight, ChevronDown,
  Search, Calendar, CalendarDays, CheckCircle, XCircle, MoreVertical, Shield, FileText,
  Clock, PhoneOff, Activity
} from 'lucide-react';

const PatientAppointments: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'Upcoming' | 'Completed' | 'Cancelled' | 'All'>('Upcoming');
  const [currentPage, setCurrentPage] = useState(1);
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'Week' | 'Month'>('All');

  const { toast } = useToast();

  // Active call state
  const [activeCall, setActiveCall] = useState<{ url: string; doctorName: string; appointmentId: number } | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);

  // Reschedule state
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [rescheduleApptId, setRescheduleApptId] = useState<string>("");
  const [newDateTime, setNewDateTime] = useState("");
  const [rescheduleNotes, setRescheduleNotes] = useState("");
  const [isSubmittingReschedule, setIsSubmittingReschedule] = useState(false);
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (activeCall) {
      timer = setInterval(() => {
        setCallSeconds(prev => prev + 1);
      }, 1000);
    } else {
      setCallSeconds(0);
    }
    return () => clearInterval(timer);
  }, [activeCall]);

  const formatCallDuration = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const endCall = () => {
    setActiveCall(null);
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, dateFilter]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [apptsRes, docsRes] = await Promise.all([
        apiClient.get('/consultations/', { skipAuthRedirect: true }),
        apiClient.get('/admin/doctors', { skipAuthRedirect: true }).catch(() => ({ data: [] }))
      ]);

      const apptsData = apptsRes.data;
      const rawAppts = Array.isArray(apptsData)
        ? apptsData
        : Array.isArray(apptsData?.consultations)
          ? apptsData.consultations
          : [];

      const apptsList = rawAppts.map((appt: any) => ({
        ...appt,
        id: appt.id ?? appt.consultation_id ?? appt._id
      }));

      const docsData = docsRes.data;
      const docsList = Array.isArray(docsData)
        ? docsData
        : Array.isArray(docsData?.doctors)
          ? docsData.doctors
          : [];

      const normalizedList = docsList.map((doc: any) => ({
        ...doc,
        doctor_id: Number(doc.doctor_id ?? doc.id ?? 0),
        name: doc.name ?? doc.full_name ?? 'Unknown Doctor',
        specialization: doc.specialization ?? doc.specialty ?? 'General Practitioner',
      }));

      setAppointments(apptsList);
      setDoctors(normalizedList);
    } catch (err) {
      console.error("Failed to load appointments/doctors", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleApptId || !newDateTime || !rescheduleNotes.trim()) {
      toast({
        title: "Validation Error",
        description: "Please select an appointment, a new date/time, and a reason for reschedule.",
        variant: "destructive"
      });
      return;
    }

    const apptObj = appointments.find(a => String(a.id) === String(rescheduleApptId));
    if (!apptObj) {
      toast({
        title: "Error",
        description: "Selected appointment could not be found.",
        variant: "destructive"
      });
      return;
    }

    const docObj = doctors.find(d => Number(d.doctor_id) === Number(apptObj.doctor_id));
    if (docObj) {
      // 1. Check overall availability
      if (docObj.is_available === false) {
        toast({
          title: "Doctor Unavailable",
          description: `${docObj.name} is currently not available.`,
          variant: "destructive"
        });
        return;
      }

      const selectedDate = new Date(newDateTime);

      // 2. Check day of week
      if (docObj.available_days) {
        const dayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' });
        const daysList = typeof docObj.available_days === 'string'
          ? docObj.available_days.split(',').map((d: string) => d.trim().toLowerCase())
          : Array.isArray(docObj.available_days)
            ? docObj.available_days.map((d: any) => String(d).trim().toLowerCase())
            : [];

        if (daysList.length > 0 && !daysList.includes(dayName.toLowerCase())) {
          toast({
            title: "Doctor Unavailable",
            description: `${docObj.name} is not available on ${dayName}s. Working days: ${typeof docObj.available_days === 'string' ? docObj.available_days : daysList.join(', ')}`,
            variant: "destructive"
          });
          return;
        }
      }

      // 3. Check hours
      if (docObj.available_from && docObj.available_to) {
        const parseTime = (timeStr: string) => {
          const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
          if (!match) return { hour: 9, minute: 0 };
          let hour = parseInt(match[1], 10);
          const minute = parseInt(match[2], 10);
          const meridian = match[3].toUpperCase();
          if (meridian === 'PM' && hour < 12) hour += 12;
          if (meridian === 'AM' && hour === 12) hour = 0;
          return { hour, minute };
        };

        const start = parseTime(docObj.available_from);
        const end = parseTime(docObj.available_to);

        const apptHour = selectedDate.getHours();
        const apptMin = selectedDate.getMinutes();

        const apptMinutesTotal = apptHour * 60 + apptMin;
        const startMinutesTotal = start.hour * 60 + start.minute;
        const endMinutesTotal = end.hour * 60 + end.minute;

        if (apptMinutesTotal < startMinutesTotal || apptMinutesTotal > endMinutesTotal) {
          toast({
            title: "Time Slot Unavailable",
            description: `${docObj.name} is only available from ${docObj.available_from} to ${docObj.available_to}.`,
            variant: "destructive"
          });
          return;
        }
      }
    }

    setIsSubmittingReschedule(true);
    try {
      const dateVal = new Date(newDateTime);
      const tzOffset = -dateVal.getTimezoneOffset(); // minutes
      const tzSign = tzOffset >= 0 ? '+' : '-';
      const tzHH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0');
      const tzMM = String(Math.abs(tzOffset) % 60).padStart(2, '0');
      const pad = (n: number) => String(n).padStart(2, '0');
      const localISO = `${dateVal.getFullYear()}-${pad(dateVal.getMonth() + 1)}-${pad(dateVal.getDate())}` +
        `T${dateVal.getHours()}:${pad(dateVal.getMinutes())}:${pad(dateVal.getSeconds())}${tzSign}${tzHH}:${tzMM}`;

      const payload = {
        scheduled_at: localISO,
        notes: rescheduleNotes.trim(),
      };

      const response = await apiClient.post(`/consultations/${rescheduleApptId}/reschedule`, payload);

      if (response.data?.success) {
        toast({
          title: "Reschedule Submitted",
          description: response.data.message || "Consultation rescheduled — waiting for doctor approval"
        });
      } else {
        toast({
          title: "Reschedule Submitted",
          description: "Consultation rescheduled — waiting for doctor approval"
        });
      }

      setIsRescheduleOpen(false);
      setRescheduleApptId("");
      setNewDateTime("");
      setRescheduleNotes("");
      await loadData();
    } catch (err) {
      console.error("Reschedule error:", err);
      toast({
        title: "Reschedule Failed",
        description: "Could not submit reschedule request. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSubmittingReschedule(false);
    }
  };

  const getDoctorInfo = (doctorId: any) => {
    const docIdNum = parseInt(String(doctorId), 10);
    const found = doctors.find(d => {
      const rawId = d.id ?? d.doctor_id ?? d._id;
      return parseInt(String(rawId), 10) === docIdNum;
    });
    return {
      name: found ? (found.full_name || found.name || `Dr. #${doctorId}`) : `Dr. #${doctorId}`,
      specialty: found?.specialization || found?.specialty || 'General Physician',
      initial: found ? (found.full_name || found.name || 'D').split(' ').map((n: string) => n[0]).join('').slice(0, 2) : 'D',
      imageUrl: found ? getDoctorImage(found) : null
    };
  };

  const parseDateSafe = (val: any) => {
    if (!val) return new Date('');
    const str = String(val).replace(/\s+IST$/i, '').trim();
    let d = new Date(str);
    if (!isNaN(d.getTime())) return d;
    d = new Date(str.replace(' ', 'T'));
    if (!isNaN(d.getTime())) return d;
    return new Date('');
  };

  const getDayInfo = (val: any) => {
    const d = parseDateSafe(val);
    if (isNaN(d.getTime())) {
      return { day: '15', month: 'May', weekday: 'Wed' };
    }
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return {
      day: d.getDate(),
      month: months[d.getMonth()],
      weekday: days[d.getDay()]
    };
  };

  const fmtTime = (val: any) => {
    const d = parseDateSafe(val);
    if (isNaN(d.getTime())) return '10:30 AM';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const isUpcomingStatus = (status: string) =>
    ['pending', 'scheduled', 'upcoming', 'confirmed', 'approved', 'in-progress', 'in_progress'].includes(status.toLowerCase());

  const isCompletedStatus = (status: string) =>
    status.toLowerCase() === 'completed';

  const isCancelledStatus = (status: string) =>
    ['cancelled', 'canceled', 'rejected'].includes(status.toLowerCase());

  const getStatusBadge = (status: string) => {
    const s = (status || 'scheduled').toLowerCase();
    let bg = 'bg-blue-50 text-blue-600 border-blue-100';
    let label = status || 'Scheduled';

    if (['pending'].includes(s)) {
      bg = 'bg-amber-50 text-amber-600 border-amber-100';
    } else if (['completed'].includes(s)) {
      bg = 'bg-emerald-50 text-emerald-600 border-emerald-100';
    } else if (['cancelled', 'canceled', 'rejected'].includes(s)) {
      bg = 'bg-red-50 text-red-600 border-red-100';
    } else if (['scheduled', 'confirmed', 'approved', 'upcoming'].includes(s)) {
      bg = 'bg-blue-50 text-blue-600 border-blue-100';
    } else if (['in-progress', 'in_progress'].includes(s)) {
      bg = 'bg-purple-50 text-purple-600 border-purple-100 animate-pulse';
      label = 'In Progress';
    }

    return (
      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${bg}`}>
        {label}
      </span>
    );
  };

  const getMeetingModeBadge = (type: string) => {
    const t = (type || 'video').toLowerCase();
    let bg = 'bg-purple-50 text-purple-600 border-purple-100';
    let label = 'Video Call';

    if (t === 'in_person' || t === 'in-person' || t === 'physical') {
      bg = 'bg-orange-50 text-orange-600 border-orange-100';
      label = 'In Person';
    }

    return (
      <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${bg}`}>
        {label}
      </span>
    );
  };

  const getStatusPriority = (status: string) => {
    const s = status ? status.toLowerCase() : '';
    if (['pending', 'scheduled', 'upcoming', 'confirmed', 'approved', 'in-progress', 'in_progress'].includes(s)) return 1;
    if (['completed'].includes(s)) return 2;
    if (['cancelled', 'canceled', 'rejected'].includes(s)) return 3;
    return 4;
  };

  const sortAppointments = (list: any[], tab: string) => {
    return [...list].sort((a, b) => {
      const dateA = parseDateSafe(a.scheduled_at).getTime();
      const dateB = parseDateSafe(b.scheduled_at).getTime();
      const timeA = isNaN(dateA) ? 0 : dateA;
      const timeB = isNaN(dateB) ? 0 : dateB;

      if (tab === 'All') {
        const pA = getStatusPriority(a.status || '');
        const pB = getStatusPriority(b.status || '');
        if (pA !== pB) return pA - pB;
        if (pA === 1) {
          return timeA - timeB; // Soonest upcoming first
        } else {
          return timeB - timeA; // Newest past/completed/cancelled first
        }
      } else if (tab === 'Upcoming') {
        return timeA - timeB; // Soonest first
      } else {
        return timeB - timeA; // Newest first
      }
    });
  };

  const filteredAppointments = appointments.filter((apt: any) => {
    // 1. Status Filter
    const s = apt.status || '';
    let matchesStatus = true;
    if (activeTab === 'Upcoming') matchesStatus = isUpcomingStatus(s);
    else if (activeTab === 'Completed') matchesStatus = isCompletedStatus(s);
    else if (activeTab === 'Cancelled') matchesStatus = isCancelledStatus(s);

    if (!matchesStatus) return false;

    // 2. Date Filter
    if (dateFilter === 'All') return true;

    const aptDate = parseDateSafe(apt.scheduled_at);
    if (isNaN(aptDate.getTime())) return false;

    const today = new Date();
    const todayStr = today.toDateString();
    const aptDateStr = aptDate.toDateString();

    if (dateFilter === 'Today') {
      return todayStr === aptDateStr;
    }

    if (dateFilter === 'Week') {
      // Within last/next 7 days
      const oneWeekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
      const oneWeekAhead = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      return aptDate >= oneWeekAgo && aptDate <= oneWeekAhead;
    }

    if (dateFilter === 'Month') {
      // Within last/next 30 days
      const oneMonthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
      const oneMonthAhead = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
      return aptDate >= oneMonthAgo && aptDate <= oneMonthAhead;
    }

    return true;
  });

  const sortedAppointments = sortAppointments(filteredAppointments, activeTab);

  const itemsPerPage = 4;
  const totalPages = Math.ceil(sortedAppointments.length / itemsPerPage);
  const displayedAppointments = sortedAppointments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Stats calculation
  const totalCount = appointments.length;
  const upcomingCount = appointments.filter((a: any) => isUpcomingStatus(a.status || '')).length;
  const completedCount = appointments.filter((a: any) => isCompletedStatus(a.status || '')).length;
  const cancelledCount = appointments.filter((a: any) => isCancelledStatus(a.status || '')).length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-green-500 tracking-tight">
            Appointments
          </h2>
          <p className="text-gray-400 font-semibold text-sm">
            Manage and view all your appointments
          </p>
        </div>

        {/* Primary booking action — the page previously had no way to book. */}
        <BookingFormDialog
          onBookingSuccess={loadData}
          trigger={
            <button className="inline-flex items-center gap-2 rounded-2xl bg-green-500 px-5 py-3 text-sm font-black text-white shadow-lg shadow-green-100 transition-all hover:bg-green-600 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400">
              <Plus size={18} />
              Book Appointment
            </button>
          }
        />
      </div>

      {/* Appointment Summary Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total */}
        <div className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center gap-4 hover:shadow-sm transition-all">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Calendar size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Total Booked</p>
            <h4 className="text-lg font-black text-gray-800 leading-tight mt-0.5">{totalCount}</h4>
          </div>
        </div>

        {/* Upcoming */}
        <div className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center gap-4 hover:shadow-sm transition-all">
          <div className="w-10 h-10 rounded-xl bg-green-50 text-[#22C55E] flex items-center justify-center flex-shrink-0">
            <CalendarDays size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Upcoming</p>
            <h4 className="text-lg font-black text-gray-800 leading-tight mt-0.5">{upcomingCount}</h4>
          </div>
        </div>

        {/* Completed */}
        <div className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center gap-4 hover:shadow-sm transition-all">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Completed</p>
            <h4 className="text-lg font-black text-gray-800 leading-tight mt-0.5">{completedCount}</h4>
          </div>
        </div>

        {/* Cancelled */}
        <div className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center gap-4 hover:shadow-sm transition-all">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center flex-shrink-0">
            <XCircle size={20} />
          </div>
          <div>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Cancelled</p>
            <h4 className="text-lg font-black text-gray-800 leading-tight mt-0.5">{cancelledCount}</h4>
          </div>
        </div>
      </div>

      {/* Book Appointment Using Banner
      <div className="bg-slate-50/50 border border-slate-100 rounded-[32px] p-6">
        <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Book Appointment Using</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div
            onClick={() => navigate("/portal/ai-assistant")}
            className="bg-white border border-gray-100 rounded-3xl p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
                <Bot size={22} />
              </div>
              <div>
                <h4 className="font-extrabold text-gray-800 text-sm">AI Agent Booking</h4>
                <p className="text-xs text-gray-400 mt-0.5">Get AI recommendations</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
          </div>

          <div
            onClick={() => navigate("/portal/calling")}
            className="bg-white border border-gray-100 rounded-3xl p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0">
                <Phone size={22} />
              </div>
              <div>
                <h4 className="font-extrabold text-gray-800 text-sm">Call Booking</h4>
                <p className="text-xs text-gray-400 mt-0.5">Talk to our executive</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
          </div>

          <BookingFormDialog
            trigger={
              <div className="bg-white border border-gray-100 rounded-3xl p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 hover:shadow-md transition-all group w-full text-left">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center flex-shrink-0">
                    <MessageSquare size={22} />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-gray-800 text-sm">WhatsApp Booking</h4>
                    <p className="text-xs text-gray-400 mt-0.5">Chat with our bot</p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
              </div>
            }
          />

          <div
            onClick={() => navigate("/portal/find-doctor")}
            className="bg-white border border-gray-100 rounded-3xl p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/50 hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                <Video size={22} />
              </div>
              <div>
                <h4 className="font-extrabold text-gray-800 text-sm">Video Consultation</h4>
                <p className="text-xs text-gray-400 mt-0.5">Consult with doctors</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </div>
      */}

      {/* Main Content Layout - Full Width */}
      <div className="space-y-6">
        {/* Tabs Navigation & Date Filter */}
        <div className="border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-0.5">
          <div className="flex items-center gap-6">
            {['Upcoming', 'Completed', 'Cancelled', 'All'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`pb-3 text-sm font-bold transition-all relative ${activeTab === tab
                  ? "text-blue-600 border-b-2 border-blue-600 font-extrabold"
                  : "text-gray-400 hover:text-gray-600"
                  }`}
              >
                {tab === 'All' ? 'All Appointments' : tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-48 mb-2 sm:mb-0">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as any)}
              className="w-full pl-4 pr-8 py-2 bg-white border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-bold text-gray-600 appearance-none cursor-pointer"
            >
              <option value="All">All Dates</option>
              <option value="Today">Today</option>
              <option value="Week">This Week</option>
              <option value="Month">This Month</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
          </div>
        </div>

          {/* Appointments Stack */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((s) => (
                <div key={s} className="animate-pulse bg-white border border-gray-50 rounded-[24px] h-28" />
              ))}
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div className="bg-white rounded-[32px] border border-gray-100 p-12 text-center text-gray-400">
              <Calendar size={36} className="mx-auto mb-3 text-gray-300" />
              <p className="text-base font-bold text-gray-800">No {activeTab.toLowerCase()} appointments found</p>
              <p className="text-xs mt-1">Book a new appointment to schedule a consultation.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedAppointments.map((apt) => {
                const dateInfo = getDayInfo(apt.scheduled_at);
                const docInfo = getDoctorInfo(apt.doctor_id);
                const roomInfo = apt.jitsi_url || apt.jitsi_room_id;
                const callUrl = roomInfo
                  ? (roomInfo.startsWith('http') ? roomInfo : `https://meet.example.local/${roomInfo}`)
                  : null;

                return (
                  <div key={apt.id} className="bg-white border border-gray-100 rounded-2xl p-4 flex flex-col md:grid md:grid-cols-12 md:items-center gap-4 hover:shadow-sm transition-all group">
                    <div className="flex items-center gap-4 md:col-span-4">
                      {/* Date Block */}
                      <div className="flex flex-col items-center justify-center bg-slate-50 border border-slate-100 rounded-xl w-14 h-16 flex-shrink-0 text-center">
                        <span className="text-base font-black text-gray-800 leading-none">{dateInfo.day}</span>
                        <span className="text-[9px] font-bold text-gray-400 uppercase mt-0.5 leading-none">{dateInfo.month}</span>
                        <span className="text-[8px] font-bold text-gray-400 uppercase mt-0.5 leading-none">{dateInfo.weekday}</span>
                      </div>

                      {/* Doctor Details */}
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#F0FDF4] flex items-center justify-center flex-shrink-0">
                          <span className="font-black text-[#22C55E] text-xs uppercase">{docInfo.initial}</span>
                        </div>
                        <div>
                          <h4 className="font-extrabold text-gray-800 text-sm">{docInfo.name}</h4>
                          <p className="text-[10px] text-gray-400 font-medium">{docInfo.specialty}</p>
                          <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">City Care Hospital</p>
                        </div>
                      </div>
                    </div>

                    {/* Time & Duration */}
                    <div className="flex items-center md:flex-col gap-1.5 md:gap-0.5 md:justify-center md:text-center md:col-span-2">
                      <Clock size={13} className="text-gray-400 md:hidden" />
                      <p className="text-xs font-extrabold text-gray-800">{fmtTime(apt.scheduled_at)}</p>
                      <span className="text-gray-300 md:hidden">•</span>
                      <p className="text-[10px] md:text-[9px] text-gray-400 font-bold uppercase tracking-wide">30 mins</p>
                    </div>

                    {/* Meeting Mode */}
                    <div className="flex items-center md:flex-col gap-1.5 md:gap-0.5 md:justify-center md:text-center md:col-span-2">
                      <Video size={13} className="text-gray-400 md:hidden" />
                      <p className="text-xs font-extrabold text-gray-800">
                        {(apt.consultation_type || apt.type || 'video').toLowerCase() === 'in_person' || (apt.consultation_type || apt.type || 'video').toLowerCase() === 'in-person' ? 'In Person' : 'Video Call'}
                      </p>
                      <span className="text-gray-300 md:hidden">•</span>
                    </div>

                    {/* Status Badge */}
                    <div className="flex items-center md:justify-center md:col-span-2">
                      {getStatusBadge(apt.status)}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-gray-50 md:pt-0 md:border-0 md:col-span-2">
                      {isUpcomingStatus(apt.status || '') && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRescheduleApptId(String(apt.id));
                            setNewDateTime("");
                            setRescheduleNotes("");
                            setIsRescheduleOpen(true);
                          }}
                          className="px-2.5 py-1.5 border border-amber-200 text-amber-600 hover:bg-amber-50 transition-colors rounded-lg text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5"
                        >
                          <Calendar size={12} />
                          Reschedule
                        </button>
                      )}

                      {isUpcomingStatus(apt.status || '') && (apt.status || '').toLowerCase() !== 'pending' && callUrl && (
                        <button
                          onClick={() => {
                            setActiveCall({
                              url: callUrl,
                              doctorName: docInfo.name,
                              appointmentId: apt.id
                            });
                          }}
                          className="px-2.5 py-1.5 border border-[#22C55E] text-[#22C55E] hover:bg-green-50 transition-colors rounded-lg text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1.5"
                        >
                          <Video size={12} />
                          Join Call
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 mt-6 pt-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-[10px] font-black uppercase tracking-wider disabled:opacity-50 hover:bg-gray-50 transition-colors text-gray-700 bg-white shadow-sm"
                  >
                    Prev
                  </button>
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-[10px] font-black uppercase tracking-wider disabled:opacity-50 hover:bg-gray-50 transition-colors text-gray-700 bg-white shadow-sm"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bottom Banner */}
          <div className="bg-blue-50/30 border border-blue-100/30 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-blue-600 shadow-sm border border-blue-100/10 flex-shrink-0">
                <Shield size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-gray-800">Can't find your appointment?</h4>
                <p className="text-xs text-gray-400 mt-0.5">Contact our support team for assistance.</p>
              </div>
            </div>
            <button
              onClick={() => navigate("/portal/calling")}
              className="px-4 py-2.5 border border-blue-200 text-blue-600 hover:bg-blue-50 rounded-xl text-xs font-bold transition-all whitespace-nowrap"
            >
              Contact Support
            </button>
          </div>
      </div>

      {/* ===================== INLINE VIDEO CALL PANEL ===================== */}
      {activeCall && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-8"
          style={{ animation: 'fadeInCall 0.3s ease-out' }}
        >
          <style dangerouslySetInnerHTML={{
            __html: `
            @keyframes fadeInCall {
              from { opacity: 0; transform: scale(0.96); }
              to   { opacity: 1; transform: scale(1); }
            }
            @keyframes pulseGlow {
              0%, 100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.4); }
              50%      { box-shadow: 0 0 0 8px rgba(34, 197, 94, 0); }
            }
          `}} />

          <div className="w-full max-w-6xl h-[85vh] bg-white rounded-3xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden">
            {/* Header Bar */}
            <div className="flex items-center justify-between px-6 py-3 bg-gray-900 border-b border-gray-800 shrink-0 rounded-t-3xl">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full bg-[#22C55E] shrink-0"
                    style={{ animation: 'pulseGlow 2s ease-in-out infinite' }}
                  />
                  <span className="text-xs font-black text-gray-300 uppercase tracking-wider">Conference</span>
                </div>
                <div className="h-4 w-px bg-gray-700" />
                <div className="flex items-center gap-2 bg-gray-800/60 rounded-full px-3 py-1 border border-gray-700/50">
                  <Clock size={12} className="text-[#22C55E]" />
                  <span className="text-xs font-mono font-bold text-white tracking-wide">
                    {formatCallDuration(callSeconds)}
                  </span>
                </div>
              </div>

              <button
                onClick={endCall}
                className="flex items-center gap-2 px-5 py-2 bg-red-600 hover:bg-red-500 text-white font-black text-xs rounded-full transition-all duration-200 hover:scale-105 active:scale-95 shadow-lg shadow-red-900/30"
              >
                <PhoneOff size={14} />
                Leave Meet
              </button>
            </div>

            {/* Main Content: Video + Sidebar */}
            <div className="flex-1 flex min-h-0">
              {/* Video Area */}
              <div className="flex-1 bg-gray-950 relative min-w-0">
                <iframe
                  src={activeCall.url}
                  allow="camera; microphone; display-capture; autoplay; clipboard-write"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full border-0"
                  title={`Video call with ${activeCall.doctorName}`}
                />
              </div>

              {/* Right Sidebar */}
              <div className="w-[320px] hidden lg:flex flex-col bg-gray-50 border-l border-gray-100 shrink-0">
                {/* Doctor Info */}
                <div className="p-5 border-b border-gray-100">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#22C55E] to-emerald-600 flex items-center justify-center text-white font-black text-sm shadow-md">
                      {activeCall.doctorName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-black text-gray-900">{activeCall.doctorName}</p>
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Doctor</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-gray-500 font-semibold">
                      <Video size={13} className="text-[#22C55E]" />
                      <span>Video Consultation</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500 font-semibold">
                      <Clock size={13} className="text-blue-500" />
                      <span>Duration: {formatCallDuration(callSeconds)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500 font-semibold">
                      <Activity size={13} className="text-orange-500" />
                      <span>Session Active</span>
                    </div>
                  </div>
                </div>

                {/* Meeting Link */}
                <div className="p-5 border-b border-gray-100">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Meeting Link</p>
                  <div className="flex items-center gap-2">
                    <p className="text-[10px] font-semibold text-[#22C55E] truncate flex-1">
                      {activeCall.url}
                    </p>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(activeCall.url);
                        alert("Meeting link copied to clipboard!");
                      }}
                      className="text-[10px] font-bold text-gray-400 hover:text-blue-600 shrink-0 px-2 py-1 rounded-lg hover:bg-blue-50 transition-colors"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Appointment Dialog */}
      <Dialog open={isRescheduleOpen} onOpenChange={setIsRescheduleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
            <DialogDescription>Change your consultation slot. This requires provider confirmation.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRescheduleSubmit} className="space-y-4">

            {/* Appointment Select (if rescheduleApptId is not pre-selected or if we want to change it) */}
            {!rescheduleApptId ? (
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-800 uppercase tracking-wide">Select Appointment</label>
                <select
                  value={rescheduleApptId || ''}
                  onChange={(e) => setRescheduleApptId(e.target.value || '')}
                  className="w-full px-3 py-2 border border-gray-150 rounded-lg focus:outline-none focus:border-[#22C55E] text-xs font-semibold text-gray-700 bg-white"
                  required
                >
                  <option value="">-- Choose an upcoming appointment --</option>
                  {appointments
                    .filter((a: any) => isUpcomingStatus(a.status || ''))
                    .map((a: any) => {
                      const doc = getDoctorInfo(a.doctor_id);
                      const dateObj = parseDateSafe(a.scheduled_at);
                      const formattedDate = isNaN(dateObj.getTime())
                        ? String(a.scheduled_at)
                        : `${dateObj.toLocaleDateString()} at ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                      return (
                        <option key={a.id} value={String(a.id)}>
                          {doc.name} - {formattedDate}
                        </option>
                      );
                    })}
                </select>
              </div>
            ) : (
              // Pre-selected appointment summary card
              (() => {
                const appt = appointments.find(a => String(a.id) === String(rescheduleApptId));
                if (!appt) return null;
                const doc = getDoctorInfo(appt.doctor_id);
                const dateObj = parseDateSafe(appt.scheduled_at);
                const formattedDate = isNaN(dateObj.getTime())
                  ? String(appt.scheduled_at)
                  : `${dateObj.toLocaleDateString()} at ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                return (
                  <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl">
                    <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Current Appointment</p>
                    <p className="text-sm font-bold text-gray-850 mt-1">{doc.name}</p>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">{formattedDate}</p>
                  </div>
                );
              })()
            )}

            {/* New Date & Time input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-800 uppercase tracking-wide">New Date & Time</label>
              <Input
                type="datetime-local"
                value={newDateTime}
                onChange={(e) => setNewDateTime(e.target.value)}
                required
              />
            </div>

            {/* Notes input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-800 uppercase tracking-wide">Reason / Notes</label>
              <Input
                type="text"
                placeholder="e.g. I won't be available on that day"
                value={rescheduleNotes}
                onChange={(e) => setRescheduleNotes(e.target.value)}
                required
              />
            </div>

            <Button type="submit" className="w-full bg-[#22C55E] hover:bg-green-600" disabled={isSubmittingReschedule || !rescheduleApptId}>
              {isSubmittingReschedule ? "Rescheduling..." : "Confirm Reschedule"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PatientAppointments;
