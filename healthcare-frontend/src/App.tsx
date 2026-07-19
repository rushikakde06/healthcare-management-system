import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { AppointmentRefreshProvider } from "@/contexts/AppointmentRefreshContext";
import { InsuranceProvider } from "@/contexts/InsuranceContext";
import Login from "./pages/Login";
import PatientDashboard from "./pages/PatientDashboard";
import Consultation from "./pages/Consultation";
import NotFound from "./pages/NotFound";
import PatientRegistrationTabs from "@/components/PatientRegistrationTabs";
import Portal from "./pages/Portal";
import DoctorPortal from "./pages/DoctorPortal";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <InsuranceProvider>
          <AppointmentRefreshProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <Routes>
                {/* The app opens directly on the login screen — no landing page. */}
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/registration" element={<PatientRegistrationTabs />} />
                <Route path="/patient-dashboard" element={<PatientDashboard />} />
                <Route path="/doctor-dashboard" element={<DoctorPortal />} />
                <Route path="/consultation/:appointmentId" element={<Consultation />} />
                <Route path="/portal/*" element={<Portal />} />
                <Route path="/doctor-portal/*" element={<DoctorPortal />} />
                <Route path="/doctor/*" element={<DoctorPortal />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </AppointmentRefreshProvider>
        </InsuranceProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
