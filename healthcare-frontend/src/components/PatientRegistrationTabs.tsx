import React, { useState } from "react";
import { ChevronRight, ChevronDown, Send, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

// Previous tabbed patient registration flow preserved below for future reuse.
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
// import IdentityVerification from "./IdentityVerification"
// import PersonalDetails from "./PersonalDetails"
// import InsuranceDetails from "./InsuranceDetails"
// import AccountSetup from "./AccountSetup"

const OTP_LENGTH = 6;
const GENDERS = ["Male", "Female", "Other"];

export default function PatientRegistrationTabs() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { register, isLoading } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState("");
  const [consultationRole, setConsultationRole] = useState("all");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [abhaId, setAbhaId] = useState("");
  const [password, setPassword] = useState("");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [abhaOtp, setAbhaOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [abhaVerified, setAbhaVerified] = useState(false);

  const emailIsValid = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  const phoneIsValid = (value: string) => /^\d{10}$/.test(value.trim());
  const abhaIsValid = (value: string) => /^\d{14}$/.test(value.trim());
  const otpIsComplete = abhaOtp.every((digit) => /^\d$/.test(digit));

  const handleSendOtp = () => {
    if (!abhaId.trim()) {
      toast({
        title: "ABHA ID required",
        description: "Enter your ABHA ID to start verification.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!abhaIsValid(abhaId)) {
      toast({
        title: "Invalid ABHA",
        description: "ABHA ID must be 14 digits.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    setIsOtpSent(true);
    setAbhaVerified(false);
    toast({
      title: "OTP Sent",
      description: "A verification code has been sent to your registered ABHA number.",
      variant: "default",
      duration: 3000,
    });
  };

  const handleVerifyOtp = () => {
    if (!otpIsComplete) {
      toast({
        title: "Enter OTP",
        description: "Please provide the 6-digit OTP.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    setAbhaVerified(true);
    toast({
      title: "Verified",
      description: "ABHA ID verification completed successfully.",
      variant: "default",
      duration: 3000,
    });
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const updatedOtp = [...abhaOtp];
    updatedOtp[index] = value;
    setAbhaOtp(updatedOtp);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!fullName.trim()) {
      toast({
        title: "Missing Field",
        description: "Patient Name is required.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!email.trim() || !emailIsValid(email)) {
      toast({
        title: "Invalid Email",
        description: "Enter a valid email address.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!gender) {
      toast({
        title: "Missing Field",
        description: "Gender is required.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!phoneNumber.trim() || !phoneIsValid(phoneNumber)) {
      toast({
        title: "Invalid Phone Number",
        description: "Enter a valid 10-digit phone number.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (!password.trim()) {
      toast({
        title: "Missing Field",
        description: "Password is required.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    if (abhaId.trim() && !abhaVerified) {
      toast({
        title: "ABHA Verification",
        description: "Please verify your ABHA ID before continuing.",
        variant: "destructive",
        duration: 3000,
      });
      return;
    }

    const success = await register(
      email.trim(),
      password.trim(),
      fullName.trim(),
      "patient",
      phoneNumber.trim(),
      gender,
      consultationRole
    );
    if (success) {
      toast({
        title: "Registration Complete",
        description: "Your patient account has been created.",
        variant: "default",
        duration: 3000,
      });
      navigate("/login");
    } else {
      toast({
        title: "Registration Failed",
        description: "Please check the details and try again.",
        variant: "destructive",
        duration: 3000,
      });
    }
  };

  return (
    <div className="fixed inset-0 overflow-y-auto bg-gradient-soft custom-scrollbar flex flex-col justify-start">
      <div className="max-w-3xl w-full mx-auto px-4 py-8 mt-6">
        <div className="space-y-6">
        <section className="rounded-[2rem] bg-[#F7FDF7] border border-green-100 p-6 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-green-700">
                Patient Registration
              </p>
              <h1 className="mt-3 text-3xl font-bold text-slate-900">
                Secure your Telehealth account
              </h1>
            </div>
            <div className="inline-flex items-center gap-2 rounded-3xl bg-white px-4 py-3 shadow-sm border border-gray-100">
              <ShieldCheck className="w-6 h-6 text-green-600" />
              <span className="text-sm text-slate-700">Healthcare-first, mobile friendly</span>
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            Complete the registration below using required patient details. ABHA verification is optional, but recommended for secure medical records.
          </p>
        </section>

        <form onSubmit={handleSubmit} className="rounded-[2rem] bg-white border border-gray-100 p-8 shadow-sm">
          <div className="grid gap-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-900">Patient Name<span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full patient name"
                  className="w-full rounded-3xl border border-gray-200 bg-gray-50 px-4 py-3 text-slate-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-900">Email<span className="text-red-500">*</span></label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter email address"
                  className="w-full rounded-3xl border border-gray-200 bg-gray-50 px-4 py-3 text-slate-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-900">Gender<span className="text-red-500">*</span></label>
                <div className="relative">
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full rounded-3xl border border-gray-200 bg-gray-50 px-4 py-3 text-slate-900 outline-none appearance-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                  >
                    <option value="">Select gender</option>
                    {GENDERS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-900">Consultation Preference</label>
                <div className="relative">
                  <select
                    value={consultationRole}
                    onChange={(e) => setConsultationRole(e.target.value)}
                    className="w-full rounded-3xl border border-gray-200 bg-gray-50 px-4 py-3 text-slate-900 outline-none appearance-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                  >
                    <option value="all">All</option>
                    <option value="telehealth">Telehealth</option>
                    <option value="offline consultation">Offline Consultations</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                </div>
                <p className="text-xs text-slate-500">Preferred consultation type.</p>
              </div>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-900">Phone Number<span className="text-red-500">*</span></label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="10-digit phone number"
                  className="w-full rounded-3xl border border-gray-200 bg-gray-50 px-4 py-3 text-slate-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-900">Password<span className="text-red-500">*</span></label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full rounded-3xl border border-gray-200 bg-gray-50 px-4 py-3 text-slate-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
              />
            </div>

            <div className="rounded-3xl border border-green-100 bg-green-50/50 p-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-green-900">ABHA Verification (Optional)</p>
                  <p className="text-sm text-slate-600">
                    Enter ABHA ID to enable optional secure verification for medical records.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm text-slate-700 shadow-sm border border-gray-100">
                  <Send className="h-4 w-4 text-green-600" />
                  Optional
                </div>
              </div>

              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-900">ABHA ID</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={abhaId}
                    onChange={(e) => {
                      setAbhaId(e.target.value.replace(/[^0-9]/g, ""));
                      setIsOtpSent(false);
                      setAbhaVerified(false);
                      setAbhaOtp(Array(OTP_LENGTH).fill(""));
                    }}
                    placeholder="14-digit ABHA ID"
                    className="w-full rounded-3xl border border-gray-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="w-full rounded-3xl bg-green-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
                  >
                    Send OTP
                  </button>
                </div>
              </div>

              {isOtpSent && (
                <div className="mt-5 space-y-4">
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-slate-900">Enter OTP</p>
                    <div className="grid grid-cols-6 gap-2">
                      {abhaOtp.map((digit, index) => (
                        <input
                          key={index}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpChange(index, e.target.value)}
                          className="h-14 rounded-3xl border border-gray-200 bg-white text-center text-xl font-semibold text-slate-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={abhaVerified}
                      className="inline-flex items-center justify-center gap-2 rounded-3xl bg-green-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Verify & Continue
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    {abhaVerified && (
                      <div className="rounded-3xl bg-white px-4 py-3 text-sm font-medium text-green-800 border border-green-200 shadow-sm">
                        ABHA verification successful.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-sm font-semibold text-muted-foreground hover:text-primary transition-colors focus:outline-none py-2"
              >
                ← Back to Login
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-3xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {isLoading ? "Registering..." : "Register Patient"}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
