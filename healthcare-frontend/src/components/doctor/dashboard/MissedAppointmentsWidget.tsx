import React, { useState, useEffect } from 'react';
import { CalendarX, User, PhoneCall, Mail } from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { isBefore, startOfToday } from 'date-fns';

interface MissedAppointment {
  id: string | number;
  patient: string;
  time: string;
}

const MissedAppointmentsWidget: React.FC = () => {
  const [missed, setMissed] = useState<MissedAppointment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const parseDateSafe = (dateStr?: string) => {
    if (!dateStr) return new Date(NaN);
    let cleanStr = dateStr.trim();
    if (cleanStr.endsWith(' IST')) {
      cleanStr = cleanStr.slice(0, -4).trim();
    }
    let d = new Date(cleanStr);
    if (!isNaN(d.getTime())) return d;
    const withT = cleanStr.replace(' ', 'T');
    d = new Date(withT);
    if (!isNaN(d.getTime())) return d;
    return new Date(NaN);
  };

  useEffect(() => {
    const fetchMissed = async () => {
      try {
        const response = await apiClient.get('/patients/all');
        const data = response.data;
        const patientsList = Array.isArray(data)
          ? data
          : Array.isArray(data?.patients)
            ? data.patients
            : Array.isArray(data?.data)
              ? data.data
              : [];

        const todayStart = startOfToday();
        const list: MissedAppointment[] = [];

        patientsList.forEach((patient: any) => {
          const patientFullName = `${patient?.first_name || ''} ${patient?.last_name || ''}`.trim();
          const patientName = patient.name || patient.patient_name || patient.patientName || patientFullName || `Patient #${patient.id || patient.patient_id}`;

          const consultations = Array.isArray(patient.consultations) ? patient.consultations : [];
          consultations.forEach((consultation: any) => {
            const dateStr = consultation.scheduled_at || consultation.appointment_time || consultation.date || consultation.time;
            const dateObj = parseDateSafe(dateStr);

            if (!isNaN(dateObj.getTime())) {
              const status = (consultation.status || '').toLowerCase();
              if (isBefore(dateObj, todayStart) && status !== 'completed' && status !== 'done' && status !== 'closed') {
                const formattedTime = new Date(dateObj).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });
                
                list.push({
                  id: consultation.id || consultation.consultation_id || Math.random(),
                  patient: patientName,
                  time: formattedTime
                });
              }
            }
          });
        });

        list.sort((a, b) => {
          const dateA = new Date(a.time).getTime() || 0;
          const dateB = new Date(b.time).getTime() || 0;
          return dateB - dateA;
        });

        setMissed(list.slice(0, 3));
      } catch (error) {
        console.error('Failed to fetch missed visits:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchMissed();
  }, []);

  return (
    <div className="bg-white rounded-[32px] p-5 shadow-sm border border-gray-100 min-h-[210px] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-600">
              <CalendarX size={20} />
            </div>
            <h3 className="text-xl font-black text-gray-800">Missed Visits</h3>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((s) => (
              <div key={s} className="animate-pulse bg-slate-50 rounded-2xl h-11" />
            ))}
          </div>
        ) : missed.length === 0 ? (
          <div className="text-center py-6 text-xs font-semibold text-gray-400">
            No missed visits
          </div>
        ) : (
          <div className="space-y-3">
            {missed.map((item) => (
              <div key={item.id} className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-gray-300">
                    <User size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800 text-sm">{item.patient}</h4>
                    <p className="text-[10px] text-gray-400 font-bold">{item.time}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button className="p-2 bg-gray-50 text-gray-400 rounded-lg hover:text-[#22C55E] transition-colors">
                    <PhoneCall size={14} />
                  </button>
                  <button className="p-2 bg-gray-50 text-gray-400 rounded-lg hover:text-[#22C55E] transition-colors">
                    <Mail size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MissedAppointmentsWidget;
