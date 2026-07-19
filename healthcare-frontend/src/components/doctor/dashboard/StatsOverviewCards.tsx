import React, { useState, useEffect } from 'react';
import { Users, Calendar, Clock, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/lib/apiClient';
import { getDrafts } from '../../../pages/doctor/reports/reportsDashboardData';

const StatsOverviewCards: React.FC = () => {
  const navigate = useNavigate();
  const [patientsCount, setPatientsCount] = useState<number>(0);
  const [appointmentsCount, setAppointmentsCount] = useState<number>(0);
  const [waitTime, setWaitTime] = useState<string>('0m');
  const [pendingReports, setPendingReports] = useState<number>(0);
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
    const fetchStats = async () => {
      setLoading(true);
      try {
        const patientsRes = await apiClient.get('/patients/all').catch(() => ({ data: [] }));
        const patientsList = Array.isArray(patientsRes.data)
          ? patientsRes.data
          : Array.isArray(patientsRes.data?.patients)
            ? patientsRes.data.patients
            : Array.isArray(patientsRes.data?.data)
              ? patientsRes.data.data
              : [];

        setPatientsCount(patientsList.length);

        const today = new Date();
        let apptsToday = 0;
        patientsList.forEach((patient: any) => {
          const consultations = Array.isArray(patient.consultations) ? patient.consultations : [];
          consultations.forEach((consultation: any) => {
            const dateStr = consultation.scheduled_at || consultation.appointment_time || consultation.date || consultation.time;
            const dateObj = parseDateSafe(dateStr);
            if (!isNaN(dateObj.getTime())) {
              const apptDate = new Date(dateObj);
              if (
                apptDate.getDate() === today.getDate() &&
                apptDate.getMonth() === today.getMonth() &&
                apptDate.getFullYear() === today.getFullYear()
              ) {
                apptsToday++;
              }
            }
          });
        });
        setAppointmentsCount(apptsToday);

        const queueRes = await apiClient.get('/consultations/pending/requests').catch(() => ({ data: [] }));
        const queueList = Array.isArray(queueRes.data)
          ? queueRes.data
          : Array.isArray(queueRes.data?.data)
            ? queueRes.data.data
            : Array.isArray(queueRes.data?.pending_requests)
              ? queueRes.data.pending_requests
              : [];
        
        const waitingCount = queueList.length;
        setWaitTime(`${waitingCount * 12}m`);

        try {
          const drafts = getDrafts();
          setPendingReports(drafts.length);
        } catch {
          setPendingReports(0);
        }

      } catch (err) {
        console.error('Failed to load stats overview:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const stats = [
    { 
      label: 'Total Patients', 
      value: loading ? '...' : String(patientsCount), 
      icon: <Users size={12} />, 
      color: 'bg-purple-50 text-purple-600',
      linkText: 'View all',
      action: () => navigate('/doctor/patients')
    },
    { 
      label: 'Appointments Today', 
      value: loading ? '...' : String(appointmentsCount), 
      icon: <Calendar size={12} />, 
      color: 'bg-green-50 text-[#22C55E]',
      linkText: 'View all',
      action: () => navigate('/doctor/appointments')
    },
    { 
      label: 'Avg. Wait Time', 
      value: loading ? '...' : waitTime, 
      icon: <Clock size={12} />, 
      color: 'bg-blue-50 text-blue-600',
      linkText: 'View queue',
      action: () => navigate('/doctor/appointments')
    },
    { 
      label: 'Pending Reports', 
      value: loading ? '...' : String(pendingReports), 
      icon: <AlertCircle size={12} />, 
      color: 'bg-orange-50 text-orange-600',
      linkText: 'View reports',
      action: () => navigate('/doctor/reports')
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mt-8 relative z-10 mr-0 lg:mr-60">
      {stats.map((stat, i) => (
        <div key={i} className="flex items-center justify-between p-4 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:scale-[1.02] transition-all duration-200 group">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color} flex-shrink-0`}>
              {stat.icon}
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{stat.label}</p>
              <p className="text-2xl font-black text-gray-800 mt-0.5">{stat.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatsOverviewCards;
