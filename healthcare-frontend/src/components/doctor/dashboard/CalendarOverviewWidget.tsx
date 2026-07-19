import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/lib/apiClient';
import { format, startOfWeek, addDays, isSameDay, subWeeks, addWeeks } from 'date-fns';

interface TimelineEvent {
  id: string | number;
  patient_name: string;
  time: string;
  type: string;
  scheduled_at: string;
}

const CalendarOverviewWidget: React.FC = () => {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(startOfWeek(new Date()));
  const [appointments, setAppointments] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Helper to parse dates safely
  const parseDateSafe = (dateStr?: string) => {
    if (!dateStr) return new Date(NaN);
    let cleanStr = dateStr.trim();
    if (cleanStr.endsWith(' IST')) {
      cleanStr = cleanStr.slice(0, -4).trim();
    }
    // Check for time-only strings
    const timeMatch = cleanStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (timeMatch) {
      const today = new Date();
      let hours = parseInt(timeMatch[1], 10);
      const minutes = parseInt(timeMatch[2], 10);
      const ampm = timeMatch[3];
      if (ampm) {
        if (ampm.toUpperCase() === 'PM' && hours < 12) hours += 12;
        if (ampm.toUpperCase() === 'AM' && hours === 12) hours = 0;
      }
      today.setHours(hours, minutes, 0, 0);
      return today;
    }
    let d = new Date(cleanStr);
    if (!isNaN(d.getTime())) return d;
    const withT = cleanStr.replace(' ', 'T');
    d = new Date(withT);
    if (!isNaN(d.getTime())) return d;
    return new Date(NaN);
  };

  useEffect(() => {
    const fetchAppointments = async () => {
      setLoading(true);
      try {
        const [patientsRes, consultationsRes] = await Promise.all([
          apiClient.get('/patients/all').catch(() => ({ data: [] })),
          apiClient.get('/consultations/').catch(() => ({ data: [] }))
        ]);

        const patientsList = Array.isArray(patientsRes.data)
          ? patientsRes.data
          : Array.isArray(patientsRes.data?.patients)
            ? patientsRes.data.patients
            : Array.isArray(patientsRes.data?.data)
              ? patientsRes.data.data
              : [];

        const patientMap = new Map<number, any>();
        patientsList.forEach((p: any) => {
          const id = Number(p.id || p.patient_id);
          if (id) patientMap.set(id, p);
        });

        const consultationsData = consultationsRes.data;
        const consultationsList = Array.isArray(consultationsData)
          ? consultationsData
          : Array.isArray(consultationsData?.consultations)
            ? consultationsData.consultations
            : Array.isArray(consultationsData?.data)
              ? consultationsData.data
              : [];

        const list: TimelineEvent[] = [];

        consultationsList.forEach((consultation: any) => {
          const dateStr = consultation.scheduled_at || consultation.appointment_time || consultation.date || consultation.time;
          const dateObj = parseDateSafe(dateStr);

          if (!isNaN(dateObj.getTime())) {
            const patientId = Number(consultation.patient_id);
            const patient = patientMap.get(patientId);

            const patientFullName = patient ? `${patient.first_name || ''} ${patient.last_name || ''}`.trim() : '';
            const patientName = consultation.patient_name || consultation.patientName || patientFullName || patient?.name || `Patient #${patientId}`;

            const rawType = (consultation.consultation_type || consultation.visit_type || consultation.type || consultation.notes || consultation.reason || 'hospital').toLowerCase();
            const notes = (consultation.notes || consultation.reason || '').toLowerCase();

            let typeLabel = 'Hospital visit';
            if (notes.includes('follow up') || notes.includes('follow-up')) {
              typeLabel = 'Follow Up';
            } else if (rawType.includes('telehealth') || rawType.includes('video') || rawType.includes('online')) {
              typeLabel = 'Online';
            }

            list.push({
              id: consultation.id || consultation.consultation_id || consultation.appointment_id || Math.random(),
              patient_name: patientName,
              time: format(dateObj, 'hh:mm a'),
              type: typeLabel,
              scheduled_at: dateStr
            });
          }
        });

        setAppointments(list);
      } catch (error) {
        console.error('Failed to fetch calendar timeline data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAppointments();
  }, []);

  // Generate 7 days of the week starting from currentWeekStart
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));

  // Navigate weeks
  const handlePrevWeek = () => {
    const prev = subWeeks(currentWeekStart, 1);
    setCurrentWeekStart(prev);
    setSelectedDate(prev); // select Sunday of that week
  };

  const handleNextWeek = () => {
    const next = addWeeks(currentWeekStart, 1);
    setCurrentWeekStart(next);
    setSelectedDate(next); // select Sunday of that week
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentWeekStart(startOfWeek(today));
    setSelectedDate(today);
  };

  // Filter events for the selected date
  const filteredEvents = appointments
    .filter(apt => {
      const aptDate = parseDateSafe(apt.scheduled_at);
      return !isNaN(aptDate.getTime()) && isSameDay(aptDate, selectedDate);
    })
    .sort((a, b) => {
      const dateA = parseDateSafe(a.scheduled_at).getTime();
      const dateB = parseDateSafe(b.scheduled_at).getTime();
      return dateA - dateB;
    });

  const getEventColors = (type: string, index: number) => {
    if (type === 'Online') {
      return {
        bg: 'bg-green-50/70 border-green-400 text-green-800',
        border: 'border-l-4 border-l-green-600',
        text: 'text-green-900',
        badge: 'text-green-500 font-medium'
      };
    }
    if (type === 'Follow Up') {
      return {
        bg: 'bg-purple-50/70 border-purple-400 text-purple-800',
        border: 'border-l-4 border-l-purple-600',
        text: 'text-purple-900',
        badge: 'text-purple-500 font-medium'
      };
    }
    // Hospital visit (Default)
    if (index % 2 === 0) {
      return {
        bg: 'bg-emerald-50/70 border-emerald-400 text-emerald-800',
        border: 'border-l-4 border-l-emerald-600',
        text: 'text-emerald-900',
        badge: 'text-emerald-500 font-medium'
      };
    } else {
      return {
        bg: 'bg-amber-50/70 border-amber-400 text-amber-800',
        border: 'border-l-4 border-l-amber-600',
        text: 'text-amber-900',
        badge: 'text-amber-500 font-medium'
      };
    }
  };

  return (
    <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col justify-between h-auto">
      <div>
        {/* Widget Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-black text-gray-800 tracking-tight flex items-center gap-2">
            Calendar Overview
          </h3>
          <div className="flex items-center gap-1">
            <button
              onClick={handlePrevWeek}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200"
            >
              <ChevronLeft size={16} className="text-gray-500" />
            </button>
            <button
              onClick={handleToday}
              className="px-2.5 py-1 text-xs font-bold text-gray-600 hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
            >
              Today
            </button>
            <button
              onClick={handleNextWeek}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200"
            >
              <ChevronRight size={16} className="text-gray-500" />
            </button>
          </div>
        </div>

        {/* Selected Month-Year label */}
        <div className="mb-4">
          <span className="text-base font-black text-gray-800">
            {format(selectedDate, 'MMMM dd, yyyy')}
          </span>
        </div>

        {/* Calendar Week Row */}
        <div className="grid grid-cols-7 gap-1 text-center mb-6">
          {weekDays.map((day, idx) => {
            const isSelected = isSameDay(day, selectedDate);
            const isTodayDay = isSameDay(day, new Date());
            return (
              <div
                key={idx}
                onClick={() => setSelectedDate(day)}
                className={`py-2 px-1 rounded-2xl cursor-pointer transition-all ${isSelected
                    ? 'bg-green-500 text-white font-bold shadow-md shadow-green-100'
                    : 'hover:bg-slate-50 text-gray-700'
                  }`}
              >
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">
                  {format(day, 'eee').slice(0, 3)}
                </p>
                <p className={`text-xs font-black mt-1 mx-auto w-6 h-6 flex items-center justify-center rounded-full ${isTodayDay && !isSelected ? 'border border-blue-400 text-blue-600' : ''
                  }`}>
                  {format(day, 'd')}
                </p>
              </div>
            );
          })}
        </div>

        {/* Timeline Events List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((s) => (
              <div key={s} className="animate-pulse bg-slate-50 rounded-2xl h-14" />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-10 text-gray-400">
            <CalendarIcon size={24} className="mx-auto mb-2 text-gray-300" />
            <p className="text-xs font-bold">No appointments scheduled</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1 scrollbar-thin">
            {filteredEvents.map((evt, index) => {
              const styles = getEventColors(evt.type, index);
              return (
                <div
                  key={evt.id}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border border-gray-100 shadow-sm ${styles.bg} ${styles.border}`}
                >
                  <span className="text-[11px] font-black text-gray-500 w-16 whitespace-nowrap">
                    {evt.time}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-black text-gray-800 truncate">
                      {evt.patient_name}
                    </h4>
                  </div>
                  <span className={`text-[10px] font-bold ${styles.badge}`}>
                    {evt.type}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Link */}
      <button
        onClick={() => navigate('/doctor/calendar')}
        className="flex items-center justify-center gap-1.5 text-xs font-black text-blue-600 hover:text-blue-700 hover:underline pt-4 mt-2 border-t border-gray-50 uppercase tracking-wider"
      >
        View Full Calendar
        <ChevronRight size={14} />
      </button>
    </div>
  );
};

export default CalendarOverviewWidget;
