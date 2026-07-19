import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, FileCheck, User, ChevronDown, ChevronRight, FileText } from 'lucide-react';
import apiClient from '@/lib/apiClient';

interface Consultation {
  id: number;
  consultation_id?: number;
  patient_name?: string;
  status?: string;
  consultation_type?: string;
  created_at?: string;
}

interface Template {
  id: number;
  study_title: string;
  study_key: string;
}

const ReportGeneration: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const [groupedConsultations, setGroupedConsultations] = useState<Record<string, Consultation[]>>({});
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  // Track loading state for each row's Generate button
  const [isGenerating, setIsGenerating] = useState<Record<number, boolean>>({});
  // Track expanded patient accordions
  const [expandedPatient, setExpandedPatient] = useState<string | null>(null);
  // Keep track of which template is selected for which consultation
  const [selectedTemplates, setSelectedTemplates] = useState<Record<number, number>>({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [consultRes, templateRes, patientsRes] = await Promise.all([
        apiClient.get('/consultations/'),
        apiClient.get('/templates'),
        apiClient.get('/patients/all').catch(() => ({ data: { patients: [] } }))
      ]);

      let consultsData = consultRes.data?.data || consultRes.data || [];
      if (!Array.isArray(consultsData)) consultsData = [];

      let templatesData = templateRes.data?.templates || templateRes.data || [];
      if (!Array.isArray(templatesData)) templatesData = [];

      const patientsList = patientsRes.data?.patients || [];
      
      const consultToPatientName: Record<number, string> = {};
      patientsList.forEach((patient: any) => {
        if (Array.isArray(patient.consultations)) {
          patient.consultations.forEach((c: any) => {
            if (c.consultation_id) {
              consultToPatientName[c.consultation_id] = patient.name;
            }
          });
        }
      });

      const grouped: Record<string, Consultation[]> = {};
      
      consultsData.forEach((c: any) => {
        const cId = c.consultation_id ?? c.id;
        const patientName = c.patient_name || consultToPatientName[cId] || 'Unknown Patient';
        
        const enriched = { ...c, patient_name: patientName };
        if (!grouped[patientName]) {
          grouped[patientName] = [];
        }
        grouped[patientName].push(enriched);
      });

      setGroupedConsultations(grouped);
      setTemplates(templatesData);
    } catch (error) {
      console.error("Error fetching report data:", error);
      toast({ title: "Error", description: "Failed to load consultations and templates.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleTemplateSelect = (consultationId: number, templateId: number) => {
    setSelectedTemplates(prev => ({ ...prev, [consultationId]: templateId }));
  };

  const togglePatient = (patientName: string) => {
    setExpandedPatient(prev => (prev === patientName ? null : patientName));
  };

  const handleGenerateReport = async (consultationId: number, patientName: string) => {
    const templateId = selectedTemplates[consultationId];
    if (!templateId) {
      toast({ title: "Select Template", description: "Please select a template first.", variant: "destructive" });
      return;
    }
    
    setIsGenerating(prev => ({ ...prev, [consultationId]: true }));

    try {
      const response = await apiClient.post('/dictation/start', {
        consultation_id: consultationId,
        template_id: templateId
      });

      const draftId = response.data?.draft_id;
      
      if (draftId) {
        toast({ title: "Draft Created", description: `Report draft initialized successfully (ID: ${draftId})` });
        localStorage.setItem('active_draft_id', String(draftId));
        localStorage.setItem('active_draft_data', JSON.stringify(response.data));
        
        navigate(`/doctor-portal/reports/review/${draftId}`, {
          state: {
            draftData: response.data,
            patientName: patientName
          }
        });
      } else {
        throw new Error("Missing draft_id in response");
      }
    } catch (err: any) {
      console.error("Failed to start dictation:", err);
      toast({ title: "Generation Failed", description: err.response?.data?.message || "Could not initialize report draft.", variant: "destructive" });
    } finally {
      setIsGenerating(prev => ({ ...prev, [consultationId]: false }));
    }
  };

  const patientNames = Object.keys(groupedConsultations).sort();
  const totalPages = Math.ceil(patientNames.length / itemsPerPage);
  const paginatedPatients = patientNames.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
      }
    }
    return pages;
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] flex-col items-center justify-center space-y-4">
        <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
        <p className="text-sm font-bold text-gray-500">Loading Report Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-green-500 tracking-tight flex items-center gap-3">
            {/* <FileCheck className="text-blue-600" size={32} /> */}
            Report Generation
          </h1>
          <p className="text-gray-500 font-medium mt-1">Select a patient to view their consultations and generate reports.</p>
        </div>
      </div>

      <Card className="rounded-3xl border-gray-100 shadow-sm overflow-hidden bg-white">
        <div className="flex flex-col">
          <div className="bg-gray-50/80 text-gray-400 font-bold uppercase text-[10px] tracking-wider border-b border-gray-100 px-6 py-4 grid grid-cols-12">
            <div className="col-span-8">Patient Name</div>
            <div className="col-span-4 text-right">Consultations</div>
          </div>
          
          <div className="divide-y divide-gray-100/80">
            {paginatedPatients.length > 0 ? (
              paginatedPatients.map((patientName) => {
                const isExpanded = expandedPatient === patientName;
                const patientConsults = groupedConsultations[patientName];
                
                return (
                  <div key={patientName} className="flex flex-col">
                    {/* Accordion Header */}
                    <div 
                      onClick={() => togglePatient(patientName)}
                      className={`grid grid-cols-12 px-6 py-4 cursor-pointer transition-colors hover:bg-gray-50/50 ${isExpanded ? 'bg-blue-50/30' : ''}`}
                    >
                      <div className="col-span-8 flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${isExpanded ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-600'}`}>
                          <User size={14} />
                        </div>
                        <span className={`font-bold ${isExpanded ? 'text-blue-700' : 'text-gray-900'}`}>{patientName}</span>
                      </div>
                      <div className="col-span-4 flex items-center justify-end gap-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-600">
                          {patientConsults.length} Visit{patientConsults.length !== 1 ? 's' : ''}
                        </span>
                        {isExpanded ? <ChevronDown size={18} className="text-gray-400" /> : <ChevronRight size={18} className="text-gray-400" />}
                      </div>
                    </div>

                    {/* Accordion Body (Consultations Table) */}
                    {isExpanded && (
                      <div className="bg-gray-50 border-t border-gray-100/50 p-6 animate-in slide-in-from-top-2 duration-200">
                        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50/50 text-gray-400 font-bold uppercase text-[10px] tracking-wider border-b border-gray-100">
                              <tr>
                                <th className="px-6 py-3">Consultation ID</th>
                                <th className="px-6 py-3">Status / Type</th>
                                <th className="px-6 py-3">Select Template</th>
                                <th className="px-6 py-3 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {patientConsults.map((c) => {
                                const cId = c.consultation_id ?? c.id;
                                const currentTemplate = selectedTemplates[cId] || "";

                                return (
                                  <tr key={cId} className="hover:bg-gray-50/30">
                                    <td className="px-6 py-3 font-bold text-gray-900">
                                      #{cId}
                                    </td>
                                    <td className="px-6 py-3">
                                      <span className="text-xs font-semibold text-gray-600">
                                        {c.status || 'Pending'} • {c.consultation_type || 'General'}
                                      </span>
                                    </td>
                                    <td className="px-6 py-3">
                                      <select 
                                        className="w-full max-w-[200px] p-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                        value={currentTemplate}
                                        onChange={(e) => handleTemplateSelect(cId, Number(e.target.value))}
                                      >
                                        <option value="" disabled>Select Template</option>
                                        {templates.map(t => (
                                          <option key={t.id} value={t.id}>
                                            {t.study_title}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="px-6 py-3 text-right">
                                      <Button 
                                        size="sm"
                                        onClick={() => handleGenerateReport(cId, patientName)}
                                        disabled={!currentTemplate || isGenerating[cId]}
                                        className="rounded-lg font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:bg-gray-200 disabled:text-gray-400"
                                      >
                                        {isGenerating[cId] ? <Loader2 className="animate-spin h-3 w-3" /> : "Generate"}
                                      </Button>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              <div className="py-12 text-center">
                <FileText className="h-10 w-10 text-gray-200 mx-auto mb-3" />
                <p className="text-gray-500 font-bold">No patients found.</p>
              </div>
            )}
          </div>
        </div>
        
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/50">
            <span className="text-sm text-gray-500 font-medium">
              Showing <span className="font-bold text-gray-900">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-bold text-gray-900">{Math.min(currentPage * itemsPerPage, patientNames.length)}</span> of <span className="font-bold text-gray-900">{patientNames.length}</span> patients
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="font-bold border-gray-200"
              >
                Previous
              </Button>
              <div className="flex items-center gap-1">
                {getPageNumbers().map((page, i) => (
                  <button
                    key={i}
                    onClick={() => typeof page === 'number' && setCurrentPage(page)}
                    disabled={page === '...'}
                    className={`w-8 h-8 rounded-lg text-sm font-bold transition-colors ${
                      page === currentPage 
                        ? 'bg-blue-600 text-white' 
                        : page === '...' 
                          ? 'text-gray-400 cursor-default'
                          : 'text-gray-500 hover:bg-gray-100'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="font-bold border-gray-200"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default ReportGeneration;
