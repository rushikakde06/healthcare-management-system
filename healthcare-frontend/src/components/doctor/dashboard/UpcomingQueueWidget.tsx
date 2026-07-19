import React, { useState, useEffect } from 'react';
import { Users, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/lib/apiClient';
import { format, parseISO } from 'date-fns';

interface QueueItem {
  id: string | number;
  patient_name: string;
  reason: string;
  time: string;
}

const UpcomingQueueWidget: React.FC = () => {
  const navigate = useNavigate();
  const [queue, setQueue] = useState<QueueItem[]>([]);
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
    const fetchQueue = async () => {
      try {
        const response = await apiClient.get('/consultations/pending/requests');
        const data = response.data;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.pending_requests)
          ? data.pending_requests
          : [];

        const mappedList: QueueItem[] = list.map((item: any) => {
          const dateObj = parseDateSafe(item.scheduled_at || item.time);
          const timeStr = !isNaN(dateObj.getTime()) ? format(dateObj, 'hh:mm a') : '10:00 AM';
          return {
            id: item.id || item.consultation_id || Math.random(),
            patient_name: item.patient_name || item.patient?.name || `Patient #${item.patient_id}`,
            reason: item.notes || item.reason || 'General Checkup',
            time: timeStr
          };
        });

        setQueue(mappedList);
      } catch (error) {
        console.error('Failed to fetch pending queue:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchQueue();
  }, []);

  const displayList = queue;
  const waitingCount = displayList.length;

  return (
    <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[260px] h-full">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Users className="text-blue-600" size={18} />
            <h3 className="text-sm font-black text-gray-800 tracking-tight">Patient Queue</h3>
          </div>
          <span className="px-2.5 py-0.5 bg-amber-50 text-amber-600 text-[10px] font-black rounded-full border border-amber-100 uppercase tracking-wider">
            {waitingCount} Waiting
          </span>
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((s) => (
              <div key={s} className="animate-pulse bg-slate-50 rounded-2xl h-11" />
            ))}
          </div>
        ) : displayList.length === 0 ? (
          <div className="text-center py-6 text-xs font-semibold text-gray-400">
            No patients currently in queue
          </div>
        ) : (
          <div className="space-y-3.5">
            {displayList.slice(0, 3).map((item) => {
              const nameInitials = item.patient_name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              // Alternate avatar colors for a vibrant look
              const colors = [
                'bg-emerald-50 text-emerald-600 border-emerald-100',
                'bg-purple-50 text-purple-600 border-purple-100',
                'bg-blue-50 text-blue-600 border-blue-100'
              ];
              const colorClass = colors[typeof item.id === 'number' ? item.id % colors.length : item.patient_name.charCodeAt(0) % colors.length];

              return (
                <div key={item.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* Circle Avatar */}
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border ${colorClass}`}>
                      {nameInitials}
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-gray-800 leading-tight">
                        {item.patient_name}
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold truncate mt-0.5 max-w-[120px] sm:max-w-[180px]">
                        {item.reason}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-gray-500">
                    {item.time}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Link */}
      <button 
        onClick={() => navigate('/doctor/appointments')}
        className="flex items-center justify-center gap-1.5 text-xs font-black text-blue-600 hover:text-blue-700 hover:underline pt-4 mt-2 border-t border-gray-50 uppercase tracking-wider"
      >
        View Queue
        <ChevronRight size={14} />
      </button>
    </div>
  );
};

export default UpcomingQueueWidget;
