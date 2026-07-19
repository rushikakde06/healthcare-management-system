import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/apiClient';
import { getDoctors } from '@/api/doctorApi';
import { useAppointmentRefresh } from '@/contexts/AppointmentRefreshContext';

interface Doctor {
  id: number;
  name: string;
  specialty?: string;
}

interface BookingFormDialogProps {
  onBookingSuccess?: () => void | Promise<void>;
  trigger?: React.ReactNode;
  defaultOpen?: boolean;
  initialDoctorId?: string;
}

const BookingFormDialog: React.FC<BookingFormDialogProps> = ({ onBookingSuccess, trigger, defaultOpen = false, initialDoctorId = "" }) => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(initialDoctorId);
  const [appointmentTime, setAppointmentTime] = useState<string>("");
  const [consultationType, setConsultationType] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { triggerRefresh } = useAppointmentRefresh();

  useEffect(() => {
    if (isOpen) {
      getDoctors()
        .then((doctorsList) => {
          const mapped = doctorsList.map((d: any) => ({
            id: Number(d.doctor_id ?? d.id),
            name: d.name ?? d.full_name ?? 'Unnamed Doctor',
            specialty: d.specialization ?? d.specialty ?? '',
            available_days: d.available_days,
            available_from: d.available_from,
            available_to: d.available_to,
            is_available: d.is_available,
          }));
          setDoctors(mapped);
          if (initialDoctorId) {
            setSelectedDoctorId(String(initialDoctorId));
          }
        })
        .catch((err) => {
          console.error('Failed to fetch doctors', err);
          setDoctors([{ id: 1, name: 'Dr. Sarah Jenkins', specialty: 'Cardiology' }]);
        });
    }
  }, [isOpen, initialDoctorId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctorId || !consultationType || !appointmentTime || !notes.trim()) {
      toast({
        title: "Validation Error",
        description: "Please select a doctor, consultation type, date/time, and reason/notes.",
        variant: "destructive",
      });
      return;
    }

    const docObj: any = doctors.find(doc => String(doc.id) === String(selectedDoctorId));
    if (docObj) {
      // 1. Check if doctor is available overall
      if (docObj.is_available === false) {
        toast({
          title: "Doctor Unavailable",
          description: `${docObj.name} is currently not available for bookings.`,
          variant: "destructive",
        });
        return;
      }

      const appointmentDate = new Date(appointmentTime);

      // 2. Check day of week availability
      if (docObj.available_days) {
        const dayName = appointmentDate.toLocaleDateString('en-US', { weekday: 'long' });
        const daysList = typeof docObj.available_days === 'string'
          ? docObj.available_days.split(',').map((d: string) => d.trim().toLowerCase())
          : Array.isArray(docObj.available_days)
          ? docObj.available_days.map((d: any) => String(d).trim().toLowerCase())
          : [];

        if (daysList.length > 0 && !daysList.includes(dayName.toLowerCase())) {
          toast({
            title: "Doctor Unavailable",
            description: `${docObj.name} is not available on ${dayName}s. Available days: ${typeof docObj.available_days === 'string' ? docObj.available_days : daysList.join(', ')}`,
            variant: "destructive",
          });
          return;
        }
      }

      // 3. Check time range availability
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

        const apptHour = appointmentDate.getHours();
        const apptMin = appointmentDate.getMinutes();

        const apptMinutesTotal = apptHour * 60 + apptMin;
        const startMinutesTotal = start.hour * 60 + start.minute;
        const endMinutesTotal = end.hour * 60 + end.minute;

        if (apptMinutesTotal < startMinutesTotal || apptMinutesTotal > endMinutesTotal) {
          toast({
            title: "Time Slot Unavailable",
            description: `${docObj.name} is only available from ${docObj.available_from} to ${docObj.available_to}.`,
            variant: "destructive",
          });
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      // Convert to ISO string preserving local timezone offset instead of UTC conversion which shifts time.
      const selectedDate = new Date(appointmentTime);
      const tzOffset = -selectedDate.getTimezoneOffset(); // minutes
      const tzSign = tzOffset >= 0 ? '+' : '-';
      const tzHH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0');
      const tzMM = String(Math.abs(tzOffset) % 60).padStart(2, '0');
      const pad = (n: number) => String(n).padStart(2, '0');
      const localISO = `${selectedDate.getFullYear()}-${pad(selectedDate.getMonth() + 1)}-${pad(selectedDate.getDate())}` +
        `T${pad(selectedDate.getHours())}:${pad(selectedDate.getMinutes())}:${pad(selectedDate.getSeconds())}${tzSign}${tzHH}:${tzMM}`;
      const payload: Record<string, unknown> = {
        doctor_id: parseInt(selectedDoctorId),
        scheduled_at: localISO,
        notes: notes,
        consultation_type: consultationType === 'offline consultation' ? 'in_person' : 'video',
      };

      const response = await apiClient.post('/consultations/', payload);
      toast({ title: "Success", description: "Appointment booked successfully" });
      setSelectedDoctorId("");
      setAppointmentTime("");
      setNotes("");
      setIsOpen(false);

      // Trigger appointment history refresh
      await triggerRefresh();
      if (onBookingSuccess) {
        await onBookingSuccess();
      }
    } catch (err) {
      console.error('Booking error:', err);
      toast({ title: "Booking Failed", description: "Could not book appointment", variant: "destructive" });
    }
    setIsSubmitting(false);
  };
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || <button className="bg-[#22C55E] text-white px-6 py-2 rounded-xl">Book Online</button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Book an Appointment</DialogTitle>
          <DialogDescription>Select a doctor and time to schedule your appointment.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {(() => {
            const selectedDoctor = doctors.find(doc => String(doc.id) === String(selectedDoctorId));
            if (!selectedDoctor) return null;

            const cleanName = selectedDoctor.name.replace(/^(Dr\.|Dr|Mr\.|Mr|Mrs\.|Mrs|Ms\.|Ms)\s+/i, '');
            const parts = cleanName.split(/\s+/).filter(Boolean);
            const initials = parts.length === 0
              ? 'DR'
              : parts.length === 1
                ? parts[0].substring(0, 2).toUpperCase()
                : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();

            return (
              <div className="flex items-center gap-3 p-3 bg-emerald-50/60 border border-emerald-100/80 rounded-xl transition-all duration-200 ease-in-out">
                <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-semibold text-sm shadow-sm shrink-0">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Selected Doctor</div>
                  <p className="text-sm font-semibold text-gray-900 truncate">{selectedDoctor.name}</p>
                  {selectedDoctor.specialty && (
                    <p className="text-xs text-gray-500 font-medium truncate">{selectedDoctor.specialty}</p>
                  )}
                </div>
              </div>
            );
          })()}
          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-800">Select Doctor</label>
            <Select onValueChange={setSelectedDoctorId} value={selectedDoctorId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a doctor" />
              </SelectTrigger>
              <SelectContent>
                {doctors.map((doc: any) => (
                  <SelectItem
                    key={doc.doctor_id ?? doc.id}
                    value={(doc.doctor_id ?? doc.id).toString()}
                  >
                    {doc.name} {doc.specialty ? `(${doc.specialty})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-800">Consultation Type</label>
            <Select onValueChange={setConsultationType} value={consultationType}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select consultation type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="telehealth">On Video Call</SelectItem>
                <SelectItem value="offline consultation">In Person</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-800">Reason for Visit / Note</label>
            <Input
              type="text"
              placeholder="e.g. Fever checkup, follow-up, physical pain"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-gray-800">
              Date & Time
            </label>
            <Input
              type="datetime-local"
              value={appointmentTime}
              onChange={(e) => setAppointmentTime(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full bg-[#22C55E] hover:bg-green-600" disabled={isSubmitting}>
            {isSubmitting ? "Booking..." : "Confirm Booking"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default BookingFormDialog;
