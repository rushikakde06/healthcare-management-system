import React, { useState, useEffect } from 'react';
import { User, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/lib/apiClient';
import { format, isToday, isYesterday, parseISO } from 'date-fns';

interface CompletedConsultation {
  id: string | number;
  patient_name: string;
  reason: string;
  completed_at: string;
}

const RecentConsultationsWidget: React.FC = () => {
  const navigate = useNavigate();
  const [consultations, setConsultations] = useState<CompletedConsultation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Helper to parse dates safely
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
    const fetchRecentCompleted = async () => {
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

        const list: CompletedConsultation[] = [];

        patientsList.forEach((patient: any) => {
          const patientFullName = `${patient?.first_name || ''} ${patient?.last_name || ''}`.trim();
          const patientName = patient.name || patient.patient_name || patient.patientName || patientFullName || `Patient #${patient.id || patient.patient_id}`;

          const consultations = Array.isArray(patient.consultations) ? patient.consultations : [];
          consultations.forEach((consultation: any) => {
            const status = (consultation.status || '').toLowerCase();
            if (status === 'completed' || status === 'done' || status === 'closed') {
              const dateStr = consultation.updated_at || consultation.scheduled_at || consultation.appointment_time || consultation.date || consultation.time;
              list.push({
                id: consultation.id || consultation.consultation_id || consultation.appointment_id || Math.random(),
                patient_name: patientName,
                reason: consultation.notes || consultation.reason || 'General Consultation',
                completed_at: dateStr
              });
            }
          });
        });

        // Sort by completion date descending (newest completed first)
        list.sort((a, b) => {
          const dateA = parseDateSafe(a.completed_at).getTime() || 0;
          const dateB = parseDateSafe(b.completed_at).getTime() || 0;
          return dateB - dateA;
        });

        setConsultations(list.slice(0, 3));
      } catch (error) {
        console.error('Failed to fetch completed consultations for widget:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecentCompleted();
  }, []);

  const getRelativeTimeLabel = (dateStr?: string) => {
    const dateObj = parseDateSafe(dateStr);
    if (isNaN(dateObj.getTime())) return 'TBD';
    
    if (isToday(dateObj)) {
      return format(dateObj, 'hh:mm a');
    }
    if (isYesterday(dateObj)) {
      return 'Yesterday';
    }
    return format(dateObj, 'dd MMM yyyy');
  };

  const displayList = consultations;

  return (
    <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col justify-between h-[210px]">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-3.5">
          <h3 className="text-sm font-black text-gray-800 tracking-tight">
            Recent Consultations
          </h3>
          <button 
            onClick={() => navigate('/doctor/consultations')}
            className="text-[10px] font-bold text-blue-600 hover:underline uppercase tracking-wider"
          >
            View All
          </button>
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((s) => (
              <div key={s} className="animate-pulse bg-slate-50 rounded-xl h-10" />
            ))}
          </div>
        ) : displayList.length === 0 ? (
          <div className="text-center py-6 text-xs font-semibold text-gray-400">
            No recent consultations completed
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayList.map((item) => {
              const timeLabel = getRelativeTimeLabel(item.completed_at);
              const nameInitial = item.patient_name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              return (
                <div key={item.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {/* Circle initials avatar */}
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-[10px] text-gray-600 border border-slate-200 flex-shrink-0">
                      {nameInitial}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-gray-800 truncate leading-tight">
                        {item.patient_name}
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold truncate mt-0.5">
                        {item.reason}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-gray-500 whitespace-nowrap">
                    {timeLabel}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default RecentConsultationsWidget;
