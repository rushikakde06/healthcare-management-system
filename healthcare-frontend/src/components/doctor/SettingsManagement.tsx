import React, { useState } from 'react';
import {
  Search,
  Bell,
  MessageSquare,
  ChevronDown,
  Globe,
  Clock,
  Calendar,
  FileText,
  Sliders,
  Database,
  Lock,
  ChevronRight,
  User,
  Shield,
  CreditCard,
  History,
  CheckCircle,
  HelpCircle,
  PhoneCall,
  Lightbulb,
  Pill,
  ClipboardPlus,
  SlidersHorizontal,
  Info
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import doctor2Img from '../../assets/images/doctor2.jpg';

/* ---------------- Types ---------------- */
type SettingsTab = 'General' | 'Profile' | 'Clinic' | 'Users & Roles' | 'Notifications' | 'Integrations' | 'Security' | 'Billing' | 'Audit Logs';

const CustomSwitch: React.FC<{ checked: boolean; onChange: (checked: boolean) => void }> = ({ checked, onChange }) => {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
        checked ? 'bg-blue-600' : 'bg-gray-200'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
};

const SettingsManagement: React.FC = () => {
  const { toast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<SettingsTab>('General');
  const [appearance, setAppearance] = useState('Light');
  const [defaultDashboard, setDefaultDashboard] = useState('Dashboard');

  // Quick Settings Toggles
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsNotifications, setSmsNotifications] = useState(true);
  const [clinicalAlerts, setClinicalAlerts] = useState(true);
  const [darkModeToggle, setDarkModeToggle] = useState(false);

  const handleAction = (label: string) => {
    toast({
      title: 'Action Triggered',
      description: `Settings action "${label}" launched successfully.`,
    });
  };

  const handleToggleDarkMode = (checked: boolean) => {
    setDarkModeToggle(checked);
    setAppearance(checked ? 'Dark' : 'Light');
    toast({
      title: 'Theme Changed',
      description: `Appearance shifted to ${checked ? 'Dark' : 'Light'} Mode.`,
    });
  };

  return (
    <div className="flex flex-col h-full gap-4 max-w-[1700px] mx-auto animate-in fade-in duration-500 text-left overflow-hidden w-full pb-2">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-gray-100 pb-2 shrink-0">
        <div>
          <h2 className="text-3xl font-black text-gray-900 tracking-tight">Settings</h2>
          <p className="text-xs text-gray-400 font-semibold mt-0.5">
            Manage your account, preferences and system settings
          </p>
        </div>

        {/* Global Search & Profile header elements */}
        <div className="flex items-center gap-3.5 ml-auto">
          <div className="relative group w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input 
              type="text" 
              placeholder="Search patient by name or MRN..."
              className="pl-10 pr-8 py-2 bg-gray-50 border border-gray-100 rounded-full w-full focus:outline-none focus:ring-2 focus:ring-blue-600/20 transition-all text-xs font-semibold text-gray-700"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-bold text-gray-450 bg-white border px-1.5 py-0.5 rounded uppercase tracking-wider pointer-events-none">
              ΓîÿK
            </span>
          </div>

          <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-all shrink-0 relative">
            <Bell size={15} />
            <span className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full text-[8px] font-bold px-1 min-w-[14px] text-center">3</span>
          </button>
          <button className="w-9 h-9 border border-gray-150 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-all shrink-0 relative">
            <MessageSquare size={15} />
            <span className="absolute -top-1 -right-1 bg-blue-600 text-white rounded-full text-[8px] font-bold px-1 min-w-[14px] text-center">5</span>
          </button>

          <div className="h-6 w-px bg-gray-150" />

          {/* Doctor Info Bubble */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-blue-50/60 overflow-hidden border border-blue-100/50">
              <img
                src={doctor2Img}
                alt="Doctor Profile"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h4 className="text-xs font-black text-gray-800 leading-tight">Dr. John Smith</h4>
              <span className="text-[9px] font-bold text-gray-450 block uppercase leading-none mt-0.5">Cardiologist</span>
            </div>
            <ChevronDown size={12} className="text-gray-400 ml-0.5" />
          </div>
        </div>
      </div>

      {/* SUB-HEADER TABS */}
      <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex gap-6 border-b border-gray-150/70 pb-px">
          {([
            'General', 'Profile', 'Clinic', 'Users & Roles', 'Notifications', 'Integrations', 'Security', 'Billing', 'Audit Logs'
          ] as SettingsTab[]).map((tab) => {
            const isActive = activeSubTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveSubTab(tab)}
                className={`pb-3 text-xs font-black whitespace-nowrap transition-colors relative px-2.5 flex items-center gap-1.5 ${
                  isActive ? 'text-blue-600 font-extrabold' : 'text-gray-450 hover:text-gray-800'
                }`}
              >
                {tab}
                {isActive && (
                  <div className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-600 rounded-t-full"></div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-COLUMN WORKSPACE CONTAINER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1 min-h-0 overflow-hidden">
        
        {/* COLUMN 1: MAIN SETTINGS (lg:col-span-8) */}
        <div className="lg:col-span-8 space-y-5 h-full overflow-y-auto pr-1 custom-scrollbar text-left">
          
          {/* General Settings card */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-wide">General Settings</h3>
            </div>

            <div className="divide-y divide-gray-50 space-y-3.5">
              
              {/* Clinic Information */}
              <div className="flex items-center justify-between pt-3.5 first:pt-0">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-50/60 border border-blue-100/30 flex items-center justify-center text-blue-600 shrink-0 mt-0.5">
                    <Info size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Clinic Information</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">View and update your clinic details, address and contact information.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Clinic Information')}
                  className="px-4 py-1.5 bg-gray-50 border border-gray-150 rounded-xl hover:bg-gray-100 text-xs font-bold text-gray-700 transition-colors shrink-0"
                >
                  Manage
                </button>
              </div>

              {/* Regional & Language */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50/60 border border-emerald-100/30 flex items-center justify-center text-emerald-600 shrink-0 mt-0.5">
                    <Globe size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Regional & Language</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Set your language, time zone, date format and measurement units.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Regional & Language')}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-850 transition-colors"
                >
                  <span>English (US)</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* Working Hours */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-50/60 border border-amber-100/30 flex items-center justify-center text-amber-600 shrink-0 mt-0.5">
                    <Clock size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Working Hours</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Configure your clinic working days and consultation hours.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Working Hours')}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-850 transition-colors"
                >
                  <span>Mon - Sat, 09:00 AM - 06:00 PM</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* Appointment Settings */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-purple-50/60 border border-purple-100/30 flex items-center justify-center text-purple-600 shrink-0 mt-0.5">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Appointment Settings</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Manage appointment duration, buffer time and cancellation policy.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Appointment Settings')}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-850 transition-colors"
                >
                  <span>30 mins, 15 mins buffer</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* Consultation Settings */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-100/30 flex items-center justify-center text-teal-600 shrink-0 mt-0.5">
                    <Sliders size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Consultation Settings</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Configure default consultation type, follow up rules and templates.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Consultation Settings')}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-850 transition-colors"
                >
                  <span>Video, In-Person</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* Prescriptions */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-100/30 flex items-center justify-center text-rose-600 shrink-0 mt-0.5">
                    <Pill size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Prescriptions</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Manage prescription templates, drug database and print settings.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Prescriptions Settings')}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-850 transition-colors"
                >
                  <span>Drug DB: MediBase</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* Lab Orders */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-cyan-50 border border-cyan-100/30 flex items-center justify-center text-cyan-600 shrink-0 mt-0.5">
                    <ClipboardPlus size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Lab Orders</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Set default labs, report delivery preferences and sample instructions.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Lab Orders Settings')}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-850 transition-colors"
                >
                  <span>Auto-assign labs</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* Documents & Reports */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100/30 flex items-center justify-center text-indigo-600 shrink-0 mt-0.5">
                    <FileText size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Documents & Reports</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Configure report headers, footers and document preferences.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Documents & Reports Settings')}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-850 transition-colors"
                >
                  <span>Header, Footer, Logo</span>
                  <ChevronRight size={14} />
                </button>
              </div>

            </div>
          </div>

          {/* System Preferences card */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-wide">System Preferences</h3>
            </div>

            <div className="divide-y divide-gray-50 space-y-3.5">
              
              {/* Appearance */}
              <div className="flex items-center justify-between pt-3.5 first:pt-0">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-orange-50 border border-orange-100/30 flex items-center justify-center text-orange-600 shrink-0 mt-0.5">
                    <SlidersHorizontal size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Appearance</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Choose theme, layout density and display preferences.</p>
                  </div>
                </div>
                
                {/* Select Option */}
                <select
                  value={appearance}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAppearance(val);
                    setDarkModeToggle(val === 'Dark');
                    toast({ title: 'Appearance Updated', description: `Theme set to ${val}.` });
                  }}
                  className="bg-gray-50 border border-gray-150 rounded-xl px-3.5 py-2 text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="Light">ΓÿÇ∩╕Å Light</option>
                  <option value="Dark">≡ƒîÖ Dark</option>
                  <option value="System">≡ƒÆ╗ System</option>
                </select>
              </div>

              {/* Default Dashboard */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100/30 flex items-center justify-center text-blue-600 shrink-0 mt-0.5">
                    <Info size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Default Dashboard</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Choose your default landing page after login.</p>
                  </div>
                </div>
                
                {/* Select Option */}
                <select
                  value={defaultDashboard}
                  onChange={(e) => {
                    setDefaultDashboard(e.target.value);
                    toast({ title: 'Default Dashboard Updated', description: `Landing page set to ${e.target.value}.` });
                  }}
                  className="bg-gray-50 border border-gray-150 rounded-xl px-3.5 py-2 text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="Dashboard">Dashboard</option>
                  <option value="Appointments">Appointments</option>
                  <option value="Patient Queue">Patient Queue</option>
                  <option value="Calendar">Calendar</option>
                </select>
              </div>

              {/* Data Preferences */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-150 flex items-center justify-center text-slate-550 shrink-0 mt-0.5">
                    <Sliders size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Data Preferences</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Set default filters, data display and export preferences.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Data Preferences')}
                  className="px-4 py-1.5 bg-gray-50 border border-gray-150 rounded-xl hover:bg-gray-100 text-xs font-bold text-gray-700 transition-colors shrink-0"
                >
                  Manage
                </button>
              </div>

              {/* Backup & Restore */}
              <div className="flex items-center justify-between pt-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100/30 flex items-center justify-center text-indigo-600 shrink-0 mt-0.5">
                    <Database size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-gray-850 leading-tight">Backup & Restore</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-1">Backup your system data or restore from a previous backup.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleAction('Backup & Restore')}
                  className="px-4 py-1.5 bg-gray-50 border border-gray-150 rounded-xl hover:bg-gray-100 text-xs font-bold text-gray-700 transition-colors shrink-0"
                >
                  Backup Now
                </button>
              </div>

            </div>
          </div>

        </div>

        {/* COLUMN 2: SIDEBAR DETAILS (lg:col-span-4) */}
        <div className="lg:col-span-4 space-y-6 h-full overflow-y-auto pr-1 custom-scrollbar text-left">
          
          {/* PROFILE SETTINGS */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-4">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
              Profile Settings
            </h3>
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-blue-50/60 overflow-hidden border border-blue-100 shrink-0">
                <img
                  src={doctor2Img}
                  alt="Dr. John Smith"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-black text-gray-800 leading-tight">Dr. John Smith</h4>
                <span className="text-[10px] font-bold text-gray-400 block mt-0.5">Cardiologist</span>
                <span className="text-[10px] font-semibold text-slate-500 block truncate mt-0.5">dr.sharma@healthportal.local</span>
                <span className="text-[10px] font-semibold text-slate-500 block mt-0.5">+1 (555) 123-4567</span>
              </div>
            </div>
            <button
              onClick={() => handleAction('Edit Profile')}
              className="w-full py-2 border border-gray-200 rounded-xl hover:bg-slate-50 font-bold text-xs text-gray-700 transition-colors text-center"
            >
              Edit Profile
            </button>
          </div>

          {/* QUICK SETTINGS TOGGLES */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-4">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
              Quick Settings
            </h3>
            <div className="space-y-4">
              
              {/* Email Notifications */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">Email Notifications</h4>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Receive email alerts and updates</p>
                </div>
                <CustomSwitch checked={emailNotifications} onChange={setEmailNotifications} />
              </div>

              {/* SMS Notifications */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">SMS Notifications</h4>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Receive SMS for important alerts</p>
                </div>
                <CustomSwitch checked={smsNotifications} onChange={setSmsNotifications} />
              </div>

              {/* Clinical Alerts */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">Clinical Alerts</h4>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Get alerts for critical patient events</p>
                </div>
                <CustomSwitch checked={clinicalAlerts} onChange={setClinicalAlerts} />
              </div>

              {/* Dark Mode */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 leading-tight">Dark Mode</h4>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Switch to dark theme</p>
                </div>
                <CustomSwitch checked={darkModeToggle} onChange={handleToggleDarkMode} />
              </div>

            </div>
          </div>

          {/* SYSTEM INFORMATION */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-4">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
              System Information
            </h3>
            <div className="space-y-2.5 text-xs font-semibold text-gray-700">
              <div className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-1.5">
                <span className="text-gray-450">Application Version</span>
                <span className="text-gray-800 font-black">v2.4.1</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-1.5">
                <span className="text-gray-450">Environment</span>
                <span className="text-gray-800">Production</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-1.5">
                <span className="text-gray-450">Database Status</span>
                <span className="text-emerald-600 font-extrabold flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  Healthy
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-1.5">
                <span className="text-gray-450">Last Backup</span>
                <span className="text-gray-800">16 May 2026, 02:30 AM</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-gray-450">Server Time</span>
                <span className="text-gray-850">16 May 2026, 11:45 AM</span>
              </div>
            </div>
            <button
              onClick={() => handleAction('View System Status')}
              className="text-[10px] font-black text-blue-650 hover:underline hover:text-blue-700 uppercase tracking-wide flex items-center gap-1.5 mt-1 transition-colors block"
            >
              View System Status ΓåÆ
            </button>
          </div>

          {/* SUPPORT & HELP */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-4">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
              Support & Help
            </h3>
            <div className="flex flex-col gap-1.5">
              
              {/* Help Center */}
              <button
                onClick={() => handleAction('Help Center')}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors text-left"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <HelpCircle size={15} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-800">Help Center</h4>
                    <p className="text-[9px] text-gray-400 font-semibold mt-0.5">Browse articles and guides</p>
                  </div>
                </div>
                <ChevronRight size={14} className="text-gray-400" />
              </button>

              {/* Contact Support */}
              <button
                onClick={() => handleAction('Contact Support')}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors text-left"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <PhoneCall size={15} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-800">Contact Support</h4>
                    <p className="text-[9px] text-gray-400 font-semibold mt-0.5">Get help from our support team</p>
                  </div>
                </div>
                <ChevronRight size={14} className="text-gray-400" />
              </button>

              {/* Feature Requests */}
              <button
                onClick={() => handleAction('Feature Requests')}
                className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors text-left"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                    <Lightbulb size={15} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-gray-800">Feature Requests</h4>
                    <p className="text-[9px] text-gray-400 font-semibold mt-0.5">Suggest new features</p>
                  </div>
                </div>
                <ChevronRight size={14} className="text-gray-400" />
              </button>

            </div>
          </div>

        </div>

      </div>

    </div>
  );
};

export default SettingsManagement;
