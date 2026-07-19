import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/apiClient';
import BookingFormDialog from "../components/BookingFormDialog";
import { getDoctorImage } from "@/lib/doctorImage";
import { useAppointmentRefresh } from "@/contexts/AppointmentRefreshContext";
import aiAssistantImg from "../assets/images/7775259_3761487.jpg";
import styles from "./DashboardHome.module.css";
import {
  Calendar, Video, Shield, FileText, Bot, Phone, MessageSquare,
  ChevronRight, CalendarDays, Search, ChevronDown, Star, Clock,
  ArrowRight, ShieldCheck, Check, Sparkles, Award, User, MapPin,
  Activity, CheckCircle
} from 'lucide-react';

interface DashboardHomeProps {
  onStartAI: () => void;
  onStartCall: () => void;
  notifications: import('@/hooks/usePatientNotifications').PatientNotification[];
  unreadCount: number;
  notificationsLoading: boolean;
  notificationsError: string | null;
  refreshNotifications: () => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string | number) => Promise<void>;
}

const DashboardHome: React.FC<DashboardHomeProps> = ({
  onStartAI,
  onStartCall,
  notifications,
  unreadCount,
  notificationsLoading,
  notificationsError,
  refreshNotifications,
  markAllAsRead,
  deleteNotification
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { refreshCount } = useAppointmentRefresh();

  const [appointments, setAppointments] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);

  // Fallback username
  const userName = user?.name || "Shubham";

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [apptsRes, prescRes, docsRes] = await Promise.all([
          apiClient.get('/consultations/', { skipAuthRedirect: true }),
          apiClient.get('/prescriptions/', { skipAuthRedirect: true }),
          apiClient.get('/admin/doctors', { skipAuthRedirect: true }).catch(() => ({ data: [] }))
        ]);

        const apptsData = apptsRes.data;
        const apptsList = Array.isArray(apptsData)
          ? apptsData
          : Array.isArray(apptsData?.consultations)
            ? apptsData.consultations
            : [];

        const prescData = prescRes.data;
        const prescList = Array.isArray(prescData)
          ? prescData
          : Array.isArray(prescData?.prescriptions)
            ? prescData.prescriptions
            : [];

        const docsData = docsRes.data;
        const docsList = Array.isArray(docsData)
          ? docsData
          : Array.isArray(docsData?.doctors)
            ? docsData.doctors
            : [];

        setAppointments(apptsList);
        setPrescriptions(prescList);
        setDoctors(docsList);
      } catch (err) {
        console.error("Failed to fetch dashboard stats", err);
      } finally {
        setLoadingStats(false);
      }
    };
    fetchStats();
  }, [refreshCount]);

  const isUpcoming = (status: string) =>
    ['pending', 'scheduled', 'upcoming', 'confirmed', 'approved'].includes(status.toLowerCase());

  const upcomingAppts = appointments.filter(c => isUpcoming(c.status || ''));

  const getDoctorDetails = (doctorId: any) => {
    if (!doctorId) return null;
    const docIdNum = parseInt(String(doctorId), 10);
    return doctors.find(d => {
      const rawId = d.id ?? d.doctor_id ?? d._id;
      return parseInt(String(rawId), 10) === docIdNum;
    });
  };

  const getDoctorName = (doctorId: any) => {
    const doc = getDoctorDetails(doctorId);
    return doc ? (doc.full_name || doc.name || `Dr. #${doctorId}`) : `Dr. #${doctorId}`;
  };

  const getValidDateStr = (c: any) => c.scheduled_at || c.date || c.created_at;

  const parseDateSafe = (val: any) => {
    if (!val) return new Date('');
    let str = String(val).trim();
    if (str.endsWith(' IST')) {
      str = str.slice(0, -4).trim();
    }
    let d = new Date(str);
    if (!isNaN(d.getTime())) return d;
    d = new Date(str.replace(' ', 'T'));
    if (!isNaN(d.getTime())) return d;
    return new Date('');
  };

  const fmtDate = (c: any) => {
    const val = getValidDateStr(c);
    if (!val) return 'N/A';
    const d = parseDateSafe(val);
    if (isNaN(d.getTime())) return String(val).split(' ')[0] || 'Unknown';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const fmtTime = (c: any) => {
    const val = getValidDateStr(c);
    if (!val) return 'N/A';
    const d = parseDateSafe(val);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Find nearest upcoming appointment
  const sortedUpcoming = [...upcomingAppts].sort((a, b) => {
    const dateA = parseDateSafe(getValidDateStr(a)).getTime();
    const dateB = parseDateSafe(getValidDateStr(b)).getTime();
    if (isNaN(dateA)) return 1;
    if (isNaN(dateB)) return -1;
    return dateA - dateB;
  });

  const nearestApt = sortedUpcoming[0];
  const nearestDoc = nearestApt ? getDoctorDetails(nearestApt.doctor_id) : null;

  // Recent Doctors list: unique doctors patient has interacted with
  const getRecentDoctors = () => {
    const seen = new Set();
    const list: any[] = [];

    // Add doctors from existing appointments
    appointments.forEach(apt => {
      const docId = apt.doctor_id;
      if (docId && !seen.has(docId)) {
        seen.add(docId);
        const docDetails = getDoctorDetails(docId);
        if (docDetails) {
          list.push(docDetails);
        }
      }
    });

    // Add others from doctors list to fill up to 4
    doctors.forEach(doc => {
      const docId = doc.id ?? doc.doctor_id;
      if (docId && !seen.has(docId) && list.length < 4) {
        seen.add(docId);
        list.push(doc);
      }
    });

    // Fallbacks matching Figma profile list if DB is empty
    const fallbacks = [
      { id: "mock-1", name: 'Dr. Emily Carter', specialization: 'Cardiologist', rating: '4.9', experience: '12+ Years' },
      { id: "mock-2", name: 'Dr. Michael Brown', specialization: 'Dermatologist', rating: '4.8', experience: '8+ Years' },
      { id: "mock-3", name: 'Dr. Sarah Wilson', specialization: 'Neurologist', rating: '4.7', experience: '15+ Years' },
      { id: "mock-4", name: 'Dr. David Lee', specialization: 'Orthopedic', rating: '4.9', experience: '10+ Years' },
    ];

    fallbacks.forEach(fb => {
      if (list.length < 4 && !seen.has(fb.id)) {
        list.push({
          id: fb.id,
          full_name: fb.name,
          specialization: fb.specialization,
          rating: fb.rating,
          experience: fb.experience
        });
      }
    });

    return list.slice(0, 4);
  };

  const recentDocs = getRecentDoctors();

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">

      {/* 1. Modern Welcome Banner with Green Gradient & Illustration */}
      <div
        className={styles.welcomeBanner}
      >
        <div className="flex justify-between items-center w-full">
          <div className="max-w-xl relative z-10  space-y-2.5">
            <h2 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight leading-tight flex items-center gap-2">
              Hello, {userName} <span className="inline-block animate-bounce">👋</span>
            </h2>
            <p className="text-slate-600 font-bold text-sm max-w-md leading-relaxed">
              Manage your health, appointments, reports and consultations from one place.
            </p>
          </div>

          {/* Healthcare illustration on the right */}
          <div className="hidden lg:block absolute right-6 bottom-0 top-0 w-[28%] pointer-events-none opacity-95">
            <img
              src={aiAssistantImg}
              alt="Healthcare Illustration"
              className="h-full w-full object-contain object-right-bottom mix-blend-multiply"
            />
          </div>
        </div>
      </div>

      {/* 2. Quick Action Cards (4 cards matching grid layout) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        {/* Card 1: AI Agent Booking */}
        <div
          onClick={onStartAI}
          className={`${styles.quickCard} cursor-pointer group`}
        >
          {/* Icon removed */}
          <div className="flex-1 pr-6">
            <h4 className="text-sm font-black text-gray-800 tracking-tight">AI Agent Booking</h4>
            <p className="text-[11px] text-slate-400 font-bold mt-0.5 leading-snug">Get AI recommended slots</p>
          </div>
          <div className={styles.quickArrow}>
            <ChevronRight size={14} />
          </div>
        </div>

        {/* Card 2: Call Booking */}
        <div
          onClick={onStartCall}
          className={`${styles.quickCard} cursor-pointer group`}
        >
          <div className={`${styles.quickIcon} text-[#16A34A]`}>
            <Phone size={24} />
          </div>
          <div className="flex-1 pr-6">
            <h4 className="text-sm font-black text-gray-800 tracking-tight">Call Booking</h4>
            <p className="text-[11px] text-slate-400 font-bold mt-0.5 leading-snug">Talk to medical executive</p>
          </div>
          <div className={styles.quickArrow}>
            <ChevronRight size={14} />
          </div>
        </div>

        {/* Card 3: WhatsApp Booking */}
        {/* <div
          onClick={() => navigate('/portal/whatsapp')}
          className={`${styles.quickCard} cursor-pointer group`}
        >
          <div className={`${styles.quickIcon} text-[#16A34A]`}>
            <MessageSquare size={24} />
          </div>
          <div className="flex-1 pr-6">
            <h4 className="text-sm font-black text-gray-800 tracking-tight">WhatsApp Booking</h4>
            <p className="text-[11px] text-slate-400 font-bold mt-0.5 leading-snug">Chat with doctor via WhatsApp</p>
          </div>
          <div className={styles.quickArrow}>
            <ChevronRight size={14} />
          </div>
        </div> */}

        {/* Card 4: Video Consultation */}
        <div
          onClick={() => navigate('/portal/find-doctor')}
          className={`${styles.quickCard} cursor-pointer group`}
        >
          <div className={`${styles.quickIcon} text-[#16A34A]`}>
            <Video size={24} />
          </div>
          <div className="flex-1 pr-6">
            <h4 className="text-sm font-black text-gray-800 tracking-tight">Video Consultation</h4>
            <p className="text-[11px] text-slate-400 font-bold mt-0.5 leading-snug">Consult doctors online</p>
          </div>
          <div className={styles.quickArrow}>
            <ChevronRight size={14} />
          </div>
        </div>

      </div>

      {/* 3. Upcoming Appointment & Featured Doctor Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Column 1 & 2: Upcoming Appointment Section */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black text-gray-800 tracking-tight flex items-center gap-2">
              Upcoming Appointment
            </h3>
            {upcomingAppts.length > 1 && (
              <button
                onClick={() => navigate('/portal/appointments')}
                className="text-xs font-bold text-[#16A34A] hover:underline flex items-center gap-1 uppercase tracking-wider"
              >
                View all ({upcomingAppts.length})
              </button>
            )}
          </div>

          {loadingStats ? (
            <div className="animate-pulse bg-white border border-gray-100 rounded-3xl p-6 h-[180px] flex items-center justify-center">
              <div className="space-y-3 w-full">
                <div className="h-6 bg-slate-100 rounded w-1/3" />
                <div className="h-4 bg-slate-100 rounded w-1/2" />
                <div className="h-10 bg-slate-100 rounded w-2/3" />
              </div>
            </div>
          ) : !nearestApt ? (
            <div className="bg-white border border-gray-100 rounded-3xl p-6 text-center flex flex-col justify-center items-center h-full min-h-[180px] shadow-sm">

              <h4 className="font-extrabold text-gray-700 text-base">No upcoming consultations</h4>
              <p className="text-xs text-slate-400 font-bold mt-1.5 max-w-xs leading-relaxed">
                Schedule a virtual visit with our expert doctors anytime.
              </p>
              <BookingFormDialog trigger={
                <button className="mt-4 px-6 py-2.5 bg-[#16A34A] hover:bg-[#15803d] text-white text-xs font-bold rounded-2xl transition-all shadow-md shadow-green-100 uppercase tracking-wider">
                  Book Now
                </button>
              } />
            </div>
          ) : <div className={styles.upcomingCard}>

              <div className="flex flex-col md:flex-row items-center justify-between w-full gap-5 relative z-10 text-left">
                {/* 1. Doctor Profile Details */}
                <div className="flex items-center gap-3.5">
                  <img
                    src={getDoctorImage(nearestApt.doctor_id)}
                    alt={nearestApt.doctor_name || getDoctorName(nearestApt.doctor_id)}
                    className="w-14 h-14 rounded-full object-cover border border-green-50 shadow-sm shrink-0"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = getDoctorImage('default');
                    }}
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-extrabold text-gray-900 text-base leading-tight">
                        {nearestApt.doctor_name || getDoctorName(nearestApt.doctor_id)}
                      </h4>
                      <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-blue-500 text-white text-[8px] font-bold shadow-sm" title="Verified Professional">
                        ✓
                      </span>
                    </div>
                    <p className="text-xs text-[#16A34A] font-bold mt-0.5">
                      {nearestDoc?.specialization || nearestDoc?.speciality || "General Physician"}
                    </p>
                    <p className="text-[10px] text-gray-400 font-bold mt-0.5">
                      {nearestDoc?.experience 
                        ? (typeof nearestDoc.experience === 'number' || !String(nearestDoc.experience).toLowerCase().includes('year') 
                            ? `${nearestDoc.experience} Years Experience` 
                            : nearestDoc.experience) 
                        : "10+ Years Experience"}
                    </p>
                  </div>
                </div>

                {/* 2. Middle Section: Date & Time details */}
                <div className="flex flex-col gap-1.5 bg-green-50/40 border border-green-100/50 p-2.5 rounded-2xl shrink-0 min-w-[200px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[9px] text-slate-450 font-black uppercase tracking-wider">Date & Time</span>
                    <span className="text-[11px] font-black text-slate-800">
                      {fmtDate(nearestApt)} • {fmtTime(nearestApt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[9px] text-slate-455 font-black uppercase tracking-wider">Consultation</span>
                    <span className={`px-2 py-0.5 text-[9px] font-black rounded-full uppercase tracking-wider ${
                      (nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('telehealth') ||
                      (nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('video') ||
                      (nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('online')
                        ? 'bg-blue-50 text-blue-600 border border-blue-100'
                        : 'bg-amber-50 text-amber-600 border border-amber-100'
                    }`}>
                      {(nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('telehealth') ||
                      (nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('video') ||
                      (nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('online')
                        ? 'Video Call'
                        : 'In Person Visit'}
                    </span>
                  </div>
                </div>

                {/* 3. Action Buttons & Status */}
                <div className="flex flex-col items-center md:items-end gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider">Status:</span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#DCFCE7] text-[#16A34A] text-[9px] font-black rounded-full uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 bg-[#22C55E] rounded-full animate-pulse"></span>
                      {nearestApt.status || "Confirmed"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {((nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('telehealth') ||
                      (nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('video') ||
                      (nearestApt.consultation_type || nearestApt.type || '').toLowerCase().includes('online')) && (
                      <>
                        {nearestApt.jitsi_url || nearestApt.jitsi_room_id ? (
                          <a
                            href={nearestApt.jitsi_url?.startsWith('http') ? nearestApt.jitsi_url : `https://meet.example.local/${nearestApt.jitsi_room_id || nearestApt.jitsi_url}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-1.5 bg-[#16A34A] hover:bg-[#15803d] text-white rounded-xl text-[10px] font-black transition-all shadow-sm flex items-center gap-1 uppercase tracking-wider"
                          >
                            <Video size={12} /> Join Call
                          </a>
                        ) : (
                          <button
                            onClick={() => navigate(`/consultation/${nearestApt.id}`)}
                            className="px-3.5 py-1.5 bg-[#16A34A] hover:bg-[#15803d] text-white rounded-xl text-[10px] font-black transition-all shadow-sm flex items-center gap-1 uppercase tracking-wider"
                          >
                            <Video size={12} /> Join Call
                          </button>
                        )}
                      </>
                    )}
                    <button
                      onClick={() => navigate('/portal/appointments')}
                      className="px-3.5 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-slate-600 rounded-xl text-[10px] font-black transition-all uppercase tracking-wider shadow-sm"
                    >
                    </button>
                  </div>
                </div>

              </div>

              {/* Right Side Calendar SVG Vector */}
              <div className="hidden lg:block flex-shrink-0 relative z-10 ml-4">
                <svg width="100" height="85" viewBox="0 0 200 170" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full max-w-[85px] h-auto drop-shadow-md select-none opacity-80">
                  <ellipse cx="100" cy="150" rx="80" ry="10" fill="rgba(22, 163, 74, 0.04)" />
                  <rect x="30" y="30" width="140" height="110" rx="18" fill="white" stroke="#E2E8F0" strokeWidth="2" />
                  <path d="M30 48C30 38.0589 38.0589 30 48 30H152C161.941 30 170 38.0589 170 48V58H30V48Z" fill="url(#gradCalendar)" />

                  {/* Calendar binding rings */}
                  <rect x="52" y="16" width="8" height="22" rx="4" fill="#CBD5E1" />
                  <rect x="96" y="16" width="8" height="22" rx="4" fill="#CBD5E1" />
                  <rect x="140" y="16" width="8" height="22" rx="4" fill="#CBD5E1" />

                  {/* Inner calendar grid bullets */}
                  <circle cx="60" cy="85" r="6" fill="#F1F5F9" />
                  <circle cx="85" cy="85" r="6" fill="#F1F5F9" />
                  <circle cx="110" cy="85" r="6" fill="#F1F5F9" />
                  <circle cx="135" cy="85" r="6" fill="#F1F5F9" />

                  <circle cx="60" cy="112" r="6" fill="#F1F5F9" />
                  {/* Primary highlight active day */}
                  <rect x="76" y="103" width="18" height="18" rx="5" fill="#16A34A" />
                  <circle cx="110" cy="112" r="6" fill="#F1F5F9" />
                  <circle cx="135" cy="112" r="6" fill="#F1F5F9" />

                  {/* Overlay Clock illustration inside the SVG */}
                  <g filter="url(#shadowClockOverlay)">
                    <circle cx="145" cy="115" r="24" fill="white" stroke="#E2E8F0" strokeWidth="1.5" />
                    <circle cx="145" cy="115" r="19" fill="#F0FDF4" />
                    <path d="M145 104V116H154" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                  <defs>
                    <linearGradient id="gradCalendar" x1="30" y1="30" x2="170" y2="58" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#22C55E" stopOpacity="0.9" />
                      <stop offset="1" stopColor="#16A34A" />
                    </linearGradient>
                    <filter id="shadowClockOverlay" x="115" y="88" width="60" height="60" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
                      <feDropShadow dx="1" dy="3" stdDeviation="2.5" floodOpacity="0.08" />
                    </filter>
                  </defs>
                </svg>
              </div></div>
          }
        </div>

      </div>

      {/* 4. Recent Doctors Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-black text-gray-800 tracking-tight">
            Recent Doctors
          </h3>
          <button
            onClick={() => navigate('/portal/find-doctor')}
            className="text-xs font-bold text-[#16A34A] hover:underline flex items-center gap-1 uppercase tracking-wider"
          >
            View All Doctors <ArrowRight size={14} />
          </button>
        </div>

        {/* Doctor profiles list */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {recentDocs.map((doc, idx) => (
            <div
              key={doc.id || idx}
              className={styles.recentDoctorCard}
            >
              <div className="space-y-4">
                <div className="relative w-16 h-16 mx-auto">
                  <img
                    src={getDoctorImage(doc)}
                    alt={doc.full_name || doc.name}
                    className="w-full h-full rounded-full object-cover border-2 border-green-50 shadow-sm"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = getDoctorImage('default');
                    }}
                  />
                  <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" title="Active Available"></span>
                </div>

                <div className="space-y-0.5">
                  <h4 className="font-extrabold text-gray-800 text-sm truncate">
                    {doc.full_name || doc.name}
                  </h4>
                  <p className="text-[11px] text-slate-400 font-bold truncate">
                    {doc.specialization || doc.speciality || "General Physician"}
                  </p>
                </div>

                {/* Rating */}
                <div className="flex items-center justify-center gap-1 text-[11px] text-amber-500 font-bold bg-amber-50/60 w-max mx-auto px-2 py-0.5 rounded-md">
                  <Star size={11} fill="currentColor" />
                  <span>{doc.rating || "4.8"}</span>
                  <span className="text-slate-400 font-normal">({doc.rating_count || "90"})</span>
                </div>
              </div>

              {/* Book Again Button with BookingFormDialog */}
              <div className="mt-5">
                <BookingFormDialog trigger={
                  <button className="w-full border border-gray-100 group-hover:border-green-100 group-hover:bg-green-50/30 text-slate-600 group-hover:text-[#16A34A] py-2.5 rounded-2xl text-[11px] font-black tracking-wider transition-all uppercase">
                    Book Again
                  </button>
                } />
              </div>

            </div>
          ))}
        </div>
      </div>

    </div>
  );
};

export default DashboardHome;
