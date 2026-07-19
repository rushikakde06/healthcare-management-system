import React, { useState, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";

import Sidebar from "../components/layout/Sidebar";
import AIAssistant from "../components/AIAssistant";
import Call from "../components/Call";
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { LogOut, ChevronDown, Search, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { 
  RCMDashboard, ClaimsView, DenialsView, PaymentsView, 
  AnalyticsView, UsersView, ComplianceView, RCMSettingsView 
} from '@/pages/RCMpages';
import ProfileDropdown from "../components/ProfileDropdown";
import PatientNotifications from "../components/PatientNotifications";
import { usePatientNotifications } from '@/hooks/usePatientNotifications';
import FindDoctor from "./FindDoctor";
import PatientAppointments from "./PatientAppointments";
import ProviderAvailability from "./ProviderAvailability";
import DashboardHome from "./DashboardHome";
import Profile from "./Profile";
import Prescriptions from "./Prescriptions";

const Portal: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { notifications, unreadCount, isLoading: notificationsLoading, error: notificationsError, refreshNotifications, markAllAsRead, deleteNotification } = usePatientNotifications();
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [userName, setUserName] = useState(user?.name || "Muhammad Irfan");
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Sidebar */}
      <Sidebar />

      <div className="flex-1 flex flex-col h-full overflow-y-auto custom-scrollbar">
        {/* HEADER */}
        <header className="h-20 flex items-center justify-between px-6 md:px-12 bg-white shadow-sm sticky top-0 z-40">
          <div className="flex items-center gap-8 flex-1 max-w-lg">
            {/* Search bar removed */}
          </div>

          <div className="flex items-center gap-4">
            {/* Date & Time Widget */}
            <div className="hidden lg:flex items-center gap-2 text-xs font-bold text-gray-500 bg-gray-50 px-4 py-2 rounded-full border border-gray-100/50">
              <Calendar size={14} className="text-[#22C55E]" />
              <span>{format(currentTime, 'EEEE, MMM dd, yyyy • hh:mm a')}</span>
            </div>

            <div className="hidden lg:block h-6 w-px bg-gray-200" />

            <PatientNotifications
              unreadCount={unreadCount}
              notifications={notifications}
              isLoading={notificationsLoading}
              refreshNotifications={refreshNotifications}
              markAllAsRead={markAllAsRead}
            />
          </div>
        </header>

        {/* MAIN CONTENT */}
        <main className="px-6 md:px-12 py-6 w-full">
          <Routes>
            {/* Dashboard */}
            <Route
              index
              element={
                <DashboardHome
                  onStartAI={() => navigate("/portal/ai-assistant")}
                  onStartCall={() => navigate("/portal/calling")}
                  notifications={notifications}
                  unreadCount={unreadCount}
                  notificationsLoading={notificationsLoading}
                  notificationsError={notificationsError}
                  refreshNotifications={refreshNotifications}
                  markAllAsRead={markAllAsRead}
                  deleteNotification={deleteNotification}
                />
              }
            />

            {/* My Appointments */}
            <Route
              path="appointments"
              element={<PatientAppointments />}
            />

            {/* Provider Availability */}
            <Route
              path="availability"
              element={<ProviderAvailability />}
            />

            {/* Prescriptions */}
            <Route
              path="prescriptions"
              element={<Prescriptions />}
            />



            {/* RCM: Revenue Cycle Management */}
            <Route path="rcm" element={<RCMDashboard />} />
            <Route path="rcm/dashboard" element={<RCMDashboard />} />
            <Route path="rcm/claims" element={<ClaimsView />} />
            <Route path="rcm/denials" element={<DenialsView />} />
            <Route path="rcm/payments" element={<PaymentsView />} />
            <Route path="rcm/analytics" element={<AnalyticsView />} />
            <Route path="rcm/users" element={<UsersView />} />
            <Route path="rcm/compliance" element={<ComplianceView />} />
            <Route path="rcm/settings" element={<RCMSettingsView />} />

            {/* AI Assistant */}
            <Route
              path="ai-assistant"
              element={
                <div className="flex justify-center items-center w-full py-4">
                  <AIAssistant onEndCall={() => navigate("/portal")} />
                </div>
              }
            />

            {/* Call */}
            <Route
              path="calling"
              element={
                <div className="flex justify-center items-center w-full py-4">
                  <Call onEndCall={() => navigate("/portal")} />
                </div>
              }
            />
            {/* Find a Doctor */}
            <Route path="find-doctor" element={<FindDoctor />} />
            {/* Profile Settings */}
            <Route path="profile" element={<Profile />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};









/* ---------------- Support Card ---------------- */

export default Portal;
