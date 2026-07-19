import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  Video,
  MapPin,
  User,
  Clock,
  Filter,
  Check,
  CheckCircle2,
  Loader2,
  ListFilter
} from 'lucide-react';
import { format, startOfWeek, addDays, isSameDay, startOfMonth, endOfMonth, eachDayOfInterval, addWeeks, subWeeks, addMonths, subMonths, parseISO } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/* ---------------- Types ---------------- */

interface Appointment {
  id: string | number;
  patientName: string;
  patientId: string;
  status: string;
  notes: string;
  scheduled_at: string;
  jitsi_room_id: string | null;
  created_at: string;
  updated_at: string | null;
  type: string; // 'In Person' | 'On Video Call'
  reason: string;
}

const APPOINTMENT_TYPES = [
  { name: 'Hospital Visit', color: 'bg-amber-400', bgClass: 'bg-amber-50/30 text-amber-800 border-amber-100/40 border-l-amber-400', iconColor: 'text-amber-400' },
  { name: 'Video Consultation', color: 'bg-blue-400', bgClass: 'bg-blue-50/30 text-blue-800 border-blue-100/40 border-l-blue-400', iconColor: 'text-blue-400' },
  { name: 'New Patient', color: 'bg-purple-400', bgClass: 'bg-purple-50/30 text-purple-800 border-purple-100/40 border-l-purple-400', iconColor: 'text-purple-400' },
];

const CalendarManagement: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('All');

  // Date states
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [currentView, setCurrentView] = useState<'Day' | 'Week' | 'Month'>('Week');

  // Modal Dialog states
  const [showNewAppointmentDialog, setShowNewAppointmentDialog] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [newApptPatientId, setNewApptPatientId] = useState('');
  const [newApptDate, setNewApptDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [newApptTime, setNewApptTime] = useState('10:00');
  const [newApptType, setNewApptType] = useState<'Hospital Visit' | 'Video Call'>('Video Call');
  const [newApptNotes, setNewApptNotes] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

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

  const normalizeStatus = useCallback((status?: string) => {
    const statusLower = (status || 'pending').toLowerCase();
    return statusLower === 'approved' || statusLower === 'scheduled' ? 'confirmed' : statusLower;
  }, []);

  const getVisitTypeLabel = useCallback((type?: string) => {
    const normalized = (type || '').toLowerCase().trim();
    if (
      normalized.includes('offline') ||
      normalized.includes('in-person') ||
      normalized.includes('physical') ||
      normalized === 'inperson' ||
      normalized.includes('in_person') ||
      normalized.includes('hospital') ||
      normalized.includes('clinic') ||
      normalized.includes('visit') ||
      normalized.includes('person')
    ) {
      return 'In Person';
    }
    return 'On Video Call';
  }, []);

  const toAppointment = useCallback((
    consultation: any,
    fallbackStatus?: string
  ) => {
    if (!consultation) return null;
    const pId = consultation.patient_id;
    
    // Handle both new unified /calendar format and legacy fallback formats
    const resolvedName = consultation.patient_name || consultation.patientName || `Patient #${pId || 'unknown'}`;
    const resolvedType = consultation.consultation_type || consultation.type || '';
    const resolvedReason = consultation.notes || consultation.reason || 'Telehealth Consultation';

    return {
      id: consultation.id ?? consultation.consultation_id ?? consultation.appointment_id,
      patientName: resolvedName,
      patientId: `P-${pId || 'unknown'}`,
      status: normalizeStatus(consultation.status || fallbackStatus),
      notes: consultation.notes || consultation.reason || 'No notes provided',
      scheduled_at: consultation.scheduled_at || consultation.appointment_time || consultation.date || '',
      jitsi_room_id: consultation.jitsi_url || consultation.jitsi_room_id || consultation.jitsi_room || null,
      created_at: consultation.created_at || '',
      updated_at: consultation.updated_at || null,
      type: getVisitTypeLabel(resolvedType),
      reason: resolvedReason
    };
  }, [normalizeStatus, getVisitTypeLabel]);

  /* ---------------- API Fetch & Mapping ---------------- */

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      // Calculate union range of visible calendars (Day, Week, Month, and Right Sidebar Mini Calendar)
      const rangeStart = selectedDate < currentWeekStart ? selectedDate : currentWeekStart;
      const rangeEnd = selectedDate > addDays(currentWeekStart, 6) ? selectedDate : addDays(currentWeekStart, 6);
      
      const monthStart = startOfMonth(selectedDate);
      const monthGridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
      const monthGridEnd = addDays(monthGridStart, 41);
      
      const miniStart = startOfWeek(startOfMonth(calendarMonth), { weekStartsOn: 1 });
      const miniEnd = addDays(miniStart, 34);
      
      const finalStart = rangeStart < monthGridStart ? (rangeStart < miniStart ? rangeStart : miniStart) : (monthGridStart < miniStart ? monthGridStart : miniStart);
      const finalEnd = rangeEnd > monthGridEnd ? (rangeEnd > miniEnd ? rangeEnd : miniEnd) : (monthGridEnd > miniEnd ? monthGridEnd : miniEnd);

      const startDateStr = format(finalStart, 'yyyy-MM-dd');
      const endDateStr = format(finalEnd, 'yyyy-MM-dd');

      const [calendarRes, patientsRes] = await Promise.all([
        apiClient.get('/consultations/calendar', {
          params: { start_date: startDateStr, end_date: endDateStr },
          skipAuthRedirect: true
        }).catch(() => ({ data: [] })),
        apiClient.get('/patients/all', { skipAuthRedirect: true }).catch(() => ({ data: [] })),
      ]);

      const calendarList = Array.isArray(calendarRes?.data) ? calendarRes.data : [];
      const patientsData = patientsRes?.data;
      const patientsList = Array.isArray(patientsData)
        ? patientsData
        : Array.isArray(patientsData?.patients)
          ? patientsData.patients
          : Array.isArray(patientsData?.data)
            ? patientsData.data
            : [];

      setPatients(patientsList);

      const backendAppts = calendarList.map((c: any) => toAppointment(c)).filter(Boolean) as Appointment[];
      setAppointments(backendAppts);
    } catch (error) {
      console.error('Failed to load appointments for calendar view:', error);
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, calendarMonth, currentWeekStart, toAppointment]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments, refreshCount]);

  // Date manipulation
  const handlePrev = () => {
    if (currentView === 'Day') {
      setSelectedDate(prev => {
        const nextDate = addDays(prev, -1);
        setCurrentWeekStart(startOfWeek(nextDate, { weekStartsOn: 1 }));
        setCalendarMonth(nextDate);
        return nextDate;
      });
    } else if (currentView === 'Week') {
      setSelectedDate(prev => {
        const nextDate = subWeeks(prev, 1);
        setCurrentWeekStart(startOfWeek(nextDate, { weekStartsOn: 1 }));
        setCalendarMonth(nextDate);
        return nextDate;
      });
    } else { // Month
      setSelectedDate(prev => {
        const nextDate = subMonths(prev, 1);
        setCurrentWeekStart(startOfWeek(nextDate, { weekStartsOn: 1 }));
        setCalendarMonth(nextDate);
        return nextDate;
      });
    }
  };

  const handleNext = () => {
    if (currentView === 'Day') {
      setSelectedDate(prev => {
        const nextDate = addDays(prev, 1);
        setCurrentWeekStart(startOfWeek(nextDate, { weekStartsOn: 1 }));
        setCalendarMonth(nextDate);
        return nextDate;
      });
    } else if (currentView === 'Week') {
      setSelectedDate(prev => {
        const nextDate = addWeeks(prev, 1);
        setCurrentWeekStart(startOfWeek(nextDate, { weekStartsOn: 1 }));
        setCalendarMonth(nextDate);
        return nextDate;
      });
    } else { // Month
      setSelectedDate(prev => {
        const nextDate = addMonths(prev, 1);
        setCurrentWeekStart(startOfWeek(nextDate, { weekStartsOn: 1 }));
        setCalendarMonth(nextDate);
        return nextDate;
      });
    }
  };

  const handleGoToToday = () => {
    const today = new Date();
    setSelectedDate(today);
    setCurrentWeekStart(startOfWeek(today, { weekStartsOn: 1 }));
    setCalendarMonth(today);
  };

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  const displayDays = useMemo(() => {
    return currentView === 'Day' ? [selectedDate] : weekDays;
  }, [currentView, selectedDate, weekDays]);

  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(selectedDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [selectedDate]);

  const navigationRangeLabel = useMemo(() => {
    if (currentView === 'Day') {
      return format(selectedDate, 'EEEE, MMMM dd, yyyy');
    } else if (currentView === 'Week') {
      const start = currentWeekStart;
      const end = addDays(currentWeekStart, 6);
      return `${format(start, 'MMMM d')} – ${format(end, isSameDay(start, end) ? 'd, yyyy' : 'MMMM d, yyyy')}`;
    } else { // Month
      return format(selectedDate, 'MMMM yyyy');
    }
  }, [currentView, selectedDate, currentWeekStart]);

  const getApptStyle = useCallback((appt: Appointment) => {
    const reason = (appt.reason || appt.notes || '').toLowerCase();
    const type = (appt.type || '').toLowerCase();

    if (type.includes('video') || type.includes('call') || type.includes('tele')) {
      return APPOINTMENT_TYPES[1]; // Video Consultation (Blue)
    }
    if (reason.includes('new') || reason.includes('first')) {
      return APPOINTMENT_TYPES[2]; // New Patient (Purple)
    }
    return APPOINTMENT_TYPES[0]; // Hospital Visit (Emerald/Green)
  }, []);

  // Filtered appointments
  const filteredAppointments = useMemo(() => {
    let list = appointments;

    // Search query matching
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(a =>
        a.patientName.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q) ||
        a.notes.toLowerCase().includes(q)
      );
    }

    // Type filter
    if (selectedTypeFilter !== 'All') {
      list = list.filter(a => {
        const style = getApptStyle(a);
        return style.name === selectedTypeFilter;
      });
    }

    return list;
  }, [appointments, searchQuery, selectedTypeFilter, getApptStyle]);

  // Hour slots for grid rendering (8 AM to 6 PM)
  const hourSlots = Array.from({ length: 11 }, (_, i) => i + 8); // [8, 9, 10, ..., 18]

  const formatHourLabel = (hour: number) => {
    if (hour === 12) return '12 PM';
    return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
  };

  // Mini-calendar generation
  const miniCalendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(calendarMonth), { weekStartsOn: 1 });
    const end = endOfMonth(calendarMonth);
    const totalDays = 35; // 5 weeks standard grid
    return Array.from({ length: totalDays }, (_, i) => addDays(start, i));
  }, [calendarMonth]);

  const handleMiniMonthPrev = () => setCalendarMonth(prev => subMonths(prev, 1));
  const handleMiniMonthNext = () => setCalendarMonth(prev => addMonths(prev, 1));

  // Today Summary Counts
  const todaySummary = useMemo(() => {
    const dayAppts = appointments.filter(a => {
      const d = parseDateSafe(a.scheduled_at);
      return isSameDay(d, selectedDate);
    });

    const hospital = dayAppts.filter(a => getApptStyle(a).name === 'Hospital Visit').length;
    const video = dayAppts.filter(a => getApptStyle(a).name === 'Video Consultation').length;
    const newPatients = dayAppts.filter(a => getApptStyle(a).name === 'New Patient').length;

    return {
      total: dayAppts.length,
      hospital,
      video,
      newPatients
    };
  }, [appointments, selectedDate, parseDateSafe, getApptStyle]);

  // Appointment Submission
  const handleNewAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newApptPatientId || !newApptDate || !newApptTime || !newApptNotes.trim()) {
      toast({
        title: 'Validation Error',
        description: 'Please select a patient, date, time, and reason.',
        variant: 'destructive',
      });
      return;
    }

    setIsBooking(true);
    try {
      const selectedDateTime = new Date(`${newApptDate}T${newApptTime}`);
      const altId1 = (user as unknown as Record<string, unknown>)?._id;
      const altId2 = (user as unknown as Record<string, unknown>)?.userId;
      const altId3 = (user as unknown as Record<string, unknown>)?.user_id;
      const resolvedDoctorId = user
        ? (user.id ? String(user.id) : (altId1 ? String(altId1) : (altId2 ? String(altId2) : (altId3 ? String(altId3) : '1'))))
        : '1';

      const payload = {
        doctor_id: resolvedDoctorId,
        patient_id: Number(newApptPatientId),
        scheduled_at: selectedDateTime.toISOString().replace('.000Z', ''),
        notes: newApptNotes.trim(),
        consultation_type: newApptType === 'Video Call' ? 'telehealth' : 'offline consultation'
      };

      await apiClient.post('/consultations/', payload);

      toast({
        title: 'Appointment Scheduled',
        description: 'New consultation has been successfully saved to the backend database.',
      });

      // Clear input fields
      setNewApptNotes('');
      setShowNewAppointmentDialog(false);
      setRefreshCount(prev => prev + 1);
    } catch (error: any) {
      console.error('Failed to schedule appointment:', error);
      toast({
        title: 'Scheduling Error',
        description: error?.response?.data?.message || 'Could not save appointment to backend.',
        variant: 'destructive',
      });
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500 pb-12">
      {/* Calendar Header Panel */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
        <div>
          <h2 className="text-4xl font-black text-green-500 tracking-tight flex items-center gap-2.5">
            {/* <CalendarIcon className="text-green-400 h-8 w-8" /> */}
            Calendar
          </h2>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mt-1">
            View and manage your schedule
          </p>
        </div>

        {/* Search, Filter & Quick Actions */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search bar */}
          <div className="relative group min-w-[240px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-600 transition-colors" size={16} />
            <input
              type="text"
              placeholder="Search patients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-semibold text-gray-700 w-full"
            />
          </div>

          {/* Type Filter Select */}
          <div className="flex items-center bg-gray-50 rounded-full border border-gray-100 px-3 py-1">
            <ListFilter size={14} className="text-gray-400 mr-1.5" />
            <select
              value={selectedTypeFilter}
              onChange={(e) => setSelectedTypeFilter(e.target.value)}
              className="bg-transparent border-0 focus:outline-none focus:ring-0 text-xs font-bold text-gray-600 py-1.5 cursor-pointer"
            >
              <option value="All">All Types</option>
              <option value="Hospital Visit">Hospital Visit</option>
              <option value="Video Consultation">Video Consultation</option>
              <option value="New Patient">New Patient</option>
            </select>
          </div>

          {/* "+ New Appointment" Action Button */}
          <Button
            onClick={() => setShowNewAppointmentDialog(true)}
            className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-full font-bold flex items-center gap-2 shadow-sm transition-all text-xs"
          >
            <Plus size={16} />
            New Appointment
          </Button>
        </div>
      </div>

      {/* Main Grid: Left Calendar Area (3/4) & Right Widgets Panel (1/4) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Column - Weekly Timeline Grid */}
        <div className="lg:col-span-3 bg-white rounded-[32px] border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          {/* Grid Navigation Header */}
          <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Range and Prev/Next */}
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={handleGoToToday}
                className="rounded-full font-bold text-xs border-gray-200 px-4"
              >
                Today
              </Button>
              <div className="flex items-center border border-gray-100 rounded-full bg-gray-50/50 p-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handlePrev}
                  className="rounded-full h-8 w-8 hover:bg-white text-gray-500"
                >
                  <ChevronLeft size={16} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleNext}
                  className="rounded-full h-8 w-8 hover:bg-white text-gray-500"
                >
                  <ChevronRight size={16} />
                </Button>
              </div>
              <span className="text-sm font-extrabold text-gray-800 tracking-tight sm:ml-2">
                {navigationRangeLabel}
              </span>
            </div>

            {/* Switcher Triggers */}
            <div className="flex bg-gray-100/80 p-1 rounded-xl">
              {['Day', 'Week', 'Month'].map((view) => (
                <button
                  key={view}
                  onClick={() => setCurrentView(view as any)}
                  className={`py-1.5 px-4 rounded-lg text-xs font-bold transition-all ${view === currentView
                    ? 'bg-white text-green-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800'
                    }`}
                >
                  {view}
                </button>
              ))}
            </div>
          </div>

          {/* Time & Days Columns Layout */}
          <div className="flex-1 overflow-x-auto">
            <div className="min-w-[800px] flex flex-col">
              {currentView !== 'Month' ? (
                <>
                  {/* Days Header Row */}
                  <div className="flex border-b border-gray-100 bg-gray-50/50">
                    {/* Blank space for hour labels */}
                    <div className="w-[80px] shrink-0 border-r border-gray-100" />
                    {/* Day headers */}
                    {displayDays.map((dayDate, i) => {
                      const isSelected = isSameDay(dayDate, selectedDate);
                      const isRealToday = isSameDay(dayDate, new Date());
                      return (
                        <div
                          key={i}
                          onClick={() => setSelectedDate(dayDate)}
                          className={`flex-1 py-4 flex flex-col items-center justify-center border-r border-gray-100 last:border-r-0 cursor-pointer transition-colors hover:bg-gray-100/30 ${isSelected ? 'bg-blue-50/20' : ''
                            }`}
                        >
                          <span className={`text-[10px] font-black uppercase tracking-widest ${isRealToday ? 'text-blue-600 font-extrabold' : 'text-gray-400'}`}>
                            {format(dayDate, currentView === 'Day' ? 'EEEE' : 'EEE')}
                          </span>
                          <div className={`mt-1.5 w-8 h-8 flex items-center justify-center rounded-full text-sm font-black transition-all ${
                            isSelected
                              ? 'bg-blue-600 text-white shadow-sm shadow-blue-200'
                              : isRealToday
                                ? 'border-2 border-blue-650 text-blue-650 bg-blue-50/40'
                                : 'text-gray-800'
                            }`}>
                            {format(dayDate, 'd')}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Grid content rows */}
                  <div className="relative max-h-[600px] overflow-y-auto scrollbar-thin">
                    {hourSlots.map((hour) => (
                      <div key={hour} className="flex border-b border-gray-100 last:border-b-0 min-h-[90px]">
                        {/* Hour label */}
                        <div className="w-[80px] shrink-0 p-3 text-right border-r border-gray-100 flex items-start justify-end">
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            {formatHourLabel(hour)}
                          </span>
                        </div>

                        {/* cells for display days */}
                        {displayDays.map((dayDate, dIdx) => {
                          const cellAppts = filteredAppointments
                            .filter((appt) => {
                              const apptDate = parseDateSafe(appt.scheduled_at);
                              return isSameDay(apptDate, dayDate) && apptDate.getHours() === hour;
                            })
                            .sort((a, b) => parseDateSafe(a.scheduled_at).getTime() - parseDateSafe(b.scheduled_at).getTime());

                          const isSelectedCellDay = isSameDay(dayDate, selectedDate);

                          return (
                            <div
                              key={dIdx}
                              onClick={() => {
                                setSelectedDate(dayDate);
                              }}
                              className={`flex-1 p-2 border-r border-gray-100 last:border-r-0 flex flex-col justify-between relative group transition-colors min-h-[90px] ${isSelectedCellDay ? 'bg-blue-50/10' : 'hover:bg-gray-50/20'
                                }`}
                            >
                              {cellAppts.length > 0 && (
                                <div className={`grid gap-2 w-full h-full pb-4 ${
                                  cellAppts.length === 1
                                    ? 'grid-cols-1'
                                    : cellAppts.length === 2
                                      ? 'grid-cols-2'
                                      : 'grid-cols-2 lg:grid-cols-3'
                                }`}>
                                  {cellAppts.map((appt) => {
                                    const style = getApptStyle(appt);
                                    const parsedTime = parseDateSafe(appt.scheduled_at);
                                    return (
                                      <div
                                        key={appt.id}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedAppointment(appt);
                                          setShowDetails(true);
                                        }}
                                        className={`rounded-xl p-2.5 text-left border border-l-4 transition-all hover:scale-[1.02] hover:shadow-md cursor-pointer flex flex-col justify-between h-full min-h-[75px] ${style.bgClass}`}
                                      >
                                        <div className="flex items-center justify-between gap-1 mb-1.5">
                                          <span className="text-[9px] font-black uppercase tracking-wider bg-white/60 px-1.5 py-0.5 rounded-full shrink-0">
                                            {format(parsedTime, 'hh:mm a')}
                                          </span>
                                          {appt.type.toLowerCase().includes('video') && (
                                            <Video size={11} className={style.iconColor} />
                                          )}
                                        </div>
                                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                                          <h4 className="text-xs font-black truncate text-gray-900 leading-tight">{appt.patientName}</h4>
                                          <p className="text-[10px] font-bold text-gray-500 truncate mt-0.5">{appt.reason}</p>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Quick Schedule Hover Button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDate(dayDate);
                                  setNewApptDate(format(dayDate, 'yyyy-MM-dd'));
                                  setNewApptTime(`${String(hour).padStart(2, '0')}:00`);
                                  setShowNewAppointmentDialog(true);
                                }}
                                className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-all bg-green-600 hover:bg-green-700 text-white rounded-full p-1.5 shadow-md hover:scale-110 z-10 duration-200 cursor-pointer"
                                title={`Schedule appointment at ${formatHourLabel(hour)}`}
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  {/* Month Headers */}
                  <div className="flex border-b border-gray-100 bg-gray-50/50">
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((dayName) => (
                      <div key={dayName} className="flex-1 py-3 text-center border-r border-gray-100 last:border-r-0">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                          {dayName}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Month Grid cells */}
                  <div className="grid grid-cols-7 border-b border-gray-100 bg-white">
                    {monthDays.map((dayDate, idx) => {
                      const isSelected = isSameDay(dayDate, selectedDate);
                      const isCurrentMonthDay = dayDate.getMonth() === selectedDate.getMonth();
                      const isToday = isSameDay(dayDate, new Date()); // anchor today
                      const dayAppts = filteredAppointments
                        .filter((appt) => {
                          const apptDate = parseDateSafe(appt.scheduled_at);
                          return isSameDay(apptDate, dayDate);
                        })
                        .sort((a, b) => parseDateSafe(a.scheduled_at).getTime() - parseDateSafe(b.scheduled_at).getTime());

                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            setSelectedDate(dayDate);
                            setCurrentWeekStart(startOfWeek(dayDate, { weekStartsOn: 1 }));
                          }}
                          className={`min-h-[110px] p-2 border-r border-b border-gray-100 flex flex-col justify-between cursor-pointer transition-colors group ${isSelected ? 'bg-blue-50/10' : 'hover:bg-gray-50/30'
                            }`}
                        >
                          {/* Day Number Header */}
                          <div className="flex items-center justify-between mb-1">
                            <span 
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDate(dayDate);
                                setCurrentWeekStart(startOfWeek(dayDate, { weekStartsOn: 1 }));
                                setCurrentView('Day');
                              }}
                              className={`text-[10px] font-bold cursor-pointer hover:underline hover:text-blue-600 transition-colors ${isCurrentMonthDay ? 'text-gray-700' : 'text-gray-300'
                              } ${isToday ? 'bg-blue-600 text-white w-5 h-5 rounded-full flex items-center justify-center font-black shadow-sm' : ''
                              }`}
                              title="Click to view details for this day"
                            >
                              {format(dayDate, 'd')}
                            </span>
                            {dayAppts.length > 0 && (
                              <span 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDate(dayDate);
                                  setCurrentWeekStart(startOfWeek(dayDate, { weekStartsOn: 1 }));
                                  setCurrentView('Day');
                                }}
                                className="text-[8px] font-black text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full shrink-0 cursor-pointer hover:bg-blue-100 transition-colors"
                                title="Click to view all appointments for this day"
                              >
                                {dayAppts.length}
                              </span>
                            )}
                          </div>

                          {/* List of events inside this day (max 3, else +more) */}
                          <div className="flex-1 space-y-1 overflow-y-auto max-h-[75px] scrollbar-none mt-1">
                            {dayAppts.slice(0, 3).map((appt) => {
                              const style = getApptStyle(appt);
                              const parsedTime = parseDateSafe(appt.scheduled_at);
                              return (
                                <div
                                  key={appt.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedAppointment(appt);
                                    setShowDetails(true);
                                  }}
                                  className={`rounded-lg px-1.5 py-0.5 text-[9px] font-black truncate border border-l-2 text-left leading-tight ${style.bgClass}`}
                                  title={`${appt.patientName} (${format(parsedTime, 'hh:mm a')}) - ${appt.reason}`}
                                >
                                  {format(parsedTime, 'h:mm a')} {appt.patientName}
                                </div>
                              );
                            })}
                            {dayAppts.length > 3 && (
                              <p 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDate(dayDate);
                                  setCurrentWeekStart(startOfWeek(dayDate, { weekStartsOn: 1 }));
                                  setCurrentView('Day');
                                }}
                                className="text-[8px] font-black text-blue-650 hover:underline text-left pl-1 cursor-pointer transition-all"
                                title="Click to view all appointments for this day"
                              >
                                + {dayAppts.length - 3} more
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Column - Side Widgets Panel */}
        <div className="lg:col-span-1 space-y-6">
          {/* Mini month calendar widget */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm flex flex-col">
            {/* Mini Calendar Header */}
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-black text-gray-800 tracking-tight">
                {format(calendarMonth, 'MMMM yyyy')}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleMiniMonthPrev}
                  className="h-8 w-8 rounded-full text-gray-500"
                >
                  <ChevronLeft size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleMiniMonthNext}
                  className="h-8 w-8 rounded-full text-gray-500"
                >
                  <ChevronRight size={14} />
                </Button>
              </div>
            </div>

            {/* Mini Calendar Days grid */}
            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => (
                <span key={day} className="text-[10px] font-black text-gray-400 uppercase tracking-widest py-1">
                  {day}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {miniCalendarDays.map((dayDate, idx) => {
                const isSelected = isSameDay(dayDate, selectedDate);
                const isCurrentMonthDay = dayDate.getMonth() === calendarMonth.getMonth();
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      setSelectedDate(dayDate);
                      setCurrentWeekStart(startOfWeek(dayDate, { weekStartsOn: 1 }));
                    }}
                    className={`h-7 w-7 rounded-full text-xs font-bold flex items-center justify-center mx-auto transition-all ${isSelected
                        ? 'bg-blue-600 text-white font-black shadow-sm'
                        : isCurrentMonthDay
                          ? 'text-gray-700 hover:bg-gray-100'
                          : 'text-gray-300 hover:bg-gray-50'
                      }`}
                  >
                    {format(dayDate, 'd')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Appointment Types Legend widget */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-4">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">
              Appointment Types
            </h3>
            <div className="space-y-3">
              {APPOINTMENT_TYPES.map((type) => (
                <div key={type.name} className="flex items-center gap-3.5">
                  <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${type.color}`} />
                  <span className="text-xs font-bold text-gray-700">{type.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Today's Summary Metrics widget */}
          <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm space-y-5">
            <div>
              <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">
                Today's Summary
              </h3>
              <p className="text-xs font-bold text-gray-700 mt-1">
                {format(selectedDate, 'EEEE, MMM d, yyyy')}
              </p>
            </div>

            <div className="space-y-3.5">
              {[
                { label: 'Total Appointments', value: todaySummary.total, textClass: 'text-blue-600 font-extrabold text-sm' },
                { label: 'Hospital Visits', value: todaySummary.hospital, textClass: 'text-gray-800' },
                { label: 'Video Consultations', value: todaySummary.video, textClass: 'text-gray-800' },
                { label: 'New Patients', value: todaySummary.newPatients, textClass: 'text-gray-800' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between border-b border-gray-50 pb-2 last:border-b-0">
                  <span className="text-xs font-semibold text-gray-500">{item.label}</span>
                  <span className={`text-xs font-black ${item.textClass}`}>{item.value}</span>
                </div>
              ))}
            </div>

            <Button
              onClick={() => {
                setCurrentWeekStart(startOfWeek(selectedDate, { weekStartsOn: 1 }));
                setCurrentView('Day');
              }}
              className="w-full bg-green-50 hover:bg-green-100 text-green-600 rounded-2xl h-11 font-bold text-xs"
            >
              View Full Day
            </Button>
          </div>
        </div>
      </div>

      {/* New Appointment Scheduling dialog modal */}
      <Dialog open={showNewAppointmentDialog} onOpenChange={setShowNewAppointmentDialog}>
        <DialogContent className="sm:max-w-md bg-white rounded-[32px] p-6 border-0 shadow-2xl">
          <DialogHeader className="border-b border-gray-150 pb-4 mb-4">
            <DialogTitle className="text-lg font-black text-gray-900 flex items-center gap-2">
              <CalendarIcon className="text-blue-600" size={20} />
              Schedule New Appointment
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-400 font-semibold mt-1">
              Select a patient and consultation details to save to backend records.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleNewAppointmentSubmit} className="space-y-4">
            {/* Select Patient */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Patient</label>
              <Select value={newApptPatientId} onValueChange={setNewApptPatientId}>
                <SelectTrigger className="w-full h-11 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-bold text-gray-700">
                  <SelectValue placeholder="Select patient..." />
                </SelectTrigger>
                <SelectContent className="bg-white max-h-56">
                  {patients.map((p) => {
                    const name = p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim();
                    const ageGender = `${p.age ? `${p.age} Y` : ''} ${p.gender || ''}`.trim();
                    return (
                      <SelectItem key={p.id} value={String(p.patient_id || p.id)}>
                        <span className="font-semibold text-xs text-gray-800">{name}</span>
                        {ageGender && <span className="text-[10px] font-bold text-gray-400 ml-2">({ageGender})</span>}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Visit Type selector */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Consultation Type</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { name: 'Video Call', desc: 'On Telehealth' },
                  { name: 'Hospital Visit', desc: 'Physical Outpatient' }
                ].map((typeOption) => {
                  const isSel = newApptType === typeOption.name;
                  return (
                    <button
                      key={typeOption.name}
                      type="button"
                      onClick={() => setNewApptType(typeOption.name as any)}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${isSel
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                          : 'border-gray-100 bg-gray-50 hover:border-gray-250'
                        }`}
                    >
                      <span className={`text-xs font-black ${isSel ? 'text-blue-700' : 'text-gray-800'}`}>
                        {typeOption.name}
                      </span>
                      <span className="text-[9px] font-bold text-gray-400 mt-0.5">
                        {typeOption.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date and Time inputs row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Date</label>
                <input
                  type="date"
                  value={newApptDate}
                  onChange={(e) => setNewApptDate(e.target.value)}
                  className="w-full h-11 px-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-bold text-gray-700 cursor-pointer"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Time</label>
                <input
                  type="time"
                  value={newApptTime}
                  onChange={(e) => setNewApptTime(e.target.value)}
                  className="w-full h-11 px-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-bold text-gray-700 cursor-pointer"
                  required
                />
              </div>
            </div>

            {/* Symptoms notes */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Reason / Symptoms</label>
              <textarea
                value={newApptNotes}
                onChange={(e) => setNewApptNotes(e.target.value)}
                placeholder="Reason for scheduling..."
                className="w-full min-h-[80px] p-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs font-semibold text-gray-750 resize-none leading-relaxed"
                required
              />
            </div>

            {/* Buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-150">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowNewAppointmentDialog(false)}
                className="rounded-xl h-11 px-5 font-bold border-gray-250 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isBooking}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-11 px-5 rounded-xl flex items-center gap-2 shadow-sm text-xs"
              >
                {isBooking ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Scheduling...
                  </>
                ) : (
                  <>
                    <Plus size={14} />
                    Schedule
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Appointment Details dialog modal */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="sm:max-w-md bg-white rounded-[32px] p-6 border-0 shadow-2xl">
          <DialogHeader className="border-b border-gray-150 pb-4 mb-4">
            <DialogTitle className="text-lg font-black text-gray-900 flex items-center gap-2">
              <CalendarIcon className="text-blue-600" size={20} />
              Appointment Details
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-400 font-semibold mt-1">
              Detailed breakdown of the scheduled patient consultation.
            </DialogDescription>
          </DialogHeader>

          {selectedAppointment && (
            <div className="space-y-4">
              {/* Patient Info */}
              <div className="flex items-center gap-3.5 p-4 bg-gray-50 border border-gray-100 rounded-2xl">
                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center font-black text-blue-600 border border-blue-100 text-xs">
                  {selectedAppointment.patientName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <h4 className="text-sm font-black text-gray-800">{selectedAppointment.patientName}</h4>
                  <p className="text-[10px] font-bold text-gray-400 mt-0.5">Patient ID: {selectedAppointment.patientId}</p>
                </div>
                <Badge className={`ml-auto font-black text-[9px] uppercase tracking-wider rounded-md border-transparent px-2.5 py-1 ${selectedAppointment.status === 'confirmed'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                    : 'bg-amber-50 text-amber-700 border border-amber-100'
                  }`}>
                  {selectedAppointment.status}
                </Badge>
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 border border-gray-100 p-3 rounded-xl text-left">
                  <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block">Date</span>
                  <span className="text-xs font-bold text-gray-700 mt-1 block">
                    {format(parseDateSafe(selectedAppointment.scheduled_at), 'MMMM dd, yyyy')}
                  </span>
                </div>
                <div className="bg-slate-50 border border-gray-100 p-3 rounded-xl text-left">
                  <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block">Time</span>
                  <span className="text-xs font-bold text-gray-700 mt-1 block">
                    {format(parseDateSafe(selectedAppointment.scheduled_at), 'hh:mm a')}
                  </span>
                </div>
              </div>

              {/* Consultation Type & Reason */}
              <div className="space-y-3.5 text-left">
                <div>
                  <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block">Consultation Type</span>
                  <span className="text-xs font-bold text-gray-800 mt-1 block flex items-center gap-1.5">
                    {selectedAppointment.type.toLowerCase().includes('video') ? (
                      <>
                        <Video size={14} className="text-blue-600" />
                        Video Consultation (Telehealth)
                      </>
                    ) : (
                      <>
                        <MapPin size={14} className="text-emerald-500" />
                        In-Person / Hospital Visit
                      </>
                    )}
                  </span>
                </div>

                <div>
                  <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest block">Reason for Visit</span>
                  <p className="text-xs font-semibold text-gray-700 mt-1 leading-relaxed bg-slate-50 p-3 rounded-xl border border-gray-100/50">
                    {selectedAppointment.reason || selectedAppointment.notes || 'General Consultation'}
                  </p>
                </div>
              </div>

              {/* Dialog Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-150">
                <Button
                  variant="outline"
                  onClick={() => setShowDetails(false)}
                  className="rounded-xl h-11 px-5 font-bold border-gray-250 text-xs"
                >
                  Close
                </Button>
                {selectedAppointment.type.toLowerCase().includes('video') && selectedAppointment.jitsi_room_id && (
                  <a
                    href={selectedAppointment.jitsi_room_id.startsWith('http')
                      ? selectedAppointment.jitsi_room_id
                      : `https://meet.example.local/${selectedAppointment.jitsi_room_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-[#22C55E] hover:bg-green-600 text-white font-bold h-11 px-5 rounded-xl flex items-center justify-center gap-2 shadow-sm text-xs"
                  >
                    <Video size={14} />
                    Join Call
                  </a>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CalendarManagement;