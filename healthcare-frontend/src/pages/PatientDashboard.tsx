import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import TelehealthCard from "@/components/dashboard/TelehealthCard";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calendar,
  Clock,
  User,
  LogOut,
  Phone,
  PhoneOff,
  Shield,
  FileText,
  CalendarDays,
  CheckCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { InsuranceForm } from "@/components/insurance/InsuranceForm";
import { DocumentUpload } from "@/components/insurance/DocumentUpload";
import { useInsurance } from "@/contexts/InsuranceContext";
import { useAppointmentRefresh } from "@/contexts/AppointmentRefreshContext";
import apiClient from "@/lib/apiClient";

interface Appointment {
  id: string;
  doctorName: string;
  date: string;
  time: string;
  status: "scheduled" | "completed" | "in-progress";
}

const PatientDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { patientProfile, updatePatientProfile, validateInsurance } =
    useInsurance();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isCallActive, setIsCallActive] = useState(false);
  const [callStatus, setCallStatus] = useState<string>("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [countryCode, setCountryCode] = useState("+1");

  // Check if patient has completed all required details
  const isProfileComplete =
    patientProfile &&
    patientProfile.firstName &&
    patientProfile.lastName &&
    patientProfile.dateOfBirth &&
    patientProfile.phone &&
    patientProfile.address.street &&
    patientProfile.address.city &&
    patientProfile.address.state &&
    patientProfile.address.zipCode;

  const hasRequiredDocuments =
    patientProfile &&
    patientProfile.documents.length >= 1 && // At least ID proof
    patientProfile.documents.some((doc) => doc.type === "id_proof");

  const canScheduleAppointment =
    isProfileComplete && hasRequiredDocuments;

  // Initialize patient profile on mount
  useEffect(() => {
    if (user && !patientProfile) {
      updatePatientProfile({
        id: user.id,
        firstName: user.name.split(" ")[0],
        lastName: user.name.split(" ")[1] || "",
        dateOfBirth: "1990-01-01",
        email: user.email,
        phone: "",
        address: {
          street: "",
          city: "",
          state: "",
          zipCode: "",
        },
        documents: [],
        emergencyContact: {
          name: "",
          relationship: "",
          phone: "",
        },
      });
    }
  }, [user, patientProfile, updatePatientProfile]);

  const { refreshCount: appointmentRefreshCount } = useAppointmentRefresh ? useAppointmentRefresh() : { refreshCount: 0 };

  useEffect(() => {
    if (!user || user.type !== "patient") {
      navigate("/login");
      return;
    }

    // Fetch both traditional appointments and telehealth consultations in parallel
    Promise.all([
      apiClient.get(`/appointments/patient/${user.id}`).catch(() => ({ data: [] })),
      apiClient.get('/consultations/', { skipAuthRedirect: true }).catch(() => ({ data: [] }))
    ]).then(([aptRes, consRes]) => {
      const aptList = Array.isArray(aptRes.data) ? aptRes.data : [];
      
      const rawCons = consRes.data;
      const consList = Array.isArray(rawCons)
        ? rawCons
        : Array.isArray(rawCons?.consultations)
        ? rawCons.consultations
        : Array.isArray(rawCons?.data)
        ? rawCons.data
        : [];

      // Map traditional appointments
      const mappedApts: Appointment[] = aptList.map((apt: any) => {
        const dateObj = new Date(apt.time);
        return {
          id: `apt-${apt.id}`,
          doctorName: apt.doctorName || `Doctor ID: ${apt.doctorId}`,
          date: dateObj.toLocaleDateString(),
          time: dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: apt.status || 'scheduled'
        };
      });

      // Map telehealth consultations
      const mappedCons: Appointment[] = consList.map((c: any) => {
        const dateObj = new Date(c.scheduled_at);
        return {
          id: `cons-${c.id}`,
          doctorName: c.doctor_name || `Doctor ID: ${c.doctor_id}`,
          date: dateObj.toLocaleDateString(),
          time: dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: c.status || 'scheduled'
        };
      });

      // Combine and sort chronologically
      const combined = [...mappedApts, ...mappedCons];
      combined.sort((a, b) => {
        return new Date(`${a.date} ${a.time}`).getTime() - new Date(`${b.date} ${b.time}`).getTime();
      });

      setAppointments(combined);
    }).catch((error) => {
      console.error("Failed to load patient appointments:", error);
    });
  }, [user, navigate, appointmentRefreshCount]);

  const startCall = () => {
    if (!phoneNumber.trim()) {
      toast({
        title: "Phone number required",
        description: "Please enter your phone number to receive a call",
        variant: "destructive",
      });
      return;
    }

    setIsCallActive(true);
    setCallStatus(`Calling ${countryCode} ${phoneNumber}...`);

    // Simulate call connection to patient's number
    setTimeout(() => {
      setCallStatus("Connected to AI Receptionist");
    }, 2000);
  };

  const endCall = () => {
    setIsCallActive(false);
    setCallStatus("");

    // Simulate appointment being scheduled after call
    const newAppointment: Appointment = {
      id: Date.now().toString(),
      doctorName: "Dr. Smith",
      date: "2025-08-22",
      time: "10:00 AM",
      status: "scheduled",
    };
    setAppointments([...appointments, newAppointment]);

    toast({
      title: "Appointment Scheduled!",
      description: "Your appointment has been booked successfully via call",
    });
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-gradient-soft">
      {/* Header */}
      <header className="bg-background border-b shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-primary p-2 rounded-lg">
              <User className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">Patient Portal</h1>
              <p className="text-muted-foreground text-sm">
                Welcome, {user?.name}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={handleLogout}
            className="flex items-center gap-2"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-3 mb-8">
          <Card className="rounded-3xl border border-gray-100 bg-white shadow-sm p-6">
            <CardHeader className="p-0">
              <CardTitle className="text-lg">Appointment Overview</CardTitle>
              <CardDescription>Quick summary of your upcoming care.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 pt-4">
              <div className="space-y-4">
                <div className="rounded-3xl bg-slate-50 p-4">
                  <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Total visits</p>
                  <p className="mt-3 text-3xl font-semibold text-slate-900">{appointments.length}</p>
                </div>
                <div className="rounded-3xl border border-slate-100 p-4">
                  <p className="text-sm text-slate-500">Next appointment</p>
                  <p className="mt-2 text-base font-medium text-slate-900">
                    {appointments[0]?.date ? `${appointments[0].date} · ${appointments[0].time}` : "No upcoming appointments"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-gray-100 bg-white shadow-sm p-6">
            <CardHeader className="p-0">
              <CardTitle className="text-lg">Patient Readiness</CardTitle>
              <CardDescription>Profile and document status.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 pt-4">
              <div className="space-y-4">
                <div className="rounded-3xl bg-slate-50 p-4">
                  <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Profile</p>
                  <p className="mt-2 font-medium text-slate-900">{isProfileComplete ? "Complete" : "Action needed"}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <TelehealthCard />
        </div>

        <Tabs defaultValue="appointments" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-8">
            <TabsTrigger value="appointments">My Appointments</TabsTrigger>
            <TabsTrigger value="identity">Identity Verification</TabsTrigger>
            <TabsTrigger value="personal">Personal Details</TabsTrigger>
            <TabsTrigger value="account">Account Setup</TabsTrigger>
          </TabsList>

          <TabsContent value="appointments" className="mt-6">
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                  <CalendarDays className="h-6 w-6 text-primary" />
                  My Appointments
                </h2>
              </div>
              
              {appointments.length === 0 ? (
                <Card className="border-dashed border-2 bg-gray-50/50">
                  <CardContent className="flex flex-col items-center justify-center py-16">
                    <Calendar className="h-12 w-12 text-gray-300 mb-4" />
                    <p className="text-gray-500 font-medium text-lg">No appointments scheduled</p>
                    <p className="text-gray-400 text-sm mt-1">Your upcoming visits will appear here.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {appointments.map((apt) => (
                    <Card key={apt.id} className="hover:shadow-md transition-shadow border-l-4 border-l-primary">
                      <CardContent className="p-5">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h3 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                              <User className="h-4 w-4 text-gray-400" />
                              {apt.doctorName}
                            </h3>
                            <div className="space-y-1 mt-3">
                              <span className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                                <Calendar className="h-4 w-4 text-primary" /> {apt.date}
                              </span>
                              <span className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                                <Clock className="h-4 w-4 text-primary" /> {apt.time}
                              </span>
                            </div>
                          </div>
                          <Badge variant={apt.status === 'scheduled' ? 'default' : 'secondary'} className="capitalize">
                            {apt.status}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* <TabsContent value="identity">
            <IdentityVerification />
          </TabsContent>
          <TabsContent value="personal">
            <PersonalDetails />
          </TabsContent>
          <TabsContent value="insurance">
            <InsuranceDetails />
          </TabsContent>
          <TabsContent value="account">
            <AccountSetup />
          </TabsContent> */}
        </Tabs>
      </div>
    </div>
  );
};

export default PatientDashboard;
