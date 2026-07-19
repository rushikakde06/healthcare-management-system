import React, { useState, useEffect } from "react";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import {
  User, Camera, Calendar, Shield, Key, Lock, Smartphone, Laptop,
  ChevronRight, Download, Trash2, Globe, Clock, Check, AlertCircle,
  Eye, EyeOff, ShieldAlert, Bell, ToggleLeft, ToggleRight
} from 'lucide-react';
import apiClient from '@/lib/apiClient';

const Profile: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'preferences' | 'notifications'>('profile');

  // Personal Info Form States
  const [fullName, setFullName] = useState(user?.name || "John Doe");
  const [dob, setDob] = useState("1990-03-15");
  const [email, setEmail] = useState(user?.email || "john.doe@email.com");
  const [phone, setPhone] = useState(user?.phone || "+91 98765 43210");
  const [gender, setGender] = useState("Male");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [address, setAddress] = useState("123, Green Park, New Delhi, Delhi - 110016");
  const [profilePic, setProfilePic] = useState<string | null>(null);

  // Security Form States
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [activeSessions, setActiveSessions] = useState([
    { id: 1, device: "Chrome on Windows", location: "New Delhi, India", ip: "192.168.1.45", current: true, icon: <Laptop size={18} /> },
    { id: 2, device: "iPhone 15 Pro", location: "New Delhi, India", ip: "103.88.22.11", current: false, icon: <Smartphone size={18} /> },
    { id: 3, device: "Safari on MacOS", location: "Mumbai, India", ip: "182.74.88.42", current: false, icon: <Laptop size={18} /> },
  ]);

  // Preferences States
  const [language, setLanguage] = useState("English");
  const [timezone, setTimezone] = useState("(GMT +05:30) India");
  const [dateFormat, setDateFormat] = useState("DD MMM YYYY");

  // Notifications States
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifySMS, setNotifySMS] = useState(false);
  const [notifyPush, setNotifyPush] = useState(true);
  const [notifyAppointments, setNotifyAppointments] = useState(true);

  // Modal States
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Calculate profile completion percentage based on filled fields
  const getCompletionPercentage = () => {
    const fields = [fullName, dob, email, phone, gender, bloodGroup, address, profilePic];
    const filledFields = fields.filter(f => f !== null && f !== "").length;
    return Math.round((filledFields / fields.length) * 100);
  };

  const completionPercentage = getCompletionPercentage();

  const handleSaveChanges = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: "Profile Updated",
      description: "Your personal information has been saved successfully.",
      variant: "default",
    });
  };

  const handleSavePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: "Preferences Saved",
      description: "Your account preferences have been updated.",
      variant: "default",
    });
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({
        title: "Validation Error",
        description: "Please fill in all password fields.",
        variant: "destructive",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        title: "Password Mismatch",
        description: "New password and confirmation do not match.",
        variant: "destructive",
      });
      return;
    }
    // Simulate successful password update
    toast({
      title: "Password Updated",
      description: "Your password has been changed successfully.",
      variant: "default",
    });
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePic(reader.result as string);
        toast({
          title: "Photo Updated",
          description: "Your profile picture has been uploaded.",
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDownloadData = () => {
    const userData = {
      personalInfo: { fullName, dob, email, phone, gender, bloodGroup, address },
      security: { twoFactorEnabled, activeSessionsCount: activeSessions.length },
      preferences: { language, timezone, dateFormat },
      notifications: { notifyEmail, notifySMS, notifyPush, notifyAppointments },
      exportTimestamp: new Date().toISOString()
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(userData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `healthcare_profile_data_${user?.id || 'patient'}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    toast({
      title: "Data Exported",
      description: "Your personal health profile data has been downloaded.",
      variant: "default",
    });
  };

  const handleTerminateSession = (sessionId: number) => {
    setActiveSessions(activeSessions.filter(s => s.id !== sessionId));
    toast({
      title: "Session Terminated",
      description: "The selected session has been successfully logged out.",
    });
  };

  const handleDeleteAccount = () => {
    setShowDeleteModal(false);
    toast({
      title: "Request Submitted",
      description: "Your account deletion request has been registered and is under review.",
      variant: "destructive",
    });
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700 pb-16">

      {/* Page Header */}
      <div>
        <h2 className="text-4xl font-black text-gray-900 tracking-tight">
          Profile Settings
        </h2>
        <p className="text-gray-400 font-semibold mt-1">
          Manage your personal information and account settings.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-100 gap-8 overflow-x-auto pb-0.5 custom-scrollbar">
        {[
          { id: 'profile', label: 'Profile Information', icon: <User size={16} /> },
          // { id: 'security', label: 'Security', icon: <Shield size={16} /> },
          // { id: 'preferences', label: 'Preferences', icon: <Globe size={16} /> },
          // { id: 'notifications', label: 'Notifications', icon: <Bell size={16} /> }
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 pb-4 px-1 font-bold text-sm tracking-tight transition-all relative whitespace-nowrap ${isActive ? "text-[#22C55E]" : "text-gray-400 hover:text-gray-800"
                }`}
            >
              {tab.icon}
              {tab.label}
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#22C55E] rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Two-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">

        {/* Left Column: Form/Detail Card (Spans 2 columns on lg) */}
        <div className="lg:col-span-3 space-y-8">

          {/* TAB 1: Profile Information */}
          {activeTab === 'profile' && (
            <div className="bg-white border border-gray-100 rounded-[32px] p-8 shadow-sm space-y-8">
              <h3 className="text-xl font-black text-gray-800">Personal Information</h3>

              <div className="flex flex-col md:flex-row gap-8 items-center md:items-start">

                {/* Avatar area */}
                <div className="flex flex-col items-center space-y-3">
                  <div className="relative group">
                    <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-50 border-2 border-gray-100 flex items-center justify-center shadow-inner relative">
                      {profilePic ? (
                        <img src={profilePic} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-tr from-green-50 to-emerald-100 flex items-center justify-center text-emerald-600 text-4xl font-black uppercase">
                          {fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </div>
                      )}
                    </div>

                    <label className="absolute bottom-1 right-1 bg-white border border-gray-100 rounded-full p-2.5 shadow-md hover:shadow-lg hover:scale-105 cursor-pointer transition-all text-gray-600 hover:text-[#22C55E]">
                      <Camera size={16} />
                      <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                    </label>
                  </div>

                  <div className="text-center">
                    <h4 className="font-extrabold text-gray-800 text-lg leading-tight">{fullName}</h4>
                    <p className="text-xs text-gray-400 font-semibold mt-1 truncate max-w-[180px]">{email}</p>
                  </div>

                  <label className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors hover:underline cursor-pointer uppercase tracking-wider">
                    Change Photo
                    <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                  </label>
                </div>

                {/* Fields Form */}
                <form onSubmit={handleSaveChanges} className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-5 w-full">

                  {/* Full Name */}
                  <div className="flex flex-col space-y-1.5 col-span-1 md:col-span-1">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50/70 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 text-xs font-semibold text-gray-800"
                    />
                  </div>

                  {/* Date of Birth */}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Date of Birth</label>
                    <div className="relative">
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full pl-4 pr-10 py-3 bg-gray-50/70 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 text-xs font-semibold text-gray-800"
                      />
                      <Calendar className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                    </div>
                  </div>

                  {/* Email Address */}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50/70 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 text-xs font-semibold text-gray-800"
                    />
                  </div>

                  {/* Phone Number */}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Phone Number</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50/70 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 text-xs font-semibold text-gray-800"
                    />
                  </div>

                  {/* Gender */}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Gender</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50/70 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 text-xs font-semibold text-gray-800 cursor-pointer"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {/* Blood Group */}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Blood Group</label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50/70 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 text-xs font-semibold text-gray-800 cursor-pointer"
                    >
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                    </select>
                  </div>

                  {/* Address */}
                  <div className="flex flex-col space-y-1.5 col-span-1 md:col-span-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Address</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50/70 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 text-xs font-semibold text-gray-800"
                    />
                  </div>

                  {/* Submit button container */}
                  <div className="col-span-1 md:col-span-2 flex justify-end pt-4">
                    <button
                      type="submit"
                      className="bg-[#22C55E] hover:bg-[#16a34a] text-white px-8 py-3 rounded-xl font-bold text-xs transition-all shadow-sm shadow-green-100 uppercase tracking-wider"
                    >
                      Save Changes
                    </button>
                  </div>

                </form>
              </div>

            </div>
          )}

          {/* TAB 2: Security */}
          

          {/* TAB 3: Preferences */}
          

          {/* TAB 4: Notifications */}
          

          {/* Security Summary Panel (matches mockup card: Security details on left column below main form) */}
          

        </div>

        {/* Right Column: Shared Widgets (Account Summary, Quick Actions, Preferences/Notifications preview) */}
        

      </div>

      {/* Privacy Banner Footer */}
      <div className="bg-gradient-to-r from-blue-50/30 to-green-50/30 border border-gray-100 rounded-2xl p-4 flex flex-col md:flex-row justify-between items-center gap-3">
        <div className="flex items-center gap-3 text-center md:text-left">
          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 flex-shrink-0">
            <Shield size={16} />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-700">Your privacy is important to us</p>
            <p className="text-[10px] text-gray-400 font-semibold mt-0.5">We use industry-standard security measures to protect your personal information.</p>
          </div>
        </div>

        <a
          href="#privacy"
          onClick={(e) => { e.preventDefault(); toast({ title: "Privacy Policy", description: "Loading document..." }); }}
          className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors uppercase tracking-wider whitespace-nowrap"
        >
          Privacy Policy
        </a>
      </div>

      {/* Delete Account Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] p-8 max-w-md w-full border border-gray-100 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200">

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0">
                <ShieldAlert size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-800">Delete Account?</h3>
                <p className="text-xs text-gray-400 font-semibold mt-0.5">This action is permanent and cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-gray-500 font-medium leading-relaxed">
              Are you sure you want to permanently delete your Health Portal account? All your consultation history, prescriptions, billing records, and personal insurance data will be irreversibly erased from our servers.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-500 hover:bg-gray-50 transition-colors uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-green-600 text-white text-xs font-bold transition-colors shadow-sm uppercase tracking-wider"
              >
                Confirm Delete
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default Profile;
