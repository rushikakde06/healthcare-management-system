import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Printer, 
  Download, 
  CheckCircle2, 
  ShieldCheck, 
  Calendar,
  User,
  Heart
} from 'lucide-react';
import { 
  getFinalizedReportById, 
  FinalizedReport 
} from './reportsDashboardData';
import { Button } from '@/components/ui/button';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

const FinalReportPreview: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<FinalizedReport | null>(null);

  useEffect(() => {
    if (id) {
      const r = getFinalizedReportById(id);
      if (r) {
        setReport(r);
      } else {
        toast.error('Finalized report not found');
        navigate('/doctor/reports/finalized');
      }
    }
  }, [id, navigate]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!report) return;
    toast.success('Report PDF generated successfully', {
      description: `Downloaded file: ${report.title.replace(/\s+/g, '_')}.pdf`,
    });
  };

  if (!report) return null;

  return (
    <div className="space-y-8 max-w-4xl mx-auto animate-in fade-in duration-500 pb-12 print:p-0 print:bg-white print:shadow-none">
      {/* Back Button & Actions Panel (Hidden during print) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <button 
          onClick={() => navigate('/doctor/reports/finalized')} 
          className="flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-widest"
        >
          <ArrowLeft size={14} />
          Back to Finalized Reports
        </button>

        <div className="flex gap-2">
          <Button 
            onClick={handleDownload} 
            variant="outline" 
            className="border-gray-200 hover:bg-gray-50 text-gray-700 font-bold px-4 py-5 rounded-xl text-xs flex items-center gap-1.5"
          >
            <Download size={14} />
            Download PDF
          </Button>
          <Button 
            onClick={handlePrint}
            className="bg-[#22C55E] hover:bg-[#1eb053] text-white font-bold px-5 py-5 rounded-xl text-xs flex items-center gap-1.5 shadow-sm hover:shadow-lg transition-all"
          >
            <Printer size={14} />
            Print Report
          </Button>
        </div>
      </div>

      {/* Official Medical Report Sheet */}
      <div className="bg-white p-8 md:p-12 rounded-[32px] border border-gray-100 shadow-sm print:border-none print:shadow-none print:p-0 space-y-8">
        
        {/* Letterhead */}
        <div className="border-b-2 border-[#22C55E]/40 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-[#22C55E] p-2.5 rounded-xl text-white print:bg-[#22C55E]">
              <Heart size={24} fill="white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900 tracking-tight">HEALTH PORTAL SYSTEM</h1>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Clinical Informatics & EHR Records</p>
            </div>
          </div>
          <div className="text-left md:text-right text-[10px] text-gray-400 font-bold leading-relaxed">
            <p>100 Medical Plaza, Suite 400</p>
            <p>San Francisco, CA 94143</p>
            <p>Tel: (555) 019-2834</p>
          </div>
        </div>

        {/* Title */}
        <div className="text-center">
          <h2 className="text-lg font-black text-gray-800 tracking-tight uppercase">Clinical Evaluation Report</h2>
          <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Status: Certified Record</p>
        </div>

        {/* Demographics Block */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-5 bg-gray-50/60 rounded-2xl border border-gray-100/50 print:bg-white print:border">
          <div className="space-y-0.5">
            <span className="text-[9px] text-gray-400 font-black uppercase tracking-wider">Patient Name</span>
            <p className="text-xs font-bold text-gray-800">{report.patientName}</p>
          </div>
          <div className="space-y-0.5">
            <span className="text-[9px] text-gray-400 font-black uppercase tracking-wider">Medical Record Number</span>
            <p className="text-xs font-bold text-gray-800 font-mono">{report.patientMRN}</p>
          </div>
          <div className="space-y-0.5">
            <span className="text-[9px] text-gray-400 font-black uppercase tracking-wider">Age / Gender</span>
            <p className="text-xs font-bold text-gray-800">{report.patientAge} Years / {report.patientGender}</p>
          </div>
          <div className="space-y-0.5">
            <span className="text-[9px] text-gray-400 font-black uppercase tracking-wider">Date of Service</span>
            <p className="text-xs font-bold text-gray-800">
              {format(parseISO(report.dateFinalized), 'MMM dd, yyyy')}
            </p>
          </div>
        </div>

        {/* Report Sections Content */}
        <div className="space-y-6 pt-4">
          {Object.keys(report.sections).map((sectionTitle) => (
            <div key={sectionTitle} className="space-y-1.5 print:break-inside-avoid">
              <h3 className="text-xs font-black text-gray-900 uppercase tracking-wider border-b border-gray-100 pb-1 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                {sectionTitle}
              </h3>
              <p className="text-xs text-gray-650 leading-relaxed font-medium whitespace-pre-wrap pl-3">
                {report.sections[sectionTitle]}
              </p>
            </div>
          ))}
        </div>

        {/* Cryptographic Signature Block */}
        <div className="border-t border-gray-100 pt-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 print:break-inside-avoid">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs uppercase tracking-wider">
              <ShieldCheck size={16} className="text-[#22C55E]" />
              Electronically Certified Document
            </div>
            <p className="text-xs text-gray-650 font-medium leading-relaxed">
              This report has been reviewed, validated, and signed by:
              <span className="block font-bold text-gray-800 mt-1">{report.signedBy}, MD</span>
              <span className="text-[10px] text-gray-400">Department of Cardiology & Internal Medicine</span>
            </p>
          </div>

          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 font-mono text-[9px] text-gray-400 space-y-0.5 self-stretch md:self-auto flex flex-col justify-center">
            <div className="flex items-center gap-1 text-emerald-700 font-bold mb-1">
              <CheckCircle2 size={10} />
              SIGNATURE SECURE
            </div>
            <div>VERIFICATION CODE:</div>
            <div className="font-bold text-gray-600">{report.signatureCode}</div>
            <div className="text-[8px] mt-1">REGISTERED AT: {format(parseISO(report.dateFinalized), 'yyyy-MM-dd HH:mm:ss x')}</div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default FinalReportPreview;
