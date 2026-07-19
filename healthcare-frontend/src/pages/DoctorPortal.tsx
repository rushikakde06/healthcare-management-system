import React, { useState, useEffect } from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import {
  LogOut, ChevronDown, Calendar as CalendarIcon, ChevronRight,
  Search, Plus, FileText, UserPlus, MessageSquare, Shield, Video, Star, Calendar, Clock, Menu
} from 'lucide-react';
import { format } from 'date-fns';
import DoctorSidebar from "../components/layout/DoctorSidebar";
import ProfileDropdown from "../components/ProfileDropdown";
import DoctorNotifications from "../components/doctor/DoctorNotifications";
import doctorImg from "../assets/images/Health.png";
import { PatientRegistrationModal } from "../components/doctor/PatientRegistrationModal";

// Dashboard Components
import StatsOverviewCards from "../components/doctor/dashboard/StatsOverviewCards";
import TodayAppointmentsWidget from "../components/doctor/dashboard/TodayAppointmentsWidget";
import UpcomingQueueWidget from "../components/doctor/dashboard/UpcomingQueueWidget";
import MissedAppointmentsWidget from "../components/doctor/dashboard/MissedAppointmentsWidget";
import AlertsWidget from "../components/doctor/dashboard/AlertsWidget";
import CalendarOverviewWidget from "../components/doctor/dashboard/CalendarOverviewWidget";
import AIAssistantWidget from "../components/doctor/dashboard/AIAssistantWidget";
import RecentConsultationsWidget from "../components/doctor/dashboard/RecentConsultationsWidget";
import AppointmentsManagement from "../components/doctor/AppointmentsManagement";
import PatientsManagement from "../components/doctor/PatientsManagement";
import CalendarManagement from "../components/doctor/CalendarManagement";
import PatientQueueManagement from "../components/doctor/PatientQueueManagement";
import DoctorProfile from "../components/doctor/DoctorProfile";
import CreateTemplateBuilder from './doctor/CreateTemplateBuilder';
import CreatePrescription from './doctor/prescriptions/CreatePrescription';
import TemplateBuilder from './doctor/TemplateBuilder';
import EditPrescription from './doctor/prescriptions/EditPrescription';
import ConsultationsManagement from "../components/doctor/ConsultationsManagement";
import AIReportReview from "./doctor/reports/AIReportReview";
import ReportGeneration from "./doctor/reports/ReportGeneration";
import ConsultationDetails from "../components/doctor/ConsultationDetails";
import ConsultationReport from "./doctor/ConsultationReport";
import MessagesManagement from "../components/doctor/MessagesManagement";
import SettingsManagement from "../components/doctor/SettingsManagement";

// Reports Module Components
import ReportsDashboard from './doctor/reports/ReportsDashboard';
import ReportTemplates from './doctor/reports/ReportTemplates';
import DraftReports from './doctor/reports/DraftReports';
import FinalizedReports from './doctor/reports/FinalizedReports';
import CreateTemplate from './doctor/reports/CreateTemplate';
import EditTemplate from './doctor/reports/EditTemplate';
import TemplateSelectionPreview from './doctor/reports/TemplateSelectionPreview';
import FinalReportPreview from './doctor/reports/FinalReportPreview';
import TemplateDetailsPage from './doctor/TemplateDetailsPage';

const DoctorPortal: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [userName] = useState(user?.name || "Dr. John Smith");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const isMessagesPage = location.pathname === "/doctor-portal/messages";
  const isSettingsPage = location.pathname === "/doctor-portal/settings";
  const isFullScreenPage = isMessagesPage || isSettingsPage;

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-close sidebar on route change
  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 text-left relative">
      {/* Backdrop overlay for mobile */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden transition-opacity duration-300"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      <DoctorSidebar isOpen={isMobileSidebarOpen} onClose={() => setIsMobileSidebarOpen(false)} />

      <div className={`flex-1 flex flex-col h-full ${isFullScreenPage ? "overflow-hidden" : "overflow-y-auto custom-scrollbar"}`}>
        {/* HEADER */}
        <header className={`h-20 flex items-center justify-between px-6 md:px-12 bg-white shadow-sm sticky top-0 z-40 gap-4 shrink-0 ${isFullScreenPage ? "lg:hidden" : ""}`}>
          <div className="flex items-center gap-4 flex-1 max-w-lg">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 text-gray-500 hover:bg-gray-100 rounded-xl transition-all"
              aria-label="Toggle Menu"
            >
              <Menu size={20} />
            </button>
          </div>

          <div className="flex items-center gap-4">
            {/* Date & Time Widget */}
            <div className="hidden lg:flex items-center gap-2 text-xs font-bold text-gray-500 bg-gray-50 px-4 py-2 rounded-full border border-gray-100/50">
              <CalendarIcon size={14} className="text-blue-600" />
              <span>{format(currentTime, 'EEEE, MMM dd, yyyy • hh:mm a')}</span>
            </div>

            <div className="hidden lg:block h-6 w-px bg-gray-200" />

            <DoctorNotifications />
          </div>
        </header>

        {/* MAIN CONTENT */}
        <main className={`${isFullScreenPage ? "p-6 flex-1 overflow-hidden flex flex-col" : "px-6 md:px-12 py-6"} w-full`}>
          <Routes>
            <Route index element={<DoctorDashboardPage doctorName={userName} />} />
            <Route path="appointments" element={<AppointmentsManagementView />} />
            <Route path="calendar" element={<CalendarManagementView />} />
            <Route path="patients" element={<PatientsManagementView />} />
            <Route path="patients-list" element={<PatientsListView />} />
            <Route path="profile" element={<DoctorProfileView />} />
            <Route path="consultations" element={<ConsultationsManagementView />} />
            <Route path="consultations/:id" element={<ConsultationDetails />} />
            <Route path="consultations/:id/report" element={<ConsultationReport />} />
            <Route path="records" element={<PlaceholderView title="Medical Records" />} />
            <Route path="messages" element={<MessagesManagementView />} />
            <Route path="lab-orders" element={<PlaceholderView title="Lab Orders" />} />
            <Route path="analytics" element={<PlaceholderView title="Analytics" />} />
            <Route path="prescriptions" element={<TemplateBuilder />} />
            <Route path="prescriptions/create" element={<CreateTemplateBuilder />} />
            <Route path="prescriptions/:id" element={<TemplateDetailsPage />} />
            <Route path="prescriptions/edit/:prescriptionId" element={<EditPrescription />} />
            <Route path="prescriptions/create/:consultationId" element={<CreatePrescription />} />

            {/* Reports Module Routes */}
            <Route path="report-generation" element={<ReportGeneration />} />
            <Route path="reports" element={<ReportsDashboard />} />
            <Route path="reports/templates" element={<ReportTemplates />} />
            <Route path="reports/drafts" element={<DraftReports />} />
            <Route path="reports/finalized" element={<FinalizedReports />} />
            <Route path="reports/review/:id" element={<AIReportReview />} />
            <Route path="reports/templates/create" element={<CreateTemplate />} />
            <Route path="reports/templates/:id/edit" element={<EditTemplate />} />
            <Route path="reports/preview/:id" element={<TemplateSelectionPreview />} />
            <Route path="reports/view/:id" element={<FinalReportPreview />} />

            <Route path="settings" element={<SettingsManagementView />} />
            <Route path="*" element={<PlaceholderView />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

/* ---------------- Dashboard Page ---------------- */

const DoctorDashboardPage: React.FC<{ doctorName: string }> = ({ doctorName }) => {
  const navigate = useNavigate();
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);

  const quickActions = [
    {
      label: 'New Appointment',
      desc: 'Schedule a consultation',
      icon: <Calendar size={18} />,
      color: 'bg-green-50 text-[#22C55E]',
      action: () => navigate('/doctor-portal/appointments')
    },
    {
      label: 'Write Prescription',
      desc: 'Add medication records',
      icon: <FileText size={18} />,
      color: 'bg-blue-50 text-blue-600',
      action: () => navigate('/doctor-portal/patients')
    },
    {
      label: 'Add Patient',
      desc: 'Register new medical profile',
      icon: <UserPlus size={18} />,
      color: 'bg-purple-50 text-purple-600',
      action: () => setShowAddPatientModal(true)
    },
    {
      label: 'Patient Message',
      desc: 'Open chat widget',
      icon: <MessageSquare size={18} />,
      color: 'bg-orange-50 text-orange-600',
      action: () => navigate('/doctor-portal/messages')
    },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12 text-left">
      {/* Hero Banner Container */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-50/60 via-indigo-50/30 to-blue-50/50 rounded-[32px] border border-blue-50/30 p-8">
        <div className="flex justify-between items-start">
          <div className="max-w-xl">
            <h2 className="text-4xl font-black text-green-500 tracking-tight leading-tight flex items-center gap-2">
              Hello, Dr. {doctorName.split(' ')[doctorName.split(' ').length - 1]} <span className="animate-bounce">👋</span>
            </h2>
            <p className="text-gray-500 font-medium mt-2 text-sm md:text-base">
              Welcome back! Here is an overview of your schedule and tasks.
            </p>
          </div>

          {/* Doctor Image Illustration */}
          <div className="hidden lg:block absolute right-0 top-0 bottom-0 h-76 w-76">
            <img
              src={doctorImg}
              alt="Doctor"
              className="h-full w-full object-contain object-bottom pointer-events-none transform scale-110 origin-bottom"
            />
          </div>
        </div>
        {/* Stats Cards */}
        <StatsOverviewCards />
      </div>

      {/* Redesigned 2-Column Grid Layout matching the reference image */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (Wide) - Today's Schedule + Patient Queue & Pending Reports Row */}
        <div className="lg:col-span-2 space-y-6">
          <TodayAppointmentsWidget />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <UpcomingQueueWidget />
            <AlertsWidget />
          </div>
        </div>

        {/* Right Column (Narrow) - Calendar Overview + AI Assistant + Recent Consultations */}
        <div className="lg:col-span-1 space-y-6">
          <CalendarOverviewWidget />
          {/* <AIAssistantWidget /> */}
          <RecentConsultationsWidget />
        </div>
      </div>

      {/* Add Patient Registration Modal */}
      <PatientRegistrationModal
        open={showAddPatientModal}
        onOpenChange={setShowAddPatientModal}
      />
    </div>
  );
};

/* ---------------- Appointments Management View ---------------- */

const AppointmentsManagementView: React.FC = () => {
  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500 text-left">
      <div>
        <h2 className="text-4xl font-black text-green-500 tracking-tight">
          Appointments
        </h2>
        <p className="text-gray-400 font-semibold mt-1">
          Schedule and manage your patient consultations
        </p>
      </div>

      <AppointmentsManagement />
    </div>
  );
};

/* ---------------- Consultations Management View ---------------- */

const ConsultationsManagementView: React.FC = () => {
  return (
    <div className="w-full animate-in fade-in duration-500 text-left">
      <ConsultationsManagement />
    </div>
  );
};

/* ---------------- Consultation Details View ---------------- */

const ConsultationDetailsView: React.FC = () => {
  return (
    <div className="w-full animate-in fade-in duration-500 text-left">
      <ConsultationDetails />
    </div>
  );
};

/* ---------------- Messages Management View ---------------- */

const MessagesManagementView: React.FC = () => {
  return (
    <div className="w-full h-full animate-in fade-in duration-500 text-left flex flex-col overflow-hidden">
      <MessagesManagement />
    </div>
  );
};

/* ---------------- Settings Management View ---------------- */

const SettingsManagementView: React.FC = () => {
  return (
    <div className="w-full h-full animate-in fade-in duration-500 text-left flex flex-col overflow-hidden">
      <SettingsManagement />
    </div>
  );
};

/* ---------------- Patients Management View ---------------- */

const PatientsManagementView: React.FC = () => {
  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500 text-left">
      <div>
        <h2 className="text-4xl font-black text-green-500 tracking-tigh">
          Patient Queue
        </h2>
        <p className="text-gray-400 font-semibold mt-1">
          Manage patients who have arrived for their appointments
        </p>
      </div>

      <PatientsManagement />
    </div>
  );
};

/* ---------------- Patients List View ---------------- */

const PatientsListView: React.FC = () => {
  return (
    <div className="w-full animate-in fade-in duration-500 text-left">
      <PatientsManagement />
    </div>
  );
};

/* ---------------- Doctor Profile View ---------------- */

const DoctorProfileView: React.FC = () => {
  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500 text-left">
      <DoctorProfile />
    </div>
  );
};

/* ---------------- Calendar Management View ---------------- */

const CalendarManagementView: React.FC = () => {
  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500 text-left">
      <CalendarManagement />
    </div>
  );
};

/* ---------------- Placeholder ---------------- */

const PlaceholderView: React.FC<{ title?: string }> = ({ title = "Section" }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center text-gray-400">
      <ChevronRight size={40} />
    </div>
    <h2 className="text-2xl font-black text-gray-800">{title} Under Development</h2>
    <p className="text-gray-400 max-w-md">The {title.toLowerCase()} section of the doctor portal is currently being built to provide you with the best clinical experience.</p>
  </div>
);

export default DoctorPortal;