import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Video, User, MoreVertical, ExternalLink, CheckCircle } from 'lucide-react';
import apiClient from '@/lib/apiClient';
import { format, isSameDay, isTomorrow, parseISO } from 'date-fns';
import { useNavigate } from 'react-router-dom';

interface Appointment {
    id: string | number;
    patient_id: string | number;
    patient_name: string;
    age: number;
    gender: string;
    reason: string;
    scheduled_at: string;
    status: 'Checked In' | 'Waiting' | 'Upcoming';
    type: 'Hospital Visit' | 'Video Call' | 'Follow Up';
    jitsi_url?: string | null;
    jitsi_room_id?: string | null;
}

const TodayAppointmentsWidget: React.FC = () => {
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [activeTab, setActiveTab] = useState<'All' | 'Hospital Visit' | 'Video Call' | 'Follow Up'>('All');
    const [loading, setLoading] = useState<boolean>(true);
    const [openMenuId, setOpenMenuId] = useState<string | number | null>(null);
    const navigate = useNavigate();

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

                const today = new Date();
                const list: Appointment[] = [];

                consultationsList.forEach((consultation: any) => {
                    const dateStr = consultation.scheduled_at || consultation.appointment_time || consultation.date || consultation.time;
                    const dateObj = parseDateSafe(dateStr);

                    // Filter for today's appointments
                    if (!isNaN(dateObj.getTime()) && isSameDay(dateObj, today)) {
                        const patientId = Number(consultation.patient_id);
                        const patient = patientMap.get(patientId);

                        const patientFullName = patient ? `${patient.first_name || ''} ${patient.last_name || ''}`.trim() : '';
                        const patientName = consultation.patient_name || consultation.patientName || patientFullName || patient?.name || `Patient #${patientId}`;

                        const gender = consultation.gender || patient?.gender || (patientId % 2 === 0 ? 'Female' : 'Male');
                        const age = consultation.age || patient?.age || ((patientId % 30) + 25);

                        // Map type
                        const rawType = (consultation.consultation_type || consultation.visit_type || consultation.type || consultation.notes || consultation.reason || '').toLowerCase();
                        const notes = (consultation.notes || consultation.reason || '').toLowerCase();

                        let apptType: 'Hospital Visit' | 'Video Call' | 'Follow Up' = 'Hospital Visit';
                        if (notes.includes('follow up') || notes.includes('follow-up')) {
                            apptType = 'Follow Up';
                        } else if (rawType.includes('telehealth') || rawType.includes('video') || rawType.includes('online')) {
                            apptType = 'Video Call';
                        }

                        // Map status
                        const rawStatus = (consultation.status || '').toLowerCase();
                        let apptStatus: 'Checked In' | 'Waiting' | 'Upcoming' = 'Upcoming';

                        if (rawStatus === 'completed' || rawStatus === 'done' || rawStatus === 'checked_in' || rawStatus === 'checked in') {
                            apptStatus = 'Checked In';
                        } else if (rawStatus === 'pending' || rawStatus === 'waiting') {
                            apptStatus = 'Waiting';
                        } else {
                            // If it is in the past today, mark as checked in
                            if (dateObj.getTime() < Date.now()) {
                                apptStatus = 'Checked In';
                            }
                        }

                        list.push({
                            id: consultation.id || consultation.consultation_id || consultation.appointment_id || Math.random(),
                            patient_id: patientId,
                            patient_name: patientName,
                            age,
                            gender,
                            reason: consultation.notes || consultation.reason || 'General Consultation',
                            scheduled_at: dateStr,
                            status: apptStatus,
                            type: apptType,
                            jitsi_url: consultation.jitsi_url,
                            jitsi_room_id: consultation.jitsi_room_id
                        });
                    }
                });

                // Sort properly: Prioritize Waiting > Upcoming > Checked In
                const statusOrder = {
                    'Waiting': 1,
                    'Upcoming': 2,
                    'Checked In': 3
                };

                list.sort((a, b) => {
                    const orderA = statusOrder[a.status] || 4;
                    const orderB = statusOrder[b.status] || 4;
                    if (orderA !== orderB) {
                        return orderA - orderB;
                    }
                    const dateA = parseDateSafe(a.scheduled_at).getTime();
                    const dateB = parseDateSafe(b.scheduled_at).getTime();
                    const isNaNA = isNaN(dateA);
                    const isNaNB = isNaN(dateB);
                    if (isNaNA && isNaNB) return 0;
                    if (isNaNA) return 1;
                    if (isNaNB) return -1;
                    return dateA - dateB;
                });

                setAppointments(list);
            } catch (error) {
                console.error('Failed to fetch patients for TodayAppointmentsWidget:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchAppointments();
    }, []);

    const activeAppointments = appointments;

    // Filter list by tab
    const filteredAppointments = activeAppointments.filter((apt) => {
        if (activeTab === 'All') return true;
        return apt.type === activeTab;
    });

    // Tab counts
    const counts = {
        All: activeAppointments.length,
        'Hospital Visit': activeAppointments.filter((a) => a.type === 'Hospital Visit').length,
        'Video Call': activeAppointments.filter((a) => a.type === 'Video Call').length,
        'Follow Up': activeAppointments.filter((a) => a.type === 'Follow Up').length
    };

    const getStatusBadgeStyles = (status: string) => {
        switch (status) {
            case 'Checked In':
                return 'bg-emerald-50 text-emerald-700 border-emerald-100';
            case 'Waiting':
                return 'bg-amber-50 text-amber-700 border-amber-100';
            case 'Upcoming':
            default:
                return 'bg-blue-50 text-blue-700 border-blue-100';
        }
    };

    const getTypeBadgeStyles = (type: string) => {
        switch (type) {
            case 'Video Call':
                return 'text-blue-500 font-semibold';
            case 'Follow Up':
                return 'text-purple-500 font-semibold';
            case 'Hospital Visit':
            default:
                return 'text-gray-500 font-semibold';
        }
    };

    return (
        <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col justify-between h-auto">
            <div>
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                        <Calendar className="text-blue-600" size={20} />
                        <h3 className="text-lg font-black text-gray-800 tracking-tight">Today's Schedule</h3>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => navigate('/doctor-portal/patients', { state: { autoOpenRegister: true } })}
                            className="text-xs font-bold text-white bg-green-600 hover:bg-green-700 px-3.5 py-1.5 rounded-xl transition-all uppercase tracking-wider cursor-pointer shadow-sm"
                        >
                            Add Patient
                        </button>
                        <button
                            onClick={() => navigate('/doctor/appointments')}
                            className="text-xs font-bold text-green-600 hover:bg-blue-50 border border-blue-100 px-3.5 py-1.5 rounded-xl transition-all uppercase tracking-wider"
                        >
                            View Calendar
                        </button>
                    </div>
                </div>

                {/* Tab Filters */}
                <div className="flex gap-4 border-b border-gray-100 mb-5 overflow-x-auto scrollbar-none pb-1">
                    {(['All', 'Hospital Visit', 'Video Call', 'Follow Up'] as const).map((tab) => {
                        const isActive = activeTab === tab;
                        return (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`pb-3 text-xs font-black relative whitespace-nowrap transition-colors ${isActive ? 'text-blue-600' : 'text-gray-400 hover:text-gray-600'
                                    }`}
                            >
                                {tab} ({counts[tab]})
                                {isActive && (
                                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-600 rounded-full" />
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Appointment List */}
                {loading ? (
                    <div className="space-y-4">
                        {[1, 2, 3, 4, 5].map((s) => (
                            <div key={s} className="animate-pulse bg-slate-50 rounded-2xl h-16" />
                        ))}
                    </div>
                ) : filteredAppointments.length === 0 ? (
                    <div className="text-center py-16 text-gray-400">
                        <Clock size={32} className="mx-auto mb-2 text-gray-300" />
                        <p className="text-sm font-semibold">No appointments in this category today</p>
                    </div>
                ) : (
                    <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1 scrollbar-thin">
                        {filteredAppointments.map((apt) => {
                            const dateObj = parseDateSafe(apt.scheduled_at);
                            const timeStr = !isNaN(dateObj.getTime()) ? format(dateObj, 'hh:mm a') : '09:00 AM';
                            const nameInitials = apt.patient_name
                                .split(' ')
                                .map((n) => n[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase();

                            const callUrl = apt.jitsi_url || (apt.jitsi_room_id ? `https://meet.example.local/${apt.jitsi_room_id}` : null);

                            return (
                                <div
                                    key={apt.id}
                                    className="flex items-center justify-between p-3.5 border border-gray-50 rounded-2xl hover:bg-slate-50/50 transition-colors group relative"
                                >
                                    <div className="flex items-center gap-4">
                                        {/* Time block */}
                                        <div className="w-16 flex-shrink-0 text-left">
                                            <span className="text-xs font-black text-gray-800 block">{timeStr}</span>
                                            <span className="text-[10px] text-gray-400 font-bold block mt-0.5">30 mins</span>
                                        </div>

                                        {/* Patient info card */}
                                        <div className="flex items-center gap-3">
                                            {/* Initials Avatar */}
                                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-black text-xs text-gray-600 border border-slate-200">
                                                {nameInitials}
                                            </div>

                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <h4 className="text-xs font-black text-gray-800 truncate leading-tight">
                                                        {apt.patient_name}
                                                    </h4>
                                                    <span className="text-[10px] text-gray-400 font-bold whitespace-nowrap">
                                                        {apt.age} Y, {apt.gender}
                                                    </span>
                                                </div>
                                                <p className="text-[10px] text-gray-500 font-medium truncate mt-0.5 max-w-[180px] md:max-w-[280px]">
                                                    {apt.reason}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right options and badges */}
                                    <div className="flex items-center gap-4">
                                        {/* Status Badge */}
                                        <span
                                            className={`px-3 py-1 border text-[10px] font-black rounded-full uppercase tracking-wider ${getStatusBadgeStyles(
                                                apt.status
                                            )}`}
                                        >
                                            {apt.status}
                                        </span>

                                        {/* Type and sub-text */}
                                        <div className="text-right hidden sm:block min-w-[90px]">
                                            <span className={`text-[10px] uppercase tracking-wider block ${getTypeBadgeStyles(apt.type)}`}>
                                                {apt.type === 'Video Call' ? 'Online' : apt.type === 'Hospital Visit' ? 'Hospital visit' : apt.type}
                                            </span>
                                        </div>

                                        {/* Ellipsis Actions */}
                                        <div className="relative">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setOpenMenuId(openMenuId === apt.id ? null : apt.id);
                                                }}
                                                className="p-1 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition-colors"
                                            >
                                                <MoreVertical size={16} />
                                            </button>

                                            {openMenuId === apt.id && (
                                                <>
                                                    <div
                                                        className="fixed inset-0 z-40"
                                                        onClick={() => setOpenMenuId(null)}
                                                    />
                                                    <div className="absolute right-0 mt-1.5 w-40 bg-white border border-gray-100 rounded-xl shadow-lg py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-100">
                                                        <button
                                                            onClick={() => {
                                                                setOpenMenuId(null);
                                                                navigate(`/doctor/patients`);
                                                            }}
                                                            className="w-full px-4 py-2 text-left text-xs font-bold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                                        >
                                                            <User size={14} />
                                                            View Patient
                                                        </button>
                                                        {apt.type === 'Video Call' && callUrl && (
                                                            <a
                                                                href={callUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                onClick={() => setOpenMenuId(null)}
                                                                className="px-4 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 flex items-center gap-2"
                                                            >
                                                                <Video size={14} />
                                                                Join Call
                                                            </a>
                                                        )}
                                                        <button
                                                            onClick={() => {
                                                                setOpenMenuId(null);
                                                                navigate('/doctor/appointments');
                                                            }}
                                                            className="w-full px-4 py-2 text-left text-xs font-bold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                                        >
                                                            <Clock size={14} />
                                                            Reschedule
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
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
                View Full Schedule
                <ExternalLink size={12} className="transform rotate-45" />
            </button>
        </div>
    );
};

export default TodayAppointmentsWidget;
