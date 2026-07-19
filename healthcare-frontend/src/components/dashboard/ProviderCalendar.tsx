import React, { useState, useEffect, useMemo } from 'react';
import { Calendar as CalendarIcon, Clock, User, ChevronLeft, ChevronRight, Check, AlertCircle, Loader2 } from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { useToast } from '@/hooks/use-toast';
import { useAppointmentRefresh } from '@/contexts/AppointmentRefreshContext';

// Shape of a doctor returned by GET /admin/doctors
interface Doctor {
  doctor_id: string | number;
  id?: string | number;
  name?: string;
  full_name?: string;
  specialty?: string;
  specialization?: string;
  rating?: number;
  reviews?: number;
  review_count?: number;
  available_days?: string | string[];
  available_from?: string;
  available_to?: string;
  is_available?: boolean;
  profile_image_url?: string;
  [key: string]: unknown;
}

const ProviderCalendar: React.FC = () => {
  const { toast } = useToast();
  const { triggerRefresh } = useAppointmentRefresh();

  const [selectedDate, setSelectedDate] = useState<number>(new Date().getDate());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [meetingMode, setMeetingMode] = useState<'video' | 'in_person'>('video');
  const [bookingNote, setBookingNote] = useState<string>("");
  const [isBooking, setIsBooking] = useState<boolean>(false);

  // --- Doctor list state ---
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [loadingDoctors, setLoadingDoctors] = useState<boolean>(true);
  const [doctorError, setDoctorError] = useState<string | null>(null);

  // Generate next 7 days dynamically starting from today
  const datesArray = useMemo(() => {
    const datesList = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(today.getDate() + i);
      datesList.push({
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }), // "Thu"
        dayFull: d.toLocaleDateString('en-US', { weekday: 'long' }),  // "Thursday"
        dateNum: d.getDate(),
        monthName: d.toLocaleDateString('en-US', { month: 'short' }),
        year: d.getFullYear(),
        rawDate: d
      });
    }
    return datesList;
  }, []);

  const fetchDoctors = async () => {
    setLoadingDoctors(true);
    setDoctorError(null);
    try {
      const response = await apiClient.get('/admin/doctors', { skipAuthRedirect: true });
      const data = response.data;
      const list: Doctor[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.doctors)
        ? data.doctors
        : Array.isArray(data?.result)
        ? data.result
        : Array.isArray(data?.items)
        ? data.items
        : [];
      
      const normalizedList = list.map((doc: any) => ({
        ...doc,
        doctor_id: Number(doc.doctor_id ?? doc.id ?? 0),
        name: doc.name ?? doc.full_name ?? 'Unknown Doctor',
        specialization: doc.specialization ?? doc.specialty ?? 'General Practitioner',
      }));

      setDoctors(normalizedList);
      
      if (normalizedList.length > 0) {
        setSelectedDoctor(normalizedList[0]);
      }
    } catch (err: unknown) {
      console.error('Failed to fetch doctors:', err);
      const status = (err as any)?.response?.status;
      if (status === 401 || status === 403) {
        setDoctorError('Access denied. You do not have permission to view the provider list.');
      } else {
        setDoctorError('Unable to load providers. Please try again.');
      }
    } finally {
      setLoadingDoctors(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  // Helper to check if a doctor is available on a given Date object
  const isDoctorAvailableOnDate = (doctor: Doctor | null, dateObj: Date) => {
    if (!doctor) return true; // if no doctor, let all days be active for selection
    if (doctor.is_available === false) return false;
    if (!doctor.available_days) return true;

    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' }); // e.g. "Monday"
    const daysList = typeof doctor.available_days === 'string'
      ? doctor.available_days.split(',').map(d => d.trim().toLowerCase())
      : Array.isArray(doctor.available_days)
      ? doctor.available_days.map(d => String(d).trim().toLowerCase())
      : [];

    if (daysList.length === 0) return true;
    return daysList.includes(dayName.toLowerCase());
  };

  // Automatically select the first available date when the doctor switches
  useEffect(() => {
    if (selectedDoctor) {
      const availableDate = datesArray.find(d => isDoctorAvailableOnDate(selectedDoctor, d.rawDate));
      if (availableDate) {
        setSelectedDate(availableDate.dateNum);
      } else {
        setSelectedDate(datesArray[0].dateNum);
      }
      setSelectedSlot(null);
    }
  }, [selectedDoctor, datesArray]);

  // Helper to parse time string (e.g. "09:00 AM")
  const parseTime = (timeStr: string) => {
    if (!timeStr) return { hour: 9, minute: 0 };
    const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
    if (!match) return { hour: 9, minute: 0 };
    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    const meridian = match[3].toUpperCase();
    if (meridian === 'PM' && hour < 12) hour += 12;
    if (meridian === 'AM' && hour === 12) hour = 0;
    return { hour, minute };
  };

  // Helper to generate dynamic slots in 30-min intervals
  const generateSlots = (fromStr?: string, toStr?: string) => {
    const start = parseTime(fromStr || "09:00 AM");
    const end = parseTime(toStr || "06:00 PM");

    const slotsList: string[] = [];
    let currentHour = start.hour;
    let currentMinute = start.minute;

    const endHour = end.hour;
    const endMinute = end.minute;

    while (currentHour < endHour || (currentHour === endHour && currentMinute < endMinute)) {
      const h12 = currentHour % 12 === 0 ? 12 : currentHour % 12;
      const ampm = currentHour >= 12 ? 'PM' : 'AM';
      const hh = String(h12).padStart(2, '0');
      const mm = String(currentMinute).padStart(2, '0');
      slotsList.push(`${hh}:${mm} ${ampm}`);

      currentMinute += 30;
      if (currentMinute >= 60) {
        currentHour += 1;
        currentMinute -= 60;
      }
    }
    return slotsList;
  };

  const dynamicSlots = useMemo(() => {
    if (!selectedDoctor) {
      return [
        '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM',
        '11:00 AM', '11:30 AM', '01:00 PM', '01:30 PM',
        '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM',
      ];
    }
    return generateSlots(selectedDoctor.available_from, selectedDoctor.available_to);
  }, [selectedDoctor]);

  const selectedDateObj = useMemo(() => {
    return datesArray.find(d => d.dateNum === selectedDate) || datesArray[0];
  }, [selectedDate, datesArray]);

  // Helper to resolve display fields from the API response shape
  const getDoctorName = (d: Doctor) =>
    (d.name || d.full_name || 'Unknown Doctor') as string;
  const getDoctorSpecialty = (d: Doctor) =>
    (d.specialization || d.specialty || 'General Practitioner') as string;
  const getDoctorRating = (d: Doctor) =>
    typeof d.rating === 'number' ? d.rating.toFixed(1) : '—';
  const getDoctorReviews = (d: Doctor) =>
    (d.review_count ?? d.reviews ?? 0) as number;

  // Confirm booking API request handler
  const handleConfirmBooking = async () => {
    if (!selectedDoctor || !selectedSlot) return;

    setIsBooking(true);
    try {
      const time = parseTime(selectedSlot);
      const dateVal = new Date(selectedDateObj.rawDate);
      dateVal.setHours(time.hour);
      dateVal.setMinutes(time.minute);
      dateVal.setSeconds(0);

      const tzOffset = -dateVal.getTimezoneOffset(); // minutes
      const tzSign = tzOffset >= 0 ? '+' : '-';
      const tzHH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0');
      const tzMM = String(Math.abs(tzOffset) % 60).padStart(2, '0');
      const pad = (n: number) => String(n).padStart(2, '0');
      const localISO = `${dateVal.getFullYear()}-${pad(dateVal.getMonth() + 1)}-${pad(dateVal.getDate())}` +
        `T${pad(dateVal.getHours())}:${pad(dateVal.getMinutes())}:${pad(dateVal.getSeconds())}${tzSign}${tzHH}:${tzMM}`;

      const payload = {
        doctor_id: Number(selectedDoctor.doctor_id),
        scheduled_at: localISO,
        notes: bookingNote.trim() || 'Consultation booked via Availability Calendar',
        consultation_type: meetingMode,
      };

      await apiClient.post('/consultations/', payload);
      toast({ title: 'Success', description: 'Appointment booked successfully' });
      setBookingNote('');
      setSelectedSlot(null);
      await triggerRefresh();
    } catch (err) {
      console.error('Booking error:', err);
      toast({
        title: 'Booking Failed',
        description: 'Could not schedule appointment. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 w-full">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Provider List */}
        <div className="lg:col-span-1 space-y-4">
          <h3 className="text-sm font-black text-gray-800 uppercase tracking-wider">Select Provider</h3>

          {/* Loading skeletons */}
          {loadingDoctors && (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="p-4 bg-white rounded-2xl border border-gray-100 shadow-sm animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gray-105" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 bg-gray-105 rounded w-3/4" />
                      <div className="h-2 bg-gray-105 rounded w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error state */}
          {!loadingDoctors && doctorError && (
            <div className="p-4 bg-red-50 rounded-2xl border border-red-100 flex flex-col items-center gap-2 text-center">
              <AlertCircle size={24} className="text-red-400" />
              <p className="text-xs font-bold text-red-600 leading-normal">{doctorError}</p>
              <button
                onClick={fetchDoctors}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-500 text-white rounded-lg text-[10px] font-bold hover:bg-red-600 transition-colors animate-fade-in"
              >
                <Loader2 size={12} className="animate-spin" />
                Retry
              </button>
            </div>
          )}

          {/* Empty state */}
          {!loadingDoctors && !doctorError && doctors.length === 0 && (
            <div className="p-6 bg-gray-50 rounded-2xl flex flex-col items-center gap-2 text-center border border-gray-100">
              <User size={24} className="text-gray-300" />
              <p className="text-xs font-bold text-gray-400">No providers available.</p>
            </div>
          )}

          {/* Doctor cards */}
          {!loadingDoctors && !doctorError && doctors.length > 0 && (
            <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar">
              {doctors.map((d) => {
                const isSelected = selectedDoctor?.doctor_id === d.doctor_id;
                return (
                  <div
                    key={d.doctor_id}
                    onClick={() => setSelectedDoctor(isSelected ? null : d)}
                    className={`p-4 bg-white rounded-2xl border cursor-pointer transition-all shadow-sm group ${
                      isSelected
                        ? 'border-[#22C55E] ring-1 ring-[#22C55E]/30 bg-green-50/10'
                        : 'border-gray-100 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-green-100 text-[#22C55E]'
                            : 'bg-gray-100 text-gray-400 group-hover:bg-green-50 group-hover:text-[#22C55E]'
                        }`}
                      >
                        <User size={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-extrabold text-gray-800 truncate">{getDoctorName(d)}</h4>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide truncate mt-0.5">{getDoctorSpecialty(d)}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          
                        </div>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-[#22C55E] flex items-center justify-center flex-shrink-0">
                          <Check size={12} className="text-white" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Calendar and Slots */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-black text-gray-800 uppercase tracking-wider flex items-center gap-2">
                <CalendarIcon size={16} className="text-[#22C55E]" />
                Availability Calendar
              </h3>
              <div className="flex items-center gap-1">
                <button className="p-1.5 hover:bg-gray-50 rounded-lg text-gray-400 transition-colors"><ChevronLeft size={16} /></button>
                <span className="font-bold text-xs text-gray-850 mx-2">
                  {selectedDateObj.monthName} {selectedDateObj.year}
                </span>
                <button className="p-1.5 hover:bg-gray-50 rounded-lg text-gray-400 transition-colors"><ChevronRight size={16} /></button>
              </div>
            </div>

            {/* Weekly View */}
            <div className="grid grid-cols-7 gap-2.5 mb-6">
              {datesArray.map((dateObj, i) => {
                const isSelected = selectedDate === dateObj.dateNum;
                const isWorking = isDoctorAvailableOnDate(selectedDoctor, dateObj.rawDate);
                return (
                  <button
                    key={i}
                    disabled={!isWorking}
                    onClick={() => setSelectedDate(dateObj.dateNum)}
                    className={`flex flex-col items-center py-2.5 rounded-2xl transition-all ${
                      isSelected
                        ? 'bg-[#22C55E] text-white shadow-md shadow-green-100'
                        : isWorking
                        ? 'bg-gray-50 text-gray-450 hover:bg-gray-105 hover:text-gray-600'
                        : 'bg-gray-50/50 text-gray-355 cursor-not-allowed opacity-50'
                    }`}
                  >
                    <span className="text-[9px] font-bold uppercase tracking-wider mb-1">{dateObj.dayName}</span>
                    <span className="text-sm font-black">{dateObj.dateNum}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-4">
              <h4 className="text-xs font-black text-gray-850 uppercase tracking-widest flex items-center gap-2">
                <Clock size={14} className="text-[#22C55E]" />
                Available Slots
              </h4>
              {dynamicSlots.length === 0 ? (
                <div className="py-6 text-center text-xs font-bold text-gray-400 border border-dashed border-gray-150 rounded-2xl bg-gray-50">
                  No slots available for this day.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {dynamicSlots.map((slot) => (
                    <button
                      key={slot}
                      onClick={() => setSelectedSlot(slot)}
                      className={`py-2 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 ${
                        selectedSlot === slot
                          ? 'bg-[#22C55E] text-white shadow-sm'
                          : 'bg-white border border-gray-100 text-gray-500 hover:border-[#22C55E] hover:text-[#22C55E]'
                      }`}
                    >
                      {selectedSlot === slot && <Check size={12} />}
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-100 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] text-gray-455 font-bold uppercase tracking-wide">Meeting Mode</label>
                <select
                  value={meetingMode}
                  onChange={(e) => setMeetingMode(e.target.value as 'video' | 'in_person')}
                  className="w-full px-3 py-1.5 border border-gray-150 rounded-lg focus:outline-none focus:border-[#22C55E] text-xs font-semibold text-gray-700 bg-white cursor-pointer"
                >
                  <option value="video">On Video Call</option>
                  <option value="in_person">In Person</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-450 font-bold uppercase tracking-wide">Reason for Visit / Note</label>
                <input
                  type="text"
                  placeholder="e.g. Regular checkup, follow-up consult"
                  value={bookingNote}
                  onChange={(e) => setBookingNote(e.target.value)}
                  className="w-full px-3 py-1.5 border border-gray-150 rounded-lg focus:outline-none focus:border-[#22C55E] text-xs font-semibold text-gray-700 bg-white"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">Selected Appointment</p>
                <p className="text-sm font-extrabold text-gray-800 mt-0.5">
                  {selectedDoctor ? getDoctorName(selectedDoctor) : 'No provider selected'}
                </p>
                <p className="text-[11px] text-gray-450 font-bold mt-0.5">
                  {selectedDateObj.monthName} {selectedDateObj.dateNum}, {selectedDateObj.year} at {selectedSlot || '---'}
                </p>
              </div>
              <button
                disabled={!selectedSlot || !selectedDoctor || isBooking}
                onClick={handleConfirmBooking}
                className="bg-gray-900 text-white px-8 py-3 rounded-xl font-black text-xs hover:bg-gray-850 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md w-full sm:w-auto uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                {isBooking ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    Booking...
                  </>
                ) : (
                  'Confirm Booking'
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProviderCalendar;
