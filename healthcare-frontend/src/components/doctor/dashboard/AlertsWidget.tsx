import React, { useState, useEffect } from 'react';
import { FileText, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getDrafts } from '../../../pages/doctor/reports/reportsDashboardData';
import { format, isToday, isYesterday, parseISO } from 'date-fns';

interface PendingReportItem {
  id: string | number;
  title: string;
  patient_name: string;
  time: string;
}

const AlertsWidget: React.FC = () => {
  const navigate = useNavigate();
  const [reports, setReports] = useState<PendingReportItem[]>([]);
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
    const fetchPendingReports = () => {
      try {
        const drafts = getDrafts();
        const mappedList: PendingReportItem[] = drafts.map((draft) => {
          const dateObj = parseDateSafe(draft.lastModified || draft.dateCreated);
          let relativeTime = 'Today';
          if (!isNaN(dateObj.getTime())) {
            if (isToday(dateObj)) {
              relativeTime = 'Today';
            } else if (isYesterday(dateObj)) {
              relativeTime = 'Yesterday';
            } else {
              relativeTime = format(dateObj, 'dd MMM');
            }
          }

          // Strip draft text to match standard report names like "Blood Test Report"
          let cleanTitle = draft.title || 'Clinical Report';
          if (cleanTitle.includes('-')) {
            cleanTitle = cleanTitle.split('-')[0].trim();
          }
          if (!cleanTitle.toLowerCase().includes('report') && !cleanTitle.toLowerCase().includes('note')) {
            cleanTitle = `${cleanTitle} Report`;
          }

          return {
            id: draft.id,
            title: cleanTitle,
            patient_name: draft.patientName || 'Unknown Patient',
            time: relativeTime
          };
        });

        setReports(mappedList);
      } catch (error) {
        console.error('Failed to load pending drafts for widget:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPendingReports();
  }, []);

  const displayList = reports;
  const pendingCount = displayList.length;

  return (
    <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col justify-between min-h-[260px] h-full">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <FileText className="text-blue-600" size={18} />
            <h3 className="text-sm font-black text-gray-800 tracking-tight">Pending Reports</h3>
          </div>
          <span className="px-2.5 py-0.5 bg-rose-50 text-rose-600 text-[10px] font-black rounded-full border border-rose-100 uppercase tracking-wider">
            {pendingCount} Pending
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
            No pending reports
          </div>
        ) : (
          <div className="space-y-4">
            {displayList.slice(0, 3).map((item) => (
              <div key={item.id} className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-gray-800 leading-tight">
                    {item.title}
                  </h4>
                  <p className="text-[10px] text-gray-400 font-bold mt-0.5">
                    {item.patient_name}
                  </p>
                </div>
                <span className="text-[10px] font-black text-gray-400">
                  {item.time}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Link */}
      <button 
        onClick={() => navigate('/doctor/reports')}
        className="flex items-center justify-center gap-1.5 text-xs font-black text-blue-600 hover:text-blue-700 hover:underline pt-4 mt-2 border-t border-gray-50 uppercase tracking-wider"
      >
        View All Reports
        <ChevronRight size={14} />
      </button>
    </div>
  );
};

export default AlertsWidget;
