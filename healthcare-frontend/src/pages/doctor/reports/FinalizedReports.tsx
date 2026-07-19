import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileCheck, 
  Search, 
  Eye, 
  Download, 
  Share2, 
  Calendar, 
  FileText,
  CheckCircle2
} from 'lucide-react';
import { 
  getFinalizedReports, 
  FinalizedReport 
} from './reportsDashboardData';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

const FinalizedReports: React.FC = () => {
  const navigate = useNavigate();
  const [reports, setReports] = useState<FinalizedReport[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setReports(getFinalizedReports());
  }, []);

  const handleDownload = (report: FinalizedReport, e: React.MouseEvent) => {
    e.stopPropagation();
    toast.success(`Downloading PDF for ${report.patientName}...`, {
      description: `File: ${report.title.replace(/\s+/g, '_')}.pdf`,
    });
  };

  const handleShare = (report: FinalizedReport, e: React.MouseEvent) => {
    e.stopPropagation();
    toast.success('Report Shared Successfully!', {
      description: `Shared "${report.title}" with ${report.patientName}'s Patient Portal.`,
    });
  };

  const filteredReports = reports.filter(report => 
    report.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    report.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    report.signatureCode.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500">
      {/* Title Header */}
      <div>
        <h2 className="text-4xl font-black text-gray-900 tracking-tight leading-tight">
          Finalized <span className="text-[#22C55E]">Reports</span>
        </h2>
        <p className="text-gray-400 font-semibold mt-1">
          Archived clinical records. Finalized reports are cryptographically signed, locked, and shared with patient portals.
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative group max-w-md">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#22C55E] transition-colors" size={18} />
        <input 
          type="text" 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search reports by name, MRN, signature code..."
          className="pl-12 pr-6 py-4 bg-white border border-gray-100 rounded-2xl w-full shadow-sm focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 transition-all font-medium text-sm"
        />
      </div>

      {/* Reports Table/Grid */}
      {filteredReports.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-gray-200 rounded-[32px] bg-white">
          <FileCheck size={48} className="text-gray-300 mb-4" />
          <h3 className="text-lg font-black text-gray-700">No Finalized Reports</h3>
          <p className="text-gray-400 max-w-sm mt-1">
            No signed clinical records match your search parameters.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-[28px] border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-50 bg-gray-50/50 text-[10px] uppercase text-gray-400 font-black tracking-wider">
                  <th className="py-4 px-6">Patient Name</th>
                  <th className="py-4 px-6">Report Title</th>
                  <th className="py-4 px-6">Finalized On</th>
                  <th className="py-4 px-6">Verified Signature</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredReports.map((report) => (
                  <tr 
                    key={report.id} 
                    onClick={() => navigate(`/doctor/reports/view/${report.id}`)}
                    className="group hover:bg-gray-50/30 cursor-pointer transition-colors"
                  >
                    {/* Patient Name */}
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase">
                          {report.patientName.split(' ').map(n => n[0]).join('').slice(0,2)}
                        </div>
                        <div>
                          <p className="font-bold text-gray-800 text-sm leading-snug group-hover:text-[#22C55E] transition-colors">
                            {report.patientName}
                          </p>
                          <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider mt-0.5">
                            {report.patientGender} • {report.patientAge} yrs • {report.patientMRN}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Title */}
                    <td className="py-4 px-6">
                      <div>
                        <p className="font-bold text-gray-700 text-sm">{report.title}</p>
                        <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Clinical Evaluation</p>
                      </div>
                    </td>

                    {/* Date Finalized */}
                    <td className="py-4 px-6 text-xs text-gray-500 font-semibold">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={13} className="text-gray-400" />
                        {format(parseISO(report.dateFinalized), 'MMM d, yyyy • h:mm a')}
                      </div>
                    </td>

                    {/* Signature Code */}
                    <td className="py-4 px-6">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-100 rounded px-1.5 py-0.5 font-bold inline-flex items-center gap-1 self-start">
                          <CheckCircle2 size={10} className="text-emerald-700 fill-emerald-100/50" />
                          VERIFIED
                        </span>
                        <span className="text-[9px] text-gray-400 font-mono tracking-tight font-semibold mt-0.5">
                          {report.signatureCode}
                        </span>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button 
                          onClick={() => navigate(`/doctor/reports/view/${report.id}`)}
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 text-gray-500 hover:text-[#22C55E] hover:bg-gray-50 rounded-xl"
                          title="View Report Details"
                        >
                          <Eye size={16} />
                        </Button>
                        <Button 
                          onClick={(e) => handleDownload(report, e)}
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 text-gray-500 hover:text-blue-600 hover:bg-gray-50 rounded-xl"
                          title="Download PDF"
                        >
                          <Download size={16} />
                        </Button>
                        <Button 
                          onClick={(e) => handleShare(report, e)}
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 text-gray-500 hover:text-purple-600 hover:bg-gray-50 rounded-xl"
                          title="Share to Patient Portal"
                        >
                          <Share2 size={16} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default FinalizedReports;
