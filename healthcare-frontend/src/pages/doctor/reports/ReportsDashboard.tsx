import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, 
  Clock, 
  FileCheck, 
  FileText, 
  BarChart3, 
  User, 
  MoreVertical, 
  X,
  Sparkles,
  ChevronRight,
  Download,
  Calendar,
  ChevronDown,
  SlidersHorizontal,
  TrendingUp,
  Activity,
  ClipboardCheck,
  Eye,
  Plus,
  Settings,
  AlertCircle
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from 'recharts';

/* ---------------- Mock Data for Visuals ---------------- */

interface ReportItem {
  id: string;
  name: string;
  type: 'Operational' | 'Clinical' | 'Financial' | 'Inventory' | 'Referral';
  dateRange: string;
  generatedOn: string;
  generatedBy: string;
  status: 'Active' | 'Draft' | 'Finalized';
}

const INITIAL_REPORTS: ReportItem[] = [
  { id: 'rep_101', name: 'Appointment Summary', type: 'Operational', dateRange: '01 May 2026 - 16 May 2026', generatedOn: '16 May 2026, 10:30 AM', generatedBy: 'Dr. John Smith', status: 'Finalized' },
  { id: 'rep_102', name: 'Patient Visit Summary', type: 'Clinical', dateRange: '01 May 2026 - 16 May 2026', generatedOn: '16 May 2026, 10:15 AM', generatedBy: 'Dr. John Smith', status: 'Finalized' },
  { id: 'rep_103', name: 'Lab Orders Summary', type: 'Clinical', dateRange: '01 May 2026 - 16 May 2026', generatedOn: '16 May 2026, 09:50 AM', generatedBy: 'Dr. John Smith', status: 'Finalized' },
  { id: 'rep_104', name: 'Prescription Summary', type: 'Clinical', dateRange: '01 May 2026 - 16 May 2026', generatedOn: '16 May 2026, 09:40 AM', generatedBy: 'Dr. John Smith', status: 'Finalized' },
  { id: 'rep_105', name: 'Monthly Financial Summary', type: 'Financial', dateRange: '01 Apr 2026 - 30 Apr 2026', generatedOn: '02 May 2026, 11:20 AM', generatedBy: 'Admin', status: 'Finalized' },
  { id: 'rep_106', name: 'Referral Statistics Draft', type: 'Referral', dateRange: '01 May 2026 - 16 May 2026', generatedOn: '16 May 2026, 11:45 AM', generatedBy: 'Dr. John Smith', status: 'Draft' },
  { id: 'rep_107', name: 'Inventory Consumption', type: 'Inventory', dateRange: '01 May 2026 - 15 May 2026', generatedOn: '15 May 2026, 04:00 PM', generatedBy: 'Admin', status: 'Finalized' }
];

const APPOINTMENTS_TREND_DATA = [
  { day: '01 May', count: 40 },
  { day: '02 May', count: 38 },
  { day: '03 May', count: 56 },
  { day: '04 May', count: 38 },
  { day: '05 May', count: 30 },
  { day: '06 May', count: 54 },
  { day: '07 May', count: 52 },
  { day: '08 May', count: 78 },
  { day: '09 May', count: 58 },
  { day: '10 May', count: 38 },
  { day: '11 May', count: 56 },
  { day: '12 May', count: 50 },
  { day: '13 May', count: 41 },
  { day: '14 May', count: 70 },
  { day: '15 May', count: 75 }
];

const CONSULTATIONS_TYPE_DATA = [
  { name: 'Follow Up', value: 176, color: '#3B82F6' },
  { name: 'New Patient', value: 148, color: '#8B5CF6' },
  { name: 'Routine Checkup', value: 96, color: '#10B981' },
  { name: 'Lab Review', value: 48, color: '#F59E0B' },
  { name: 'Other', value: 28, color: '#EF4444' }
];

const ReportsDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'Overview' | 'Patient Reports' | 'Financial Reports' | 'Inventory Reports' | 'Referral Reports'>('Overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportsList, setReportsList] = useState<ReportItem[]>(INITIAL_REPORTS);
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);

  /* ---------------- Actions ---------------- */

  const handleExport = () => {
    toast({
      title: 'Export Triggered',
      description: 'Preparing CSV export for current reports data filter...',
    });
  };

  const handleDownload = (report: ReportItem) => {
    toast({
      title: 'Report Downloaded',
      description: `Successfully downloaded PDF for ${report.name}.`,
    });
  };

  const handleCreateReport = () => {
    toast({
      title: 'Custom Report Builder',
      description: 'Loading interactive custom template builder...',
    });
  };

  const handleScheduleReport = () => {
    toast({
      title: 'Scheduler Active',
      description: 'Opening report cron run scheduler modal...',
    });
  };

  /* ---------------- Filtering ---------------- */

  const filteredReports = useMemo(() => {
    let list = reportsList;

    // Tab filter
    if (activeTab === 'Patient Reports') {
      list = list.filter(r => r.type === 'Clinical');
    } else if (activeTab === 'Financial Reports') {
      list = list.filter(r => r.type === 'Financial');
    } else if (activeTab === 'Inventory Reports') {
      list = list.filter(r => r.type === 'Inventory');
    } else if (activeTab === 'Referral Reports') {
      list = list.filter(r => r.type === 'Referral');
    }

    // Search query
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(r => 
        r.name.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        r.generatedBy.toLowerCase().includes(q)
      );
    }

    return list;
  }, [reportsList, activeTab, searchQuery]);

  return (
    <div className="space-y-6 max-w-[1700px] mx-auto animate-in fade-in duration-500 pb-12 text-left">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-gray-100 pb-2 shrink-0">
        <div>
          <h2 className="text-3xl font-black text-gray-900 tracking-tight">Reports</h2>
          <p className="text-xs text-gray-400 font-semibold mt-0.5">
            View and download practice and patient reports
          </p>
        </div>

        {/* Global Search Bar mapping */}
        <div className="flex items-center gap-3.5 ml-auto">
          <div className="relative group w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reports..."
              className="pl-10 pr-4 py-2 bg-gray-50 border border-gray-100 rounded-full w-full focus:outline-none focus:ring-2 focus:ring-blue-600/20 transition-all text-xs font-semibold text-gray-700"
            />
          </div>
        </div>
      </div>

      {/* HORIZONTAL WORKSPACE TABS */}
      <div className="flex gap-1.5 border-b border-gray-150/70 pb-px overflow-x-auto custom-scrollbar shrink-0">
        {[
          { label: 'Overview', key: 'Overview' as const },
          { label: 'Patient Reports', key: 'Patient Reports' as const },
          { label: 'Financial Reports', key: 'Financial Reports' as const },
          { label: 'Inventory Reports', key: 'Inventory Reports' as const },
          { label: 'Referral Reports', key: 'Referral Reports' as const }
        ].map((tb) => {
          const isActive = activeTab === tb.key;
          return (
            <button
              key={tb.key}
              onClick={() => setActiveTab(tb.key)}
              className={`pb-3 text-xs font-black whitespace-nowrap transition-colors relative px-4 ${
                isActive ? 'text-blue-600 font-extrabold' : 'text-gray-450 hover:text-gray-800'
              }`}
            >
              {tb.label}
              {isActive && (
                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-600 rounded-t-full"></div>
              )}
            </button>
          );
        })}
      </div>

      {/* FILTER BAR ROW */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-3 rounded-2xl border border-gray-100/80 shadow-sm shrink-0">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-600">
          {/* Mock Date picker */}
          <button className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-100 rounded-xl hover:bg-gray-100/50 transition-colors whitespace-nowrap text-gray-700">
            <Calendar size={14} className="text-gray-400" />
            <span>01 May 2026 - 16 May 2026</span>
          </button>

          {/* Types dropdown */}
          <button className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-100 rounded-xl hover:bg-gray-100/50 transition-colors whitespace-nowrap text-gray-700">
            <span>All Types</span>
            <ChevronDown size={14} className="text-gray-400" />
          </button>

          {/* Providers dropdown */}
          <button className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-100 rounded-xl hover:bg-gray-100/50 transition-colors whitespace-nowrap text-gray-700">
            <span>All Providers</span>
            <ChevronDown size={14} className="text-gray-400" />
          </button>

          {/* Filters toggle */}
          <button className="flex items-center gap-2 px-4 py-2 bg-gray-50 border border-gray-100 rounded-xl hover:bg-gray-100/50 transition-colors text-gray-700">
            <SlidersHorizontal size={14} className="text-gray-400" />
            <span>Filters</span>
          </button>
        </div>

        <Button
          onClick={handleExport}
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs px-5 h-9 shadow-sm flex items-center gap-2"
        >
          <Download size={14} />
          Export
        </Button>
      </div>

      {/* STATISTICS CARDS OVERVIEW ROW */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total Appointments', value: '528', pct: '12.5%', isUp: true, color: 'text-blue-600 bg-blue-50/50', icon: <Calendar size={18} /> },
          { label: 'New Patients', value: '86', pct: '8.3%', isUp: true, color: 'text-emerald-600 bg-emerald-50/50', icon: <User size={18} /> },
          { label: 'Consultations', value: '496', pct: '10.7%', isUp: true, color: 'text-purple-600 bg-purple-50/50', icon: <Activity size={18} /> },
          { label: 'Lab Orders', value: '312', pct: '9.4%', isUp: true, color: 'text-amber-600 bg-amber-50/50', icon: <FileText size={18} /> },
          { label: 'Prescriptions', value: '438', pct: '11.6%', isUp: true, color: 'text-rose-600 bg-rose-50/50', icon: <ClipboardCheck size={18} /> }
        ].map((card, idx) => (
          <div key={idx} className="bg-white p-4.5 rounded-[24px] border border-gray-100 shadow-sm flex flex-col justify-between h-[120px]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-gray-450 uppercase tracking-wider truncate max-w-[130px]">{card.label}</span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}>
                {card.icon}
              </div>
            </div>
            <div className="mt-2.5">
              <h3 className="text-2xl font-black text-gray-900 tracking-tight leading-none">{card.value}</h3>
              <div className="flex items-center gap-1 mt-1 text-[9px] font-bold text-gray-400">
                <span className={card.isUp ? 'text-emerald-500 font-extrabold' : 'text-rose-500 font-extrabold'}>
                  {card.isUp ? 'Γåæ' : 'Γåô'} {card.pct}
                </span>
                <span>vs 17 Apr - 30 Apr 2026</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* DASHBOARD SPLIT WORKSPACE COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* COLUMN 1: ANALYTICS VISUALS & REPORTS LIST (lg:col-span-8) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* CHARTS CONTAINER GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* APPOINTMENTS TREND LINE CHART */}
            <div className="bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 flex flex-col justify-between h-[300px]">
              <div className="flex items-center justify-between border-b border-gray-50 pb-2 mb-2 shrink-0">
                <h4 className="text-xs font-black text-gray-900 tracking-tight">Appointments Trend</h4>
                <button className="flex items-center gap-1.5 px-3 py-1 bg-gray-50 border border-gray-100 rounded-lg text-[9px] font-bold text-gray-700">
                  <span>Daily</span>
                  <ChevronDown size={11} className="text-gray-400" />
                </button>
              </div>

              {/* Line Chart graphics */}
              <div className="flex-1 w-full mt-2" style={{ minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={APPOINTMENTS_TREND_DATA} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="day" tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 9, fontWeight: 700, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 10, fontWeight: 700, borderRadius: 12, border: '1px solid #E2E8F0' }} />
                    <Line type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4, stroke: '#3B82F6', strokeWidth: 1, fill: '#fff' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* CONSULTATIONS BY TYPE PIE/DOUGHNUT CHART */}
            <div className="bg-white rounded-[28px] border border-gray-100 shadow-sm p-5 flex flex-col justify-between h-[300px]">
              <div className="border-b border-gray-50 pb-2 mb-2 shrink-0">
                <h4 className="text-xs font-black text-gray-900 tracking-tight">Consultations by Type</h4>
              </div>

              <div className="flex-1 flex flex-row items-center justify-between" style={{ minHeight: 0 }}>
                {/* Doughnut graphics */}
                <div className="w-1/2 h-full relative flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={CONSULTATIONS_TYPE_DATA}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {CONSULTATIONS_TYPE_DATA.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value} Consultations`]} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Center Text */}
                  <div className="absolute flex flex-col items-center justify-center">
                    <span className="text-xl font-black text-gray-950">496</span>
                    <span className="text-[8px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">Total</span>
                  </div>
                </div>

                {/* Slices Legends List */}
                <div className="w-1/2 pl-4 space-y-1.5 text-left text-[10px] font-semibold text-gray-500">
                  {CONSULTATIONS_TYPE_DATA.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="truncate max-w-[80px]">{item.name}</span>
                      </div>
                      <span className="font-extrabold text-gray-900">{item.value} ({Math.round(item.value / 496 * 100)}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>

          {/* REPORTS LIST TABLE CARD */}
          <div className="bg-white rounded-[28px] border border-gray-100 shadow-sm p-6">
            <div className="border-b border-gray-50 pb-4 mb-4 shrink-0 flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-900 tracking-tight">Reports List</h3>
            </div>

            {/* Table layout */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[10px] font-black text-gray-400 uppercase tracking-wider border-b border-gray-100/80 pb-3.5">
                    <th className="py-2.5 pl-3">Report Name</th>
                    <th className="py-2.5">Type</th>
                    <th className="py-2.5">Date Range</th>
                    <th className="py-2.5">Generated On</th>
                    <th className="py-2.5">Generated By</th>
                    <th className="py-2.5 pr-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100/50 text-xs font-semibold text-gray-700">
                  {filteredReports.map((report) => (
                    <tr key={report.id} className="hover:bg-gray-50/20 transition-colors">
                      <td className="py-3.5 pl-3">
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-lg bg-gray-50 text-gray-500 border border-gray-100/50"><FileText size={13} /></span>
                          <span className="font-black text-gray-950 block">{report.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5">
                        <Badge className="bg-slate-50 text-slate-600 border border-slate-100 font-extrabold text-[9px] uppercase tracking-wider px-2 py-0.5 rounded">
                          {report.type}
                        </Badge>
                      </td>
                      <td className="py-3.5">
                        <span className="text-gray-500 font-bold">{report.dateRange}</span>
                      </td>
                      <td className="py-3.5">
                        <span className="text-gray-800">{report.generatedOn}</span>
                      </td>
                      <td className="py-3.5">
                        <span className="text-gray-800">{report.generatedBy}</span>
                      </td>
                      <td className="py-3.5 pr-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button 
                            onClick={() => setSelectedReport(report)}
                            className="w-8 h-8 rounded-lg hover:bg-gray-50 text-gray-400 hover:text-blue-600 transition-colors flex items-center justify-center"
                            title="View report details"
                          >
                            <Eye size={13} />
                          </button>
                          <button 
                            onClick={() => handleDownload(report)}
                            className="w-8 h-8 rounded-lg hover:bg-gray-50 text-gray-400 hover:text-emerald-600 transition-colors flex items-center justify-center"
                            title="Download PDF"
                          >
                            <Download size={13} />
                          </button>
                          <button className="w-8 h-8 rounded-lg hover:bg-gray-50 text-gray-450 hover:text-gray-700 transition-colors flex items-center justify-center">
                            <MoreVertical size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination block */}
            <div className="flex items-center justify-between border-t border-gray-50 pt-4.5 mt-4 text-xs font-semibold text-gray-500">
              <p>Showing 1 to {filteredReports.length} of 24 reports</p>
              <div className="flex items-center gap-1">
                <button className="p-2 text-gray-450 hover:text-gray-800 hover:bg-gray-50 rounded-lg disabled:opacity-50" disabled>
                  <ChevronRight size={14} className="rotate-180" />
                </button>
                <button className="w-7 h-7 flex items-center justify-center bg-blue-50 text-blue-600 font-black rounded-lg">1</button>
                <button className="w-7 h-7 flex items-center justify-center hover:bg-gray-50 rounded-lg">2</button>
                <button className="w-7 h-7 flex items-center justify-center hover:bg-gray-50 rounded-lg">3</button>
                <span className="px-1.5 text-gray-400">...</span>
                <button className="w-7 h-7 flex items-center justify-center hover:bg-gray-50 rounded-lg">5</button>
                <button className="p-2 text-gray-450 hover:text-gray-800 hover:bg-gray-50 rounded-lg">
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* COLUMN 2: OPERATIONS SUMMARY & RUN SCHEDULES (lg:col-span-4) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* REPORTS RUN STATS SUMMARY */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-4">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
              Reports Summary
            </h3>
            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="bg-blue-50/40 border border-blue-100/20 p-3.5 rounded-2xl flex flex-col justify-between h-[80px]">
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Total Reports</span>
                <span className="text-xl font-black text-blue-600 leading-none">24</span>
              </div>
              <div className="bg-purple-50/40 border border-purple-100/20 p-3.5 rounded-2xl flex flex-col justify-between h-[80px]">
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Generated Today</span>
                <span className="text-xl font-black text-purple-600 leading-none">6</span>
              </div>
              <div className="bg-amber-50/40 border border-amber-100/20 p-3.5 rounded-2xl flex flex-col justify-between h-[80px]">
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Scheduled Reports</span>
                <span className="text-xl font-black text-amber-600 leading-none">3</span>
              </div>
              <div className="bg-rose-50/40 border border-rose-100/20 p-3.5 rounded-2xl flex flex-col justify-between h-[80px]">
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Failed Reports</span>
                <span className="text-xl font-black text-rose-600 leading-none flex items-center gap-1.5">
                  0
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                </span>
              </div>
            </div>
          </div>

          {/* MOST DOWNLOADED REPORTS LIST */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-3.5">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
              Most Downloaded Reports
            </h3>
            <div className="space-y-2.5 text-xs font-semibold text-gray-700">
              {[
                { name: 'Appointment Summary', downloads: 128 },
                { name: 'Patient Visit Summary', downloads: 112 },
                { name: 'Lab Orders Summary', downloads: 98 },
                { name: 'Prescription Summary', downloads: 86 },
                { name: 'Financial Summary', downloads: 74 }
              ].map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-1 border-b border-gray-50/50 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                    <span className="truncate max-w-[170px] font-black text-gray-800">{item.name}</span>
                  </div>
                  <span className="text-gray-450 font-bold">{item.downloads} downloads</span>
                </div>
              ))}
            </div>
            <button className="text-[10px] font-black text-blue-600 hover:underline hover:text-blue-700 uppercase tracking-wide flex items-center gap-1 mt-2.5">
              View All Reports ΓåÆ
            </button>
          </div>

          {/* RUN SCHEDULES SUMMARY CARD */}
          <div className="bg-white rounded-[28px] border border-gray-100 p-5 shadow-sm space-y-3.5">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2">
              Scheduled Reports
            </h3>
            <div className="space-y-3 text-xs font-semibold text-gray-750">
              {[
                { name: 'Daily Appointment Summary', cron: 'Every day at 08:00 AM' },
                { name: 'Weekly Clinical Summary', cron: 'Every Monday at 09:00 AM' },
                { name: 'Monthly Financial Summary', cron: '1st of every month at 10:00 AM' }
              ].map((item, idx) => (
                <div key={idx} className="flex items-start justify-between gap-3 border-b border-gray-50 pb-3">
                  <div>
                    <h5 className="font-black text-gray-900 leading-tight">{item.name}</h5>
                    <span className="text-[9px] font-bold text-gray-450 block mt-1">{item.cron}</span>
                  </div>
                  <Badge className="bg-emerald-50 text-emerald-600 border border-emerald-100 font-extrabold text-[8px] uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0">
                    Active
                  </Badge>
                </div>
              ))}
            </div>
            <button className="text-[10px] font-black text-blue-600 hover:underline hover:text-blue-700 uppercase tracking-wide flex items-center gap-1 mt-2.5">
              Manage Scheduled Reports ΓåÆ
            </button>
          </div>

          {/* QUICK ACTIONS CARD */}
          <div className="bg-white rounded-[28px] p-5 border border-gray-100 shadow-sm space-y-3.5">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-left">
              Quick Actions
            </h3>
            <div className="flex flex-col gap-2">
              <button
                onClick={handleCreateReport}
                className="bg-blue-50/50 hover:bg-blue-100/50 text-blue-600 border border-blue-100/50 rounded-2xl p-3.5 flex items-center gap-3 transition-all text-xs font-bold"
              >
                <div className="w-8 h-8 rounded-xl bg-white text-blue-600 shadow-sm border border-blue-100/20 flex items-center justify-center shrink-0">
                  <BarChart3 size={16} />
                </div>
                <div className="text-left">
                  <p className="font-black text-gray-900 leading-tight">Create Custom Report</p>
                  <p className="text-[9px] text-gray-400 mt-0.5">Design a one-off report template</p>
                </div>
              </button>

              <button
                onClick={handleScheduleReport}
                className="bg-emerald-50/50 hover:bg-emerald-100/50 text-emerald-600 border border-emerald-100/50 rounded-2xl p-3.5 flex items-center gap-3 transition-all text-xs font-bold"
              >
                <div className="w-8 h-8 rounded-xl bg-white text-emerald-600 shadow-sm border border-emerald-100/20 flex items-center justify-center shrink-0">
                  <Calendar size={16} />
                </div>
                <div className="text-left">
                  <p className="font-black text-gray-900 leading-tight">Schedule Report</p>
                  <p className="text-[9px] text-gray-400 mt-0.5">Automate reports running frequency</p>
                </div>
              </button>

              <button
                onClick={() => navigate('/doctor-portal/settings')}
                className="bg-slate-50 hover:bg-slate-100/50 text-slate-650 border border-slate-100 rounded-2xl p-3.5 flex items-center gap-3 transition-all text-xs font-bold"
              >
                <div className="w-8 h-8 rounded-xl bg-white text-slate-600 shadow-sm border border-slate-100/10 flex items-center justify-center shrink-0">
                  <Settings size={16} />
                </div>
                <div className="text-left">
                  <p className="font-black text-gray-900 leading-tight">Report Settings</p>
                  <p className="text-[9px] text-gray-400 mt-0.5">Adjust templates data segments</p>
                </div>
              </button>
            </div>
          </div>

        </div>

      </div>

      {/* DETAIL MODAL VIEWER */}
      {selectedReport && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-lg p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-250">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                  <FileText size={16} />
                </span>
                <h3 className="text-base font-black text-gray-900 leading-tight">Report Details</h3>
              </div>
              <button 
                onClick={() => setSelectedReport(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 text-xs font-semibold text-gray-700">
              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-100/50">
                <div>
                  <span className="text-[9px] font-black text-gray-450 uppercase tracking-wider block">Report Name</span>
                  <span className="font-black text-gray-800 mt-0.5 block">{selectedReport.name}</span>
                </div>
                <div>
                  <span className="text-[9px] font-black text-gray-450 uppercase tracking-wider block">Type</span>
                  <span className="font-bold text-gray-850 mt-0.5 block">{selectedReport.type}</span>
                </div>
                <div>
                  <span className="text-[9px] font-black text-gray-450 uppercase tracking-wider block">Date Range</span>
                  <span className="font-bold text-gray-850 mt-0.5 block">{selectedReport.dateRange}</span>
                </div>
                <div>
                  <span className="text-[9px] font-black text-gray-450 uppercase tracking-wider block">Generated On</span>
                  <span className="font-bold text-gray-800 mt-0.5 block">{selectedReport.generatedOn}</span>
                </div>
              </div>

              <div>
                <span className="text-[9px] font-black text-gray-450 uppercase tracking-wider block mb-1">Status</span>
                <Badge className="bg-blue-50 text-blue-600 border border-blue-100 font-extrabold text-[8px] uppercase tracking-wider px-2 py-0.5 rounded">
                  {selectedReport.status}
                </Badge>
              </div>

              <div className="space-y-2 border-t border-gray-150/70 pt-4">
                <p className="text-xs font-black text-gray-950">System Logs Summary</p>
                <p className="text-xs text-gray-550 leading-relaxed bg-gray-50/50 p-3.5 rounded-2xl border border-gray-100 font-medium">
                  This report was compiled automatically using the telemetry database entries matching clinical actions, appointments metrics, and prescription volumes. Output validated against standard regulatory standards.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-5 mt-5 border-t border-gray-100">
              <Button 
                onClick={() => setSelectedReport(null)}
                variant="outline"
                className="rounded-xl px-4 py-2 border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Close
              </Button>
              <Button 
                onClick={() => {
                  setSelectedReport(null);
                  handleDownload(selectedReport);
                }}
                className="rounded-xl px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm transition-colors flex items-center gap-1.5"
              >
                <Download size={13} />
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ReportsDashboard;
